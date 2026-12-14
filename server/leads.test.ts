import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

import { PGlite } from '@electric-sql/pglite'

import { createApp } from './app.ts'
import { SCHEMA } from './schema.ts'

const db = new PGlite()
for (const statement of SCHEMA) await db.query(statement)
const app = createApp(async (text, params) => (await db.query<Record<string, unknown>>(text, params)).rows)
beforeEach(() => db.query('DELETE FROM rate_limits'))

const post = (path: string, body: unknown) =>
  app.request(`/api${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
const saved = async (table: string, ref: string) =>
  (await db.query<Record<string, any>>(`SELECT * FROM ${table} WHERE ref = $1`, [ref])).rows[0]

const person = { contactName: 'Test Person', contactPhone: '0700 000 000' }
const cargo = { type: 'cargo', service: 'both', load: 'reefer', from: 'KSEZ', to: 'Mombasa', goods: 'Avocados', tons: 23, when: 'This week', ...person }
const trucker = { signup: true, type: 'trucking', company: 'Test Haulage', load: 'both', sizes: [23, 10], count: 3, ...person }

test('a cargo lead is saved with its source and shown to the customer', async () => {
  const res = await post('/requests', { ...cargo, source: ' facebook / magerwa ' })
  assert.equal(res.status, 201)
  const request = await res.json()
  assert.match(request.ref, /^KG-/)
  assert.equal(request.title, 'Reefer truck + clearing · Avocados')
  assert.equal(request.route, 'KSEZ → Mombasa')
  assert.equal(request.detail, '23 tons, this week')
  const { details } = await saved('requests', request.ref)
  assert.equal(details.source, 'facebook / magerwa')
  assert.equal(details.load, 'reefer')
})

test('dry trucks and clearing alone are told apart', async () => {
  const dry = await (await post('/requests', { ...cargo, service: 'transport', load: 'dry', tons: undefined })).json()
  assert.equal(dry.title, 'Dry truck · Avocados')
  assert.equal(dry.detail, 'This week')
  const clearing = await (await post('/requests', { ...cargo, service: 'clearing', load: undefined })).json()
  assert.match(clearing.ref, /^CF-/)
  assert.equal((await saved('requests', clearing.ref)).type, 'clearing')
})

test('a partner can sign up with a few details', async () => {
  const { ref } = await (await post('/partners', { ...trucker, source: 'ksez-flyer' })).json()
  const row = await saved('partner_applications', ref)
  assert.deepEqual(row.details, { signup: true, load: 'both', sizes: [10, 23], count: 3, source: 'ksez-flyer' })
  assert.equal((await post('/partners', { signup: true, type: 'clearing', company: 'Agents', ...person })).status, 201)
})

test('rejects bad leads but never because of the source', async () => {
  for (const bad of [{ service: 'x' }, { load: 'x' }, { from: ' ' }, { goods: '' }, { tons: 0 }, { tons: 'many' }, { when: 'never' }, { contactPhone: '1' }])
    assert.equal((await post('/requests', { ...cargo, ...bad })).status, 400, JSON.stringify(bad))
  for (const bad of [{ sizes: [] }, { sizes: [7] }, { sizes: 10 }, { count: 0 }, { load: 'x' }, { company: '' }, { type: 'x' }])
    assert.equal((await post('/partners', { ...trucker, ...bad })).status, 400, JSON.stringify(bad))
  for (const source of [5, {}, 'x'.repeat(5000), 'a\0b', null]) {
    await db.query('DELETE FROM rate_limits')
    assert.equal((await post('/requests', { ...cargo, source })).status, 201)
  }
})
