import assert from 'node:assert/strict'
import { test } from 'node:test'

import { PGlite } from '@electric-sql/pglite'

import { createApp } from './app.ts'
import { SCHEMA } from './schema.ts'

// A throwaway in-memory Postgres, so tests never touch the Neon database.
const db = new PGlite()
for (const statement of [...SCHEMA, ...SCHEMA]) await db.query(statement)
const app = createApp(async (text, params) => (await db.query<Record<string, unknown>>(text, params)).rows)

const soon = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)
const contact = { contactName: 'Test Person', contactPhone: '+250 700 000 000' }
const quick = {
  type: 'quick', routeType: 'local', from: 'Huye', to: 'Rubavu', commodity: 'produce',
  pickupDate: soon, size: 10, count: 2, ...contact,
}
const trucks = {
  type: 'trucks', routeType: 'regional', origin: { country: 'Rwanda', city: 'Huye' },
  stops: [{ country: 'Uganda', city: 'Kampala' }], commodity: 'dairy', tons: 18, trucks: { 23: 1 },
  pickupDate: soon, pickupWindow: 'Morning (08:00–12:00)', ...contact,
}
const clearing = {
  type: 'clearing', service: 'export', border: 'Mombasa Port', commodity: 'flowers', arrivalDate: soon,
  counterparty: "O'Neil; DROP TABLE requests;--", declaredValue: '100', currency: 'USD', needsTruck: true, ...contact,
}

const call = (path: string, method = 'GET', body?: unknown, cookie = '') =>
  app.request(`/api${path}`, {
    method,
    headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
const cookieOf = (res: Response) => res.headers.get('set-cookie')!.split(';')[0]

test('saves each kind of request and lists them newest first', async () => {
  const first = await call('/requests', 'POST', quick)
  assert.equal(first.status, 201)
  assert.match(first.headers.get('set-cookie')!, /HttpOnly/i)
  const cookie = cookieOf(first)
  assert.equal((await call('/requests', 'POST', trucks, cookie)).status, 201)
  assert.equal((await call('/requests', 'POST', clearing, cookie)).status, 201)

  const list = await (await call('/requests', 'GET', undefined, cookie)).json()
  assert.deepEqual(list.map((r: { title: string }) => r.title), [
    'Export clearance · Cut flowers', '1 × 23t reefer · Dairy products', '2 × 10t reefer · Fresh fruit & vegetables',
  ])
  assert.match(list[0].ref, /^CF-\d+$/)
  assert.match(list[1].ref, /^FL-\d+$/)
  const { rows } = await db.query<{ details: { needsTruck: boolean } }>(`SELECT details FROM requests WHERE type = 'clearing'`)
  assert.equal(rows[0].details.needsTruck, true)
})

test('a visitor cannot see or rate someone else’s request', async () => {
  const mine = await call('/requests', 'POST', quick)
  const { ref } = await mine.json()
  const other = cookieOf(await call('/requests', 'POST', quick))
  await db.query(`UPDATE requests SET status = 'Delivered' WHERE ref = $1`, [ref])

  const seen = await (await call('/requests', 'GET', undefined, other)).json()
  assert.ok(!seen.some((r: { ref: string }) => r.ref === ref))
  assert.deepEqual(await (await call('/requests')).json(), [])
  assert.equal((await call(`/requests/${ref}/rating`, 'PUT', { stars: 1 }, other)).status, 409)
  assert.equal((await call(`/requests/${ref}/rating`, 'PUT', { stars: 1 })).status, 409)
})

test('only a delivered trip can be rated, and only once', async () => {
  const res = await call('/requests', 'POST', { ...quick, contactPhone: '+250 700 000 001' })
  const cookie = cookieOf(res)
  const { ref } = await res.json()
  const rate = () => call(`/requests/${ref}/rating`, 'PUT', { stars: 4, tags: ['On time'], comment: 'Good' }, cookie)
  assert.equal((await rate()).status, 409)
  await db.query(`UPDATE requests SET status = 'Delivered' WHERE ref = $1`, [ref])
  const rated = await rate()
  assert.equal(rated.status, 200)
  assert.equal((await rated.json()).rating, 4)
  assert.equal((await rate()).status, 409)
})

test('rejects bad input', async () => {
  const bad: unknown[] = [
    { ...quick, contactPhone: 'call me' },
    { ...quick, contactName: ' ' },
    { ...quick, to: quick.from },
    { ...quick, pickupDate: '2020-01-01' },
    { ...quick, pickupDate: '2099-02-31' },
    { ...quick, count: 0 },
    { ...trucks, tons: 100 },
    { ...trucks, tons: 0 },
    { ...trucks, routeType: 'local' },
    { ...trucks, stops: [] },
    { ...clearing, border: 'Nowhere' },
    { type: 'other' },
    [],
  ]
  for (const body of bad) assert.equal((await call('/requests', 'POST', body)).status, 400, JSON.stringify(body))
  const form = await app.request('/api/requests', { method: 'POST', body: JSON.stringify(quick), headers: { 'content-type': 'text/plain' } })
  assert.equal(form.status, 400)
})
