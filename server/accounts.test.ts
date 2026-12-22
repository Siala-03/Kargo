import assert from 'node:assert/strict'
import { test } from 'node:test'

import { PGlite } from '@electric-sql/pglite'

import { createApp } from './app.ts'
import { SCHEMA } from './schema.ts'
import { saveStaff } from './staff.ts'

const db = new PGlite()
for (const statement of [...SCHEMA, ...SCHEMA]) await db.query(statement)
const query = async (text: string, params?: unknown[]) => (await db.query<Record<string, unknown>>(text, params)).rows
const sent: { to: string; text: string }[] = []
const app = createApp(query, {
  siteUrl: 'https://example.test',
  emailCustomer: async (to, email) => void sent.push({ to, text: email.text }),
})

const call = (path: string, method = 'GET', body?: unknown, cookie = '') =>
  app.request(`/api${path}`, {
    method,
    headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
const cookiesOf = (res: Response) => res.headers.getSetCookie().map((c) => c.split(';')[0])
const join = (...lists: string[][]) => lists.flat().filter((c) => !c.endsWith('=')).join('; ')
const refs = async (cookie: string) =>
  ((await (await call('/requests', 'GET', undefined, cookie)).json()) as { ref: string }[]).map((r) => r.ref).sort()

const request = {
  type: 'quick', routeType: 'local', from: 'Huye', to: 'Rubavu', commodity: 'produce', size: 10, count: 1,
  pickupDate: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
  contactName: 'Aline', contactPhone: '+250 788 123 456',
}
const account = { name: 'Aline', phone: '0788 123 456', email: 'Aline@Example.com', password: 'eight+chars' }

test('a customer signs up, keeps the requests sent before, and sees them on another device', async () => {
  const sent = await call('/requests', 'POST', request)
  const { ref: before } = await sent.json()
  const visitor = cookiesOf(sent)

  assert.equal((await call('/account/signup', 'POST', { ...account, password: 'short' })).status, 400)
  const signedUp = await call('/account/signup', 'POST', account, join(visitor))
  assert.equal(signedUp.status, 201)
  assert.deepEqual(await signedUp.json(), { name: 'Aline', phone: '+250788123456', email: 'aline@example.com' })
  const session = cookiesOf(signedUp)
  assert.equal((await call('/account/signup', 'POST', { ...account, phone: '+250 788 123 456' })).status, 409)

  const { ref: after } = await (await call('/requests', 'POST', request, join(visitor, session))).json()
  assert.deepEqual(await refs(join(visitor, session)), [before, after].sort())

  // Another phone, signing in by phone number or by email.
  for (const login of ['+250788123456', 'ALINE@example.com']) {
    const res = await call('/account/login', 'POST', { login, password: account.password })
    assert.equal(res.status, 200)
    assert.deepEqual(await refs(join(cookiesOf(res))), [before, after].sort())
  }
  assert.equal((await call('/account/me', 'GET', undefined, join(session))).status, 200)
})

test('wrong details are refused alike, and signing out hides the requests on that browser', async () => {
  const unknown = await call('/account/login', 'POST', { login: '0700 000 999', password: 'whatever1' })
  const wrong = await call('/account/login', 'POST', { login: '0788123456', password: 'whatever1' })
  assert.equal(unknown.status, 401)
  assert.deepEqual(await unknown.json(), await wrong.json())

  const res = await call('/account/login', 'POST', { login: '0788123456', password: account.password })
  const session = cookiesOf(res)
  assert.equal((await refs(join(session))).length, 2)
  const out = await call('/account/logout', 'POST', undefined, join(session))
  assert.ok(out.headers.getSetCookie().some((c) => c.startsWith('frostline_visitor=;')))
  assert.equal((await call('/account/me', 'GET', undefined, join(session))).status, 401)
  assert.deepEqual(await refs(join(session)), [])
})

test('someone else’s account sees none of these requests', async () => {
  const res = await call('/account/signup', 'POST', { name: 'Bo', phone: '+256 700 111 222', password: 'another pw' })
  assert.deepEqual(await refs(join(cookiesOf(res))), [])
})

const tokenIn = (text: string) => text.match(/reset-password#([\w-]+)/)![1]

test('a customer with an email gets a one-time link that sets a new password and ends old sessions', async () => {
  await query('DELETE FROM rate_limits')
  const old = cookiesOf(await call('/account/login', 'POST', { login: '0788123456', password: account.password }))

  const unknown = await call('/account/forgot', 'POST', { login: 'nobody@example.com' })
  const known = await call('/account/forgot', 'POST', { login: '+250 788 123 456' })
  assert.deepEqual(await unknown.json(), await known.json())
  assert.equal(sent.length, 1)
  assert.equal(sent[0].to, 'aline@example.com')
  const token = tokenIn(sent[0].text)

  assert.equal((await call('/account/reset', 'POST', { token, password: 'short' })).status, 400)
  const reset = await call('/account/reset', 'POST', { token, password: 'a brand new one' })
  assert.equal(reset.status, 200)
  assert.equal((await call('/account/me', 'GET', undefined, join(cookiesOf(reset)))).status, 200)
  assert.equal((await call('/account/me', 'GET', undefined, join(old))).status, 401)
  assert.equal((await call('/account/reset', 'POST', { token, password: 'used it twice' })).status, 400)
  assert.equal((await call('/account/login', 'POST', { login: '0788123456', password: account.password })).status, 401)
  assert.equal((await call('/account/login', 'POST', { login: '0788123456', password: 'a brand new one' })).status, 200)
})

test('a customer without an email gets no email; staff make them a link instead', async () => {
  sent.length = 0
  await query('DELETE FROM rate_limits')
  assert.equal((await call('/account/forgot', 'POST', { login: '+256 700 111 222' })).status, 200)
  assert.equal(sent.length, 0)

  await saveStaff(query, { email: 'staff@example.com', name: 'Sam', password: 'a long staff password' })
  const staff = join(cookiesOf(await call('/staff/login', 'POST', { email: 'staff@example.com', password: 'a long staff password' })))
  const customers = await (await call('/staff/customers', 'GET', undefined, staff)).json()
  const bo = customers.find((u: { name: string }) => u.name === 'Bo')
  assert.equal((await call(`/staff/customers/${bo.id}/reset`, 'POST')).status, 401)
  const { link } = await (await call(`/staff/customers/${bo.id}/reset`, 'POST', undefined, staff)).json()
  assert.ok(link.startsWith('https://example.test/reset-password#'))

  await db.query(`UPDATE customer_resets SET expires_at = now() - interval '1 second'`)
  assert.equal((await call('/account/reset', 'POST', { token: tokenIn(link), password: 'too late now' })).status, 400)
})
