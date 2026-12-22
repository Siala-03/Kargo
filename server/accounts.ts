import { type Context, Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'

import { PHONE } from '../src/shared/reefer/data.ts'
import type { Email } from './alerts.ts'
import type { Query } from './app.ts'
import { createLimit } from './limits.ts'
import { hashPassword, hashToken, newToken, verifyPassword } from './passwords.ts'
import { readJson } from './requests.ts'
import { parseCustomerLogin, parseCustomerSignup, parseForgot, parseReset } from './validate.ts'

const COOKIE = 'frostline_customer'
const SESSION_DAYS = 30
const LOCK_MS = 15 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000
/** How long a reset link works: emailed ones arrive at once, ones staff make may wait to be read. */
export const RESET_HOURS = { email: 1, staff: 24 }

/** A one-time link that lets a customer choose a new password. Only its hash is stored. */
export async function createResetLink(query: Query, customerId: unknown, hours: number, siteUrl: string, createdBy: string | null) {
  const token = newToken()
  await query('DELETE FROM customer_resets WHERE expires_at < now()')
  await query(
    `INSERT INTO customer_resets (token_hash, customer_id, expires_at, created_by)
     VALUES ($1, $2, now() + $3::int * interval '1 hour', $4)`,
    [hashToken(token), customerId, hours, createdBy]
  )
  // After the #, so the token isn't sent to the server or kept in its logs when the page opens.
  return `${siteUrl}/reset-password#${token}`
}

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
  emailCustomer?: (address: string, email: Email) => Promise<unknown>
  siteUrl: string
  /** The hash of this browser's visitor id, if it has sent requests without an account. */
  visitorOf: (c: Context) => string | null
  /** Forgets this browser's visitor id, so the next person on it doesn't see the requests. */
  endVisit: (c: Context) => void
}

export function accountRoutes(query: Query, { clientIp, visitorOf, endVisit, emailCustomer, siteUrl }: Options) {
  const app = new Hono()
  const perPerson = createLimit(query, 'customer-login-person', 5, LOCK_MS)
  const perAddress = createLimit(query, 'customer-login-address', 30, LOCK_MS)
  const signups = createLimit(query, 'customer-signup-address', 10, HOUR_MS)
  const forgotByAddress = createLimit(query, 'customer-forgot-address', 10, HOUR_MS)
  const forgotByPerson = createLimit(query, 'customer-forgot-person', 3, HOUR_MS)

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

  /** Emails a reset link if the account has an email. Answers the same either way, so it doesn't reveal who has an account. */
  app.post('/forgot', async (c) => {
    const who = parseForgot(await readJson(c))
    const login = 'email' in who ? who.email : who.phone
    if (!((await forgotByAddress.allow(clientIp(c))) && (await forgotByPerson.allow(login)))) {
      return c.json({ error: `Too many tries. Wait an hour, or call dispatch on ${PHONE}.` }, 429)
    }
    const [row] = await query(`SELECT id, name, email FROM customers WHERE ${'email' in who ? 'email' : 'phone'} = $1`, [login])
    if (row?.email && emailCustomer) {
      const link = await createResetLink(query, row.id, RESET_HOURS.email, siteUrl, null)
      try {
        await emailCustomer(String(row.email), {
          subject: 'Choose a new Kagoline password',
          text: [
            `Hello ${row.name},`,
            '',
            'Open this link to choose a new password for your Kagoline account. It works once, for one hour:',
            link,
            '',
            `If you didn't ask for this, ignore this email: your password stays the same. Questions? Call ${PHONE}.`,
          ].join('\n'),
        })
      } catch (error) {
        console.error('Could not email a password reset link', error)
      }
    }
    return c.json({
      message: `If your account has an email address, we have sent a link to it. No email on your account, or nothing arrived? Call dispatch on ${PHONE} and we will send you a link.`,
    })
  })

  app.post('/reset', async (c) => {
    const { token, password } = parseReset(await readJson(c))
    // Deleted as it is used, so a link works only once.
    const [reset] = await query(
      'DELETE FROM customer_resets WHERE token_hash = $1 AND expires_at > now() RETURNING customer_id',
      [hashToken(token)]
    )
    if (!reset) return c.json({ error: 'This link has expired or was already used. Ask for a new one.' }, 400)
    const [row] = await query(
      'UPDATE customers SET password_hash = $1 WHERE id = $2 RETURNING id, name, phone, email',
      [await hashPassword(password), reset.customer_id]
    )
    // Signs out everyone using the old password, and cancels any other links.
    await query('DELETE FROM customer_sessions WHERE customer_id = $1', [row.id])
    await query('DELETE FROM customer_resets WHERE customer_id = $1', [row.id])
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
