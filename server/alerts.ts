import { setTimeout as sleep } from 'node:timers/promises'

import type { Query } from './app.ts'
import { createLimit } from './limits.ts'

export type Email = { subject: string; text: string }
export type SendEmail = (email: Email) => Promise<unknown>

/**
 * Emails dispatch about new requests. Each request is claimed first, so copies
 * of the server running at once don't send it twice, and marked as alerted only
 * once its email has gone. A claim runs out after five minutes, so an email
 * that failed is tried again by a later call. A flood of requests can't fill
 * the inbox: past the limit they wait and share one email.
 */
export function createAlerts(query: Query, send: SendEmail, dispatchUrl: string, { maxEmails = 10, retryMs = 3000 } = {}) {
  const limit = createLimit(query, 'alert-email', maxEmails, 10 * 60_000)

  async function sendPending() {
    const rows = await query(
      `UPDATE requests SET alert_claimed_at = now() WHERE id IN (
         SELECT id FROM requests
         WHERE alerted_at IS NULL AND status = 'Pending' AND created_at > now() - interval '3 days'
           AND (alert_claimed_at IS NULL OR alert_claimed_at < now() - interval '5 minutes')
         ORDER BY id LIMIT 50 FOR UPDATE SKIP LOCKED
       )
       RETURNING id, ref, title, route, detail, contact_name, contact_phone`
    )
    if (!rows.length) return
    const ids = rows.map((r) => r.id)
    if (!(await limit.allow('all'))) {
      await query('UPDATE requests SET alert_claimed_at = NULL WHERE id = ANY($1::bigint[])', [ids])
      return
    }
    const email = compose(rows.sort((a, b) => Number(a.id) - Number(b.id)), dispatchUrl)
    try {
      await send(email)
    } catch {
      await sleep(retryMs)
      await send(email)
    }
    await query('UPDATE requests SET alerted_at = now() WHERE id = ANY($1::bigint[])', [ids])
  }

  return {
    /** Call when a request arrives, and now and then to retry. Never throws. */
    notify: () =>
      sendPending().catch((error: Error) => console.error(`Could not send the new request alert, will retry: ${error.message}`)),
  }
}

function compose(rows: Record<string, unknown>[], dispatchUrl: string): Email {
  const subject = rows.length === 1 ? `New request ${rows[0].ref}: ${rows[0].route}` : `${rows.length} new requests`
  const blocks = rows.map((r) =>
    [`${r.ref}  ${r.route}`, r.title, r.detail, `Contact: ${r.contact_name}, ${r.contact_phone}`].join('\n')
  )
  return { subject, text: `${blocks.join('\n\n')}\n\nOpen dispatch: ${dispatchUrl}\n` }
}
