import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

import { PGlite } from '@electric-sql/pglite'

import { createApp } from './app.ts'
import { SCHEMA } from './schema.ts'
import { saveStaff } from './staff.ts'

const db = new PGlite()
for (const statement of SCHEMA) await db.query(statement)
const query = async (text: string, params?: unknown[]) => (await db.query<Record<string, unknown>>(text, params)).rows
const newApp = () => createApp(query, { clientIp: (c) => c.req.header('x-test-ip') ?? 'none' })

beforeEach(() => query('DELETE FROM rate_limits'))

const send = (app: ReturnType<typeof newApp>, ip: string, phone: string, extra = {}) =>
  app.request('/api/requests', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-test-ip': ip },
    body: JSON.stringify({
      type: 'quick', routeType: 'local', from: 'Huye', to: 'Rubavu', commodity: 'produce', size: 10, count: 1,
      pickupDate: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
      contactName: 'Test Person', contactPhone: phone, ...extra,
    }),
  })
const phone = (n: number) => `+250 700 000 ${String(n).padStart(3, '0')}`

test('limits requests from one address without blocking others', async () => {
  const app = newApp()
  for (let i = 0; i < 10; i++) assert.equal((await send(app, 'a', phone(i))).status, 201)
  assert.equal((await send(app, 'a', phone(99))).status, 429)
  assert.equal((await send(app, 'b', phone(98))).status, 201)
})

test('limits requests for one phone number, however it is written', async () => {
  const app = newApp()
  for (const p of ['+250 788 111 222', '0788111222', '788-111-222', '+250788111222', '250 788 111 222']) {
    assert.equal((await send(app, p, p)).status, 201, p)
  }
  assert.equal((await send(app, 'new', '0788 111 222')).status, 429)
})

test('refuses a filled-in trap field and saves nothing', async () => {
  const count = async () => (await query('SELECT count(*)::int AS n FROM requests'))[0].n
  const before = await count()
  assert.equal((await send(newApp(), 'bot', phone(1), { trap: 'http://spam' })).status, 400)
  assert.equal(await count(), before)
})

test('guessing from one address does not lock staff out elsewhere', async () => {
  await saveStaff(query, { email: 'dee@example.com', name: 'Dee', password: 'a long test password' })
  const app = newApp()
  const login = (ip: string, password: string) =>
    app.request('/api/staff/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-test-ip': ip },
      body: JSON.stringify({ email: 'dee@example.com', password }),
    })
  for (let i = 0; i < 5; i++) assert.equal((await login('bad', 'x')).status, 401)
  assert.equal((await login('bad', 'a long test password')).status, 429)
  assert.equal((await login('office', 'a long test password')).status, 200)
})
