import { type Context, Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'

import type { Query } from './app.ts'
import { createLimit } from './limits.ts'
import { hashPassword, hashToken, newToken, verifyPassword } from './passwords.ts'
import { readJson } from './requests.ts'
import { parseCustomerLogin, parseCustomerSignup } from './validate.ts'

const COOKIE = 'frostline_customer'
const SESSION_DAYS = 30
const LOCK_MS = 15 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000

export type Customer = { id: string; name: string; phone: string; email: string | null }

/** The signed-in customer, or null. */
export async function customerOf(query: Query, c: Context): Promise<Customer | null> {
  const token = getCookie(c, COOKIE)
  if (!token) return null
  const [row] = await query(
    `SELECT u.id, u.name, u.phone, u.email FROM customer_sessions x JOIN customers u ON u.id = x.customer_id
     WHERE x.token_hash = $1 AND x.expires_at > now()`,
    [hashToken(token)]
  )
  return row ? { id: String(row.id), name: String(row.name), phone: String(row.phone), email: (row.email as string) ?? null } : null
}

type Options = {
  clientIp: (c: Context) => string
  /** The hash of this browser's visitor id, if it has sent requests without an account. */
  visitorOf: (c: Context) => string | null
  /** Forgets this browser's visitor id, so the next person on it doesn't see the requests. */
  endVisit: (c: Context) => void
}

export function accountRoutes(query: Query, { clientIp, visitorOf, endVisit }: Options) {
  const app = new Hono()
  const perPerson = createLimit(query, 'customer-login-person', 5, LOCK_MS)
  const perAddress = createLimit(query, 'customer-login-address', 30, LOCK_MS)
  const signups = createLimit(query, 'customer-signup-address', 10, HOUR_MS)

  /** Starts a session, and moves this browser's earlier requests into the account. */
  async function signIn(c: Context, customerId: unknown) {
    const token = newToken()
    await query('DELETE FROM customer_sessions WHERE expires_at < now()')
    await query(
      `INSERT INTO customer_sessions (token_hash, customer_id, expires_at)
       VALUES ($1, $2, now() + interval '${SESSION_DAYS} days')`,
      [hashToken(token), customerId]
    )
    const visitor = visitorOf(c)
    if (visitor) {
      await query('UPDATE requests SET customer_id = $1 WHERE owner_hash = $2 AND customer_id IS NULL', [customerId, visitor])
    }
    setCookie(c, COOKIE, token, {
      httpOnly: true,
      sameSite: 'Lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/api',
      maxAge: SESSION_DAYS * 24 * 60 * 60,
    })
  }

  app.post('/signup', async (c) => {
    const body = await readJson(c)
    const input = parseCustomerSignup(body)
    if ((body as { trap?: unknown }).trap) return c.json({ error: 'We could not create the account. Please try again later.' }, 400)
    if (!(await signups.allow(clientIp(c)))) return c.json({ error: 'Too many sign-ups from here. Try again in an hour.' }, 429)
    const [taken] = await query('SELECT phone FROM customers WHERE phone = $1 OR email = $2', [input.phone, input.email])
    if (taken) {
      const what = taken.phone === input.phone ? 'phone number' : 'email'
      return c.json({ error: `An account with this ${what} already exists. Sign in instead.` }, 409)
    }
    const [row] = await query(
      `INSERT INTO customers (name, phone, email, password_hash) VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING RETURNING id, name, phone, email`,
      [input.name, input.phone, input.email, await hashPassword(input.password)]
    )
    if (!row) return c.json({ error: 'An account with these details already exists. Sign in instead.' }, 409)
    await signIn(c, row.id)
    return c.json({ name: row.name, phone: row.phone, email: row.email ?? null }, 201)
  })

  app.post('/login', async (c) => {
    const input = parseCustomerLogin(await readJson(c))
    const login = 'email' in input ? input.email : input.phone
    const ip = clientIp(c)
    const person = `${ip} ${login}`
    if (!((await perPerson.allow(person)) && (await perAddress.allow(ip)))) {
      return c.json({ error: 'Too many attempts. Wait 15 minutes and try again.' }, 429)
    }
    const [row] = await query(
      `SELECT id, name, phone, email, password_hash FROM customers WHERE ${'email' in input ? 'email' : 'phone'} = $1`,
      [login]
    )
    const valid = await verifyPassword(input.password, row ? String(row.password_hash) : null)
    if (!row || !valid) return c.json({ error: 'Wrong phone number, email or password.' }, 401)
    await perPerson.clear(person)
    await signIn(c, row.id)
    return c.json({ name: row.name, phone: row.phone, email: row.email ?? null })
  })

  app.post('/logout', async (c) => {
    const token = getCookie(c, COOKIE)
    if (token) await query('DELETE FROM customer_sessions WHERE token_hash = $1', [hashToken(token)])
    deleteCookie(c, COOKIE, { path: '/api' })
    endVisit(c)
    return c.json({ ok: true })
  })

  app.get('/me', async (c) => {
    c.header('Cache-Control', 'no-store')
    const customer = await customerOf(query, c)
    if (!customer) return c.json({ error: 'Please sign in.' }, 401)
    return c.json({ name: customer.name, phone: customer.phone, email: customer.email })
  })

  return app
}
