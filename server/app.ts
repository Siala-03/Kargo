import { createHash, randomUUID } from 'node:crypto'

import { type Context, Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'

import { PHONE } from '../src/shared/reefer/data.ts'
import { accountRoutes, customerOf } from './accounts.ts'
import type { Email } from './alerts.ts'
import { clearExpiredLimits, createLimit } from './limits.ts'
import { COLUMNS, readJson, toServiceRequest } from './requests.ts'
import { staffRoutes } from './staff.ts'
import { InvalidInput, parsePartner, parseRating, parseRequest, parseSource } from './validate.ts'

export type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>

const COOKIE = 'frostline_visitor'

const MINUTE = 60_000

type Options = {
  /** Emails dispatch about requests they haven't been told of. Must not throw. */
  sendAlerts?: () => unknown
  /** The visitor's address, which spam limits are counted by. */
  clientIp?: (c: Context) => string
  /** Emails a customer, such as a password reset link. Off when email isn't set up. */
  emailCustomer?: (address: string, email: Email) => Promise<unknown>
  /** Where the website is, for links in messages. */
  siteUrl?: string
}

export function createApp(
  query: Query,
  { sendAlerts, clientIp = () => 'local', emailCustomer, siteUrl = 'http://localhost:5173' }: Options = {}
) {
  const app = new Hono().basePath('/api')

  // Generous, as mobile networks put many customers behind one address.
  const perAddress = createLimit(query, 'request-address', 10, 10 * MINUTE)
  const perAddressDaily = createLimit(query, 'request-address-day', 60, 24 * 60 * MINUTE)
  const perPhone = createLimit(query, 'request-phone', 5, 60 * MINUTE)
  const overall = createLimit(query, 'request-all', 300, 60 * MINUTE)

  /** Why a form can't be accepted right now, or null when it can. */
  async function refuseSpam(c: Context, body: unknown, contactPhone: string) {
    // People can't see this field; programs that fill in everything give themselves away.
    if ((body as { trap?: unknown }).trap) {
      return c.json({ error: `We could not send this request. Please call ${PHONE}.` }, 400)
    }
    const ip = clientIp(c)
    const allowed =
      (await perAddress.allow(ip)) &&
      (await perAddressDaily.allow(ip)) &&
      (await perPhone.allow(contactPhone.replace(/\D/g, '').slice(-9))) &&
      (await overall.allow('all'))
    if (allowed) return null
    return c.json({ error: `Too many requests for now. Please try again later or call ${PHONE}.` }, 429)
  }

  app.use(bodyLimit({ maxSize: 32 * 1024, onError: (c) => c.json({ error: 'That request is too large.' }, 413) }))

  app.onError((error, c) => {
    if (error instanceof InvalidInput) return c.json({ error: error.message }, 400)
    console.error(error)
    return c.json({ error: 'Something went wrong on our side. Please try again.' }, 500)
  })

  app.get('/requests', async (c) => {
    const owner = ownerOf(c)
    const customer = await customerOf(query, c)
    if (!owner && !customer) return c.json([])
    const rows = await query(
      `SELECT ${COLUMNS} FROM requests WHERE ${MINE} ORDER BY created_at DESC, id DESC LIMIT 200`,
      [owner ?? '', customer?.id ?? null]
    )
    return c.json(rows.map(toServiceRequest))
  })

  app.post('/requests', async (c) => {
    const body = await readJson(c)
    const r = parseRequest(body)
    const refusal = await refuseSpam(c, body, r.contactPhone)
    if (refusal) return refusal
    const owner = ownerOf(c) ?? startVisit(c)
    const customer = await customerOf(query, c)
    const [prefix, sequence] = r.type === 'clearing' ? ['CF-', 'clearing_ref_seq'] : ['KG-', 'truck_ref_seq']
    const rows = await query(
      `INSERT INTO requests
         (ref, owner_hash, type, title, route, detail, temp, contact_name, contact_phone, details, customer_id)
       VALUES ('${prefix}' || nextval('${sequence}'), $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10)
       RETURNING ${COLUMNS}`,
      [owner, r.type, r.title, r.route, r.detail, r.temp, r.contactName, r.contactPhone, JSON.stringify({ ...r.details, source: parseSource(body) }), customer?.id ?? null]
    )
    // Not awaited: the request is saved, so the customer needn't wait for the email.
    sendAlerts?.()
    return c.json(toServiceRequest(rows[0]), 201)
  })

  app.post('/partners', async (c) => {
    const body = await readJson(c)
    const p = parsePartner(body)
    const refusal = await refuseSpam(c, body, p.contactPhone)
    if (refusal) return refusal
    const [row] = await query(
      `INSERT INTO partner_applications (type, company, contact_name, contact_phone, details)
       VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING ref`,
      [p.type, p.company, p.contactName, p.contactPhone, JSON.stringify({ ...p.details, source: parseSource(body) })]
    )
    sendAlerts?.()
    return c.json({ ref: row.ref }, 201)
  })

  app.put('/requests/:ref/rating', async (c) => {
    const { stars, tags, comment } = parseRating(await readJson(c))
    const rows = await query(
      `UPDATE requests SET rating = $1, rating_tags = $2, rating_comment = $3
       WHERE ref = $4 AND (${mine(5)}) AND status = 'Delivered' AND rating IS NULL
       RETURNING ${COLUMNS}`,
      [stars, tags, comment, c.req.param('ref'), ownerOf(c) ?? '', (await customerOf(query, c))?.id ?? null]
    )
    if (!rows.length) return c.json({ error: 'This trip cannot be rated.' }, 409)
    return c.json(toServiceRequest(rows[0]))
  })

  app.route('/account', accountRoutes(query, { clientIp, visitorOf: ownerOf, endVisit, emailCustomer, siteUrl }))
  app.route('/staff', staffRoutes(query, { clientIp, sendAlerts, siteUrl }))

  app.get('/health', (c) => c.json({ ok: true }))

  // Run daily by Vercel. Harmless if anyone else calls it.
  app.get('/cron/alerts', async (c) => {
    await clearExpiredLimits(query)
    sendAlerts?.()
    return c.json({ ok: true })
  })

  app.notFound((c) => c.json({ error: 'Not found.' }, 404))
  return app
}

/** Requests the browser sent, by its visitor id in parameter n, or the signed-in customer's, in parameter n + 1. */
function mine(n: number) {
  return `owner_hash = $${n} OR customer_id = $${n + 1}`
}
const MINE = mine(1)

/**
 * Without an account, requests belong to the browser that sent them:
 * a random id in a cookie scripts can't read. Only its hash is stored.
 */
function ownerOf(c: Context): string | null {
  const id = getCookie(c, COOKIE)
  return id ? hash(id) : null
}

function startVisit(c: Context): string {
  const id = randomUUID()
  setCookie(c, COOKIE, id, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  })
  return hash(id)
}

function endVisit(c: Context) {
  deleteCookie(c, COOKIE, { path: '/' })
}

function hash(id: string): string {
  return createHash('sha256').update(id).digest('hex')
}
