import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

import { type Context, Hono, type MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'

import type { Query } from './app.ts'
import { createLimit } from './limits.ts'
import { PARTNER_STATUSES, STATUSES } from '../src/shared/reefer/data.ts'
import { PARTNER_COLUMNS, STAFF_COLUMNS, readJson, toStaffPartner, toStaffRequest } from './requests.ts'
import { InvalidInput, parseLogin, parseStatusChange } from './validate.ts'

const COOKIE = 'frostline_staff'
const SESSION_HOURS = 12
const LOCK_MS = 15 * 60 * 1000
export const MIN_PASSWORD = 12

type Env = { Variables: { staffName: string } }

export function staffRoutes(query: Query, clientIp: (c: Context) => string, sendAlerts?: () => unknown) {
  const app = new Hono<Env>()
  // Each attempt counts before it is checked, so parallel guesses can't slip past.
  // Mostly by address as well as email, so a stranger can't lock staff out.
  const perPerson = createLimit(query, 'login-person', 5, LOCK_MS)
  const perAddress = createLimit(query, 'login-address', 30, LOCK_MS)
  const perEmail = createLimit(query, 'login-email', 100, LOCK_MS)

  const requireStaff: MiddlewareHandler<Env> = async (c, next) => {
    const token = getCookie(c, COOKIE)
    const rows = token
      ? await query(
          `SELECT s.name FROM staff_sessions x JOIN staff s ON s.id = x.staff_id
           WHERE x.token_hash = $1 AND x.expires_at > now()`,
          [hashToken(token)]
        )
      : []
    if (!rows.length) return c.json({ error: 'Please sign in.' }, 401)
    c.set('staffName', String(rows[0].name))
    c.header('Cache-Control', 'no-store')
    await next()
  }

  app.post('/login', async (c) => {
    const { email, password } = parseLogin(await readJson(c))
    const ip = clientIp(c)
    const person = `${ip} ${email}`
    const allowed = (await perPerson.allow(person)) && (await perAddress.allow(ip)) && (await perEmail.allow(email))
    if (!allowed) {
      return c.json({ error: 'Too many attempts. Wait 15 minutes and try again.' }, 429)
    }
    const [staff] = await query('SELECT id, name, password_hash FROM staff WHERE email = $1', [email])
    // Always checks a hash, so the time taken doesn't reveal which emails exist.
    const valid = await verifyPassword(password, staff ? String(staff.password_hash) : await DUMMY_HASH)
    if (!staff || !valid) return c.json({ error: 'Wrong email or password.' }, 401)
    await perPerson.clear(person)

    const token = randomBytes(32).toString('base64url')
    await query('DELETE FROM staff_sessions WHERE expires_at < now()')
    await query(
      `INSERT INTO staff_sessions (token_hash, staff_id, expires_at)
       VALUES ($1, $2, now() + interval '${SESSION_HOURS} hours')`,
      [hashToken(token), staff.id]
    )
    setCookie(c, COOKIE, token, {
      httpOnly: true,
      sameSite: 'Strict',
      secure: process.env.NODE_ENV === 'production',
      path: '/api/staff',
      maxAge: SESSION_HOURS * 60 * 60,
    })
    return c.json({ name: staff.name })
  })

  app.post('/logout', async (c) => {
    const token = getCookie(c, COOKIE)
    if (token) await query('DELETE FROM staff_sessions WHERE token_hash = $1', [hashToken(token)])
    deleteCookie(c, COOKIE, { path: '/api/staff' })
    return c.json({ ok: true })
  })

  app.get('/me', requireStaff, (c) => c.json({ name: c.get('staffName') }))

  app.get('/requests', requireStaff, async (c) => {
    const rows = await query(`SELECT ${STAFF_COLUMNS} FROM requests ORDER BY created_at DESC, id DESC LIMIT 500`)
    // The dispatch screen asks often, which makes it a good moment to retry a failed email.
    sendAlerts?.()
    return c.json(rows.map(toStaffRequest))
  })

  app.get('/partners', requireStaff, async (c) => {
    const rows = await query(`SELECT ${PARTNER_COLUMNS} FROM partner_applications ORDER BY created_at DESC, id DESC LIMIT 500`)
    return c.json(rows.map(toStaffPartner))
  })

  app.put('/partners/:ref/status', requireStaff, async (c) => {
    const { from, to } = parseStatusChange(await readJson(c), PARTNER_STATUSES)
    const rows = await query(
      `UPDATE partner_applications SET status = $1, updated_by = $2, updated_at = now()
       WHERE ref = $3 AND status = $4 RETURNING ${PARTNER_COLUMNS}`,
      [to, c.get('staffName'), c.req.param('ref'), from]
    )
    if (!rows.length) return c.json({ error: 'Someone else just changed this application. The list has been refreshed.' }, 409)
    return c.json(toStaffPartner(rows[0]))
  })

  app.put('/requests/:ref/status', requireStaff, async (c) => {
    const { from, to } = parseStatusChange(await readJson(c), STATUSES)
    // Only from the status this person was looking at, so two dispatchers can't undo each other unseen.
    const rows = await query(
      `UPDATE requests SET status = $1, updated_by = $2, updated_at = now()
       WHERE ref = $3 AND status = $4 RETURNING ${STAFF_COLUMNS}`,
      [to, c.get('staffName'), c.req.param('ref'), from]
    )
    if (!rows.length) return c.json({ error: 'Someone else just changed this request. The list has been refreshed.' }, 409)
    return c.json(toStaffRequest(rows[0]))
  })

  return app
}

/** Adds a staff member, or resets the password of one and signs them out everywhere. */
export async function saveStaff(query: Query, input: { email: string; name: string; password: string }) {
  const email = input.email.trim().toLowerCase()
  const name = input.name.trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InvalidInput('Enter a valid email address.')
  if (!name) throw new InvalidInput('Enter a name.')
  if (input.password.length < MIN_PASSWORD) throw new InvalidInput(`Use at least ${MIN_PASSWORD} characters for the password.`)
  if (input.password.length > 200) throw new InvalidInput('That password is too long.')
  const [staff] = await query(
    `INSERT INTO staff (email, name, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash
     RETURNING id`,
    [email, name, await hashPassword(input.password)]
  )
  await query('DELETE FROM staff_sessions WHERE staff_id = $1', [staff.id])
  return email
}

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, 64, { N: 2 ** 15, r: 8, p: 3, maxmem: 128 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key)
    )
  )
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  return `${salt.toString('base64')}:${(await derive(password, salt)).toString('base64')}`
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'base64'))
  return timingSafeEqual(await derive(password, salt), key)
}

const DUMMY_HASH = hashPassword(randomBytes(16).toString('hex'))

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
