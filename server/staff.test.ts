import assert from 'node:assert/strict'
import { test } from 'node:test'

import { PGlite } from '@electric-sql/pglite'

import { createApp } from './app.ts'
import { SCHEMA } from './schema.ts'
import { saveStaff } from './staff.ts'

const db = new PGlite()
for (const statement of [...SCHEMA, ...SCHEMA]) await db.query(statement)
const query = async (text: string, params?: unknown[]) => (await db.query<Record<string, unknown>>(text, params)).rows
const app = createApp(query)

const password = 'a long test password'
await saveStaff(query, { email: ' Dispatch@Example.com ', name: 'Dee', password })

const call = (path: string, method = 'GET', body?: unknown, cookie = '') =>
  app.request(`/api${path}`, {
    method,
    headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
const cookieOf = (res: Response) => res.headers.get('set-cookie')!.split(';')[0]
const login = async () => cookieOf(await call('/staff/login', 'POST', { email: 'dispatch@example.com', password }))

const created = await call('/requests', 'POST', {
  type: 'quick', routeType: 'local', from: 'Huye', to: 'Rubavu', commodity: 'produce', size: 10, count: 1,
  pickupDate: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
  contactName: 'Test Person', contactPhone: '+250 700 000 000',
})
const { ref } = await created.json()
const customer = cookieOf(created)

test('staff data needs a staff session', async () => {
  for (const cookie of ['', customer, 'frostline_staff=made-up']) {
    assert.equal((await call('/staff/me', 'GET', undefined, cookie)).status, 401)
    assert.equal((await call('/staff/requests', 'GET', undefined, cookie)).status, 401)
    assert.equal((await call(`/staff/requests/${ref}/status`, 'PUT', { from: 'Pending', to: 'Confirmed' }, cookie)).status, 401)
  }
})

test('staff see contact details and change status; the customer sees the change', async () => {
  const cookie = await login()
  const [request] = await (await call('/staff/requests', 'GET', undefined, cookie)).json()
  assert.equal(request.contactPhone, '+250 700 000 000')

  const change = (from: string, to: string) => call(`/staff/requests/${ref}/status`, 'PUT', { from, to }, cookie)
  const changed = await change('Pending', 'Confirmed')
  assert.equal(changed.status, 200)
  assert.equal((await changed.json()).updatedBy, 'Dee')
  assert.equal((await change('Pending', 'Delivered')).status, 409)
  assert.equal((await change('Confirmed', 'Lost')).status, 400)

  const [seen] = await (await call('/requests', 'GET', undefined, customer)).json()
  assert.equal(seen.status, 'Confirmed')
  assert.equal(seen.contactPhone, undefined)
  assert.equal(seen.updatedBy, undefined)
})

test('signing out, expiry and a password reset each end the session', async () => {
  const me = async (cookie: string) => (await call('/staff/me', 'GET', undefined, cookie)).status
  const first = await login()
  assert.equal(await me(first), 200)
  await call('/staff/logout', 'POST', undefined, first)
  assert.equal(await me(first), 401)

  const second = await login()
  await db.query(`UPDATE staff_sessions SET expires_at = now() - interval '1 second'`)
  assert.equal(await me(second), 401)

  const third = await login()
  await saveStaff(query, { email: 'dispatch@example.com', name: 'Dee', password })
  assert.equal(await me(third), 401)
})

test('passwords are hashed, short ones refused, and guessing is blocked', async () => {
  const [staff] = await query('SELECT password_hash FROM staff')
  assert.ok(!String(staff.password_hash).includes(password))
  await assert.rejects(saveStaff(query, { email: 'a@b.co', name: 'A', password: 'short' }))

  await query('DELETE FROM rate_limits')
  const attempt = (email: string, pass: string) => call('/staff/login', 'POST', { email, password: pass })
  const unknown = await attempt('nobody@example.com', 'x')
  const wrong = await attempt('dispatch@example.com', 'x')
  assert.deepEqual(await unknown.json(), await wrong.json())
  for (let i = 0; i < 4; i++) assert.equal((await attempt('dispatch@example.com', 'x')).status, 401)
  assert.equal((await attempt('dispatch@example.com', password)).status, 429)
})

test('new staff can sign up but see nothing until another staff member approves them', async () => {
  await query('DELETE FROM rate_limits')
  const newcomer = { name: 'Nia', email: 'nia@example.com', password: 'another long password' }
  assert.equal((await call('/staff/signup', 'POST', { ...newcomer, password: 'short' })).status, 400)
  assert.equal((await call('/staff/signup', 'POST', newcomer)).status, 201)
  // A taken email gets the same answer and changes nothing.
  assert.equal((await call('/staff/signup', 'POST', { ...newcomer, email: 'dispatch@example.com' })).status, 201)

  const waiting = await call('/staff/login', 'POST', { email: newcomer.email, password: newcomer.password })
  assert.equal(waiting.status, 403)
  assert.equal(waiting.headers.get('set-cookie'), null)
  assert.equal((await call('/staff/login', 'POST', { email: newcomer.email, password: 'wrong password!' })).status, 401)

  const cookie = await login()
  const team = await (await call('/staff/team', 'GET', undefined, cookie)).json()
  const nia = team.find((m: { email: string }) => m.email === newcomer.email)
  assert.equal(nia.approved, false)
  assert.equal(team.find((m: { isMe: boolean }) => m.isMe).name, 'Dee')
  assert.equal((await call('/staff/team', 'GET', undefined, customer)).status, 401)

  const approved = await call(`/staff/team/${nia.id}/approve`, 'POST', undefined, cookie)
  assert.equal((await approved.json()).approvedBy, 'Dee')
  assert.equal((await call(`/staff/team/${nia.id}/approve`, 'POST', undefined, cookie)).status, 409)
  const niaCookie = cookieOf(await call('/staff/login', 'POST', { email: newcomer.email, password: newcomer.password }))
  assert.equal((await call('/staff/requests', 'GET', undefined, niaCookie)).status, 200)

  const me = team.find((m: { isMe: boolean }) => m.isMe)
  assert.equal((await call(`/staff/team/${me.id}`, 'DELETE', undefined, cookie)).status, 400)
  assert.equal((await call(`/staff/team/${nia.id}`, 'DELETE', undefined, cookie)).status, 200)
  assert.equal((await call('/staff/requests', 'GET', undefined, niaCookie)).status, 401)
})
