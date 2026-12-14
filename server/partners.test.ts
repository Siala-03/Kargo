import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

import { PGlite } from '@electric-sql/pglite'

import { type Email, createAlerts } from './alerts.ts'
import { createApp } from './app.ts'
import { SCHEMA } from './schema.ts'
import { saveStaff } from './staff.ts'

const db = new PGlite()
for (const statement of [...SCHEMA, ...SCHEMA]) await db.query(statement)
const query = async (text: string, params?: unknown[]) => (await db.query<Record<string, unknown>>(text, params)).rows
const sent: Email[] = []
const alerts = createAlerts(query, async (email) => void sent.push(email), 'http://site/dispatch')
const app = createApp(query)
await saveStaff(query, { email: 'dee@example.com', name: 'Dee', password: 'a long test password' })

beforeEach(() => query('DELETE FROM rate_limits'))

const call = (path: string, method = 'GET', body?: unknown, cookie = '') =>
  app.request(`/api${path}`, {
    method,
    headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })

const base = {
  company: 'Test Haulage', tin: '100 200 300', address: 'Kigali', contactName: 'Test Person',
  contactPhone: '0700 000 000', areas: ['Rwanda'],
}
const trucking = { ...base, type: 'trucking', years: 4, fleet: { 5: 2, 10: 0 }, features: ['GPS tracking on every truck'] }
const clearing = { ...base, type: 'clearing', licenceNo: 'RRA/1', borders: ['Mombasa Port'], contactPhone: '0700 000 001' }

test('an application is saved, emailed and managed by staff only', async () => {
  const res = await call('/partners', 'POST', trucking)
  assert.equal(res.status, 201)
  const { ref } = await res.json()
  assert.match(ref, /^PT-\d+$/)
  assert.equal((await call('/partners', 'POST', clearing)).status, 201)

  await alerts.notify()
  assert.equal(sent.length, 2)
  assert.match(sent[0].subject, /^New partner application PT-.+: Test Haulage$/)
  assert.match(sent[0].text, /Test Haulage/)

  assert.equal((await call('/staff/partners')).status, 401)
  assert.equal((await call(`/staff/partners/${ref}/status`, 'PUT', { from: 'New', to: 'Approved' })).status, 401)

  const login = await call('/staff/login', 'POST', { email: 'dee@example.com', password: 'a long test password' })
  const cookie = login.headers.get('set-cookie')!.split(';')[0]
  const list = await (await call('/staff/partners', 'GET', undefined, cookie)).json()
  assert.deepEqual(list.map((p: { type: string }) => p.type), ['clearing', 'trucking'])
  assert.deepEqual(list[1].details.fleet, [{ tons: 5, count: 2 }])
  assert.equal(list[1].details.tin, '100200300')

  const change = (from: string, to: string) => call(`/staff/partners/${ref}/status`, 'PUT', { from, to }, cookie)
  const changed = await change('New', 'Contacted')
  assert.equal((await changed.json()).updatedBy, 'Dee')
  assert.equal((await change('New', 'Approved')).status, 409)
  assert.equal((await change('Contacted', 'Delivered')).status, 400)
})

test('rejects incomplete applications and spam', async () => {
  const bad = [
    { ...trucking, tin: '123' },
    { ...trucking, company: '' },
    { ...trucking, fleet: {} },
    { ...trucking, areas: [] },
    { ...trucking, areas: ['Atlantis'] },
    { ...trucking, contactPhone: 'x' },
    { ...clearing, licenceNo: '' },
    { ...clearing, borders: [] },
    { ...trucking, type: 'other' },
    { ...trucking, trap: 'x' },
  ]
  for (const body of bad) assert.equal((await call('/partners', 'POST', body)).status, 400, JSON.stringify(body))
  for (let i = 0; i < 5; i++) assert.equal((await call('/partners', 'POST', trucking)).status, 201)
  assert.equal((await call('/partners', 'POST', trucking)).status, 429)
})
