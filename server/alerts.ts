import { setTimeout as sleep } from 'node:timers/promises'

import type { Query } from './app.ts'
import { createLimit } from './limits.ts'

export type Email = { subject: string; text: string }
export type SendEmail = (email: Email) => Promise<unknown>

type Item = { id: unknown; ref: string; heading: string; lines: string[] }

const SOURCES = [
  {
    table: 'requests',
    isNew: `status = 'Pending'`,
    columns: 'id, ref, title, route, detail, contact_name, contact_phone',
    one: 'New request',
    many: 'new requests',
    item: (r: Record<string, unknown>): Item => ({
      id: r.id, ref: String(r.ref), heading: String(r.route), lines: [String(r.title), String(r.detail), contact(r)],
    }),
  },
  {
    table: 'partner_applications',
    isNew: `status = 'New'`,
    columns: 'id, ref, type, company, contact_name, contact_phone',
    one: 'New partner application',
    many: 'new partner applications',
    item: (r: Record<string, unknown>): Item => ({
      id: r.id, ref: String(r.ref), heading: String(r.company),
      lines: [r.type === 'trucking' ? 'Trucking & logistics' : 'Clearing & forwarding', contact(r)],
    }),
  },
]
type Source = (typeof SOURCES)[number]

/**
 * Emails dispatch about new requests and partner applications. Each is claimed
 * first, so copies of the server running at once don't send it twice, and
 * marked as alerted only once its email has gone. A claim runs out after five
 * minutes, so an email that failed is tried again by a later call. A flood
 * can't fill the inbox: past the limit they wait and share one email.
 */
export function createAlerts(query: Query, send: SendEmail, dispatchUrl: string, { maxEmails = 10, retryMs = 3000 } = {}) {
  const limit = createLimit(query, 'alert-email', maxEmails, 10 * 60_000)

  async function claim(source: Source): Promise<Item[]> {
    const rows = await query(
      `UPDATE ${source.table} SET alert_claimed_at = now() WHERE id IN (
         SELECT id FROM ${source.table}
         WHERE alerted_at IS NULL AND ${source.isNew} AND created_at > now() - interval '3 days'
           AND (alert_claimed_at IS NULL OR alert_claimed_at < now() - interval '5 minutes')
         ORDER BY id LIMIT 50 FOR UPDATE SKIP LOCKED
       )
       RETURNING ${source.columns}`
    )
    return rows.sort((a, b) => Number(a.id) - Number(b.id)).map(source.item)
  }

  async function sendPending(source: Source) {
    const items = await claim(source)
    if (!items.length) return
    const ids = items.map((i) => i.id)
    if (!(await limit.allow('all'))) {
      await query(`UPDATE ${source.table} SET alert_claimed_at = NULL WHERE id = ANY($1::bigint[])`, [ids])
      return
    }
    const email = compose(source, items, dispatchUrl)
    try {
      await send(email)
    } catch {
      await sleep(retryMs)
      await send(email)
    }
    await query(`UPDATE ${source.table} SET alerted_at = now() WHERE id = ANY($1::bigint[])`, [ids])
  }

  return {
    /** Call when something arrives, and now and then to retry. Never throws. */
    async notify() {
      for (const source of SOURCES) {
        await sendPending(source).catch((error: Error) =>
          console.error(`Could not send the ${source.one.toLowerCase()} alert, will retry: ${error.message}`)
        )
      }
    },
  }
}

function contact(r: Record<string, unknown>) {
  return `Contact: ${r.contact_name}, ${r.contact_phone}`
}

function compose(source: Source, items: Item[], dispatchUrl: string): Email {
  const subject = items.length === 1 ? `${source.one} ${items[0].ref}: ${items[0].heading}` : `${items.length} ${source.many}`
  const blocks = items.map((i) => [`${i.ref}  ${i.heading}`, ...i.lines].join('\n'))
  return { subject, text: `${blocks.join('\n\n')}\n\nOpen dispatch: ${dispatchUrl}\n` }
}
