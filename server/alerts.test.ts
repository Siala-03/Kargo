import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

import { PGlite } from '@electric-sql/pglite'

import { type Email, createAlerts } from './alerts.ts'
import { createApp } from './app.ts'
import { SCHEMA } from './schema.ts'

const db = new PGlite()
for (const statement of SCHEMA) await db.query(statement)
const query = async (text: string, params?: unknown[]) => (await db.query<Record<string, unknown>>(text, params)).rows

const post = (app: ReturnType<typeof createApp>, contactName = 'Test Person') =>
  app.request('/api/requests', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      type: 'quick', routeType: 'local', from: 'Huye', to: 'Rubavu', commodity: 'produce', size: 10, count: 1,
      pickupDate: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
      contactName, contactPhone: '+250 700 000 000',
    }),
  })

test('emails each request once, on its own', async () => {
  const sent: Email[] = []
  const alerts = createAlerts(query, async (email) => void sent.push(email), 'http://site/dispatch', { maxEmails: 1 })
  const app = createApp(query, { sendAlerts: alerts.notify })

  const { ref } = await (await post(app)).json()
  await sleep(100)
  assert.equal(sent.length, 1)
  assert.match(sent[0].subject, new RegExp(`${ref}: Huye → Rubavu`))
  assert.match(sent[0].text, /Test Person, \+250 700 000 000[\s\S]*http:\/\/site\/dispatch/)

  // Past the email limit they wait, then each still gets an email of its own.
  const burst = await Promise.all([post(app), post(app), post(app)])
  const refs = await Promise.all(burst.map(async (res) => (await res.json()).ref as string))
  await sleep(200)
  assert.equal(sent.length, 1)
  await query('DELETE FROM rate_limits')
  const roomy = createAlerts(query, async (email) => void sent.push(email), 'http://site/dispatch')
  await Promise.all([roomy.notify(), roomy.notify(), roomy.notify()])
  assert.deepEqual(sent.slice(1).map((e) => e.subject).sort(), refs.map((r) => `New request ${r}: Huye → Rubavu`).sort())
  for (const email of sent) assert.equal(email.text.match(/KG-\d+/g)?.length, 1)
})

test('a failed email does not affect the customer and is retried', async () => {
  await query('DELETE FROM rate_limits')
  let broken = true
  const sent: Email[] = []
  const alerts = createAlerts(
    query,
    async (email) => {
      if (broken) throw new Error('mail server down')
      sent.push(email)
    },
    'http://site/dispatch',
    { retryMs: 10 }
  )
  const res = await post(createApp(query, { sendAlerts: alerts.notify }), 'Retry Person')
  assert.equal(res.status, 201)
  await sleep(150)
  assert.equal(sent.length, 0)
  broken = false
  await alerts.notify()
  assert.equal(sent.length, 0)
  await query(`UPDATE requests SET alert_claimed_at = now() - interval '6 minutes'`)
  await alerts.notify()
  assert.match(sent[0].text, /Retry Person/)
})
