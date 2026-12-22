import { type Context, Hono, type MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'

import { RESET_HOURS, createResetLink } from './accounts.ts'
import type { Query } from './app.ts'
import { createLimit } from './limits.ts'
import { hashPassword, hashToken, newToken, verifyPassword } from './passwords.ts'
import { PARTNER_STATUSES, STATUSES } from '../src/shared/reefer/data.ts'
import { PARTNER_COLUMNS, STAFF_COLUMNS, readJson, toStaffPartner, toStaffRequest } from './requests.ts'
import { MIN_STAFF_PASSWORD, parseLogin, parseStaffSignup, parseStatusChange } from './validate.ts'

const COOKIE = 'frostline_staff'
const SESSION_HOURS = 12
const LOCK_MS = 15 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000
export const MIN_PASSWORD = MIN_STAFF_PASSWORD

const TEAM_COLUMNS = 'id, name, email, created_at, approved_at, approved_by'

type Env = { Variables: { staffId: string; staffName: string } }

type Options = { clientIp: (c: Context) => string; sendAlerts?: () => unknown; siteUrl: string }

export function staffRoutes(query: Query, { clientIp, sendAlerts, siteUrl }: Options) {
  const app = new Hono<Env>()
  // Each attempt counts before it is checked, so parallel guesses can't slip past.
  // Mostly by address as well as email, so a stranger can't lock staff out.
  const perPerson = createLimit(query, 'login-person', 5, LOCK_MS)
  const perAddress = createLimit(query, 'login-address', 30, LOCK_MS)
  const perEmail = createLimit(query, 'login-email', 100, LOCK_MS)
  const signups = createLimit(query, 'staff-signup-address', 5, HOUR_MS)

  const requireStaff: MiddlewareHandler<Env> = async (c, next) => {
    const token = getCookie(c, COOKIE)
    const rows = token
      ? await query(
          `SELECT s.id, s.name FROM staff_sessions x JOIN staff s ON s.id = x.staff_id
           WHERE x.token_hash = $1 AND x.expires_at > now() AND s.approved_at IS NOT NULL`,
          [hashToken(token)]
        )
      : []
    if (!rows.length) return c.json({ error: 'Please sign in.' }, 401)
    c.set('staffId', String(rows[0].id))
    c.set('staffName', String(rows[0].name))
    c.header('Cache-Control', 'no-store')
    await next()
  }

  app.post('/signup', async (c) => {
    const body = await readJson(c)
    const { name, email, password } = parseStaffSignup(body)
    if ((body as { trap?: unknown }).trap) return c.json({ error: 'We could not send this. Please try again later.' }, 400)
    if (!(await signups.allow(clientIp(c)))) return c.json({ error: 'Too many sign-ups from here. Try again in an hour.' }, 429)
    // Says the same whether or not the email is taken, so sign-up can't be used to find staff emails.
    await query(
      `INSERT INTO staff (email, name, password_hash, approved_at) VALUES ($1, $2, $3, NULL) ON CONFLICT (email) DO NOTHING`,
      [email, name, await hashPassword(password)]
    )
    return c.json({ ok: true }, 201)
  })

  app.post('/login', async (c) => {
    const { email, password } = parseLogin(await readJson(c))
    const ip = clientIp(c)
    const person = `${ip} ${email}`
    const allowed = (await perPerson.allow(person)) && (await perAddress.allow(ip)) && (await perEmail.allow(email))
    if (!allowed) {
      return c.json({ error: 'Too many attempts. Wait 15 minutes and try again.' }, 429)
    }
    const [staff] = await query('SELECT id, name, password_hash, approved_at FROM staff WHERE email = $1', [email])
    const valid = await verifyPassword(password, staff ? String(staff.password_hash) : null)
    if (!staff || !valid) return c.json({ error: 'Wrong email or password.' }, 401)
    await perPerson.clear(person)
    if (!staff.approved_at) {
      return c.json({ error: 'Your account is waiting for approval. Ask someone at dispatch to approve it.' }, 403)
    }

    const token = newToken()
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

  app.get('/team', requireStaff, async (c) => {
    const rows = await query(`SELECT ${TEAM_COLUMNS} FROM staff ORDER BY approved_at IS NOT NULL, created_at DESC`)
    return c.json(rows.map((row) => toTeamMember(row, c.get('staffId'))))
  })

  app.post('/team/:id/approve', requireStaff, async (c) => {
    const rows = await query(
      `UPDATE staff SET approved_at = now(), approved_by = $1
       WHERE id = $2 AND approved_at IS NULL RETURNING ${TEAM_COLUMNS}`,
      [c.get('staffName'), whole(c.req.param('id'))]
    )
    if (!rows.length) return c.json({ error: 'Someone else just changed this person. The list has been refreshed.' }, 409)
    return c.json(toTeamMember(rows[0], c.get('staffId')))
  })

  /** Declines someone waiting, or takes away a staff member's access. Their sessions go with them. */
  app.delete('/team/:id', requireStaff, async (c) => {
    const id = whole(c.req.param('id'))
    if (id === c.get('staffId')) return c.json({ error: 'You cannot remove yourself.' }, 400)
    const rows = await query('DELETE FROM staff WHERE id = $1 RETURNING id', [id])
    if (!rows.length) return c.json({ error: 'Someone else just changed this person. The list has been refreshed.' }, 409)
    return c.json({ ok: true })
  })

  app.get('/customers', requireStaff, async (c) => {
    const rows = await query(
      `SELECT u.id, u.name, u.phone, u.email, u.created_at, count(r.id)::int AS requests
       FROM customers u LEFT JOIN requests r ON r.customer_id = u.id
       GROUP BY u.id ORDER BY u.created_at DESC LIMIT 1000`
    )
    return c.json(
      rows.map((row) => ({
        id: String(row.id),
        name: String(row.name),
        phone: String(row.phone),
        email: (row.email as string) ?? null,
        createdAt: new Date(row.created_at as string | Date).toISOString(),
        requests: Number(row.requests),
      }))
    )
  })

  /** For a customer who forgot their password and has no email: staff send them this link themselves. */
  app.post('/customers/:id/reset', requireStaff, async (c) => {
    const [customer] = await query('SELECT id FROM customers WHERE id = $1', [whole(c.req.param('id'))])
    if (!customer) return c.json({ error: 'This customer no longer exists.' }, 404)
    const link = await createResetLink(query, customer.id, RESET_HOURS.staff, siteUrl, c.get('staffName'))
    return c.json({ link, hours: RESET_HOURS.staff })
  })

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

/** Adds a staff member, already approved, or resets the password of one and signs them out everywhere. */
export async function saveStaff(query: Query, input: { email: string; name: string; password: string }) {
  const { email, name, password } = parseStaffSignup(input)
  const [staff] = await query(
    `INSERT INTO staff (email, name, password_hash, approved_at) VALUES ($1, $2, $3, now())
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash,
       approved_at = coalesce(staff.approved_at, now())
     RETURNING id`,
    [email, name, await hashPassword(password)]
  )
  await query('DELETE FROM staff_sessions WHERE staff_id = $1', [staff.id])
  return email
}

function toTeamMember(row: Record<string, unknown>, me: string) {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    createdAt: new Date(row.created_at as string | Date).toISOString(),
    approved: row.approved_at != null,
    approvedBy: (row.approved_by as string) ?? undefined,
    isMe: String(row.id) === me,
  }
}

/** An id from the address. Anything else matches nobody. */
function whole(value: string): string {
  return /^\d{1,18}$/.test(value) ? value : '0'
}
