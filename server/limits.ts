import { createHash } from 'node:crypto'

import type { Query } from './app.ts'

/**
 * Counts uses of a key and refuses more than `max` in each `windowMs`. Kept in
 * the database, as online each visitor may reach a different copy of the server.
 * Keys are hashed, so addresses and phone numbers are not stored readably.
 */
export function createLimit(query: Query, name: string, max: number, windowMs: number) {
  const id = (key: string) => `${name}:${createHash('sha256').update(key).digest('hex')}`
  return {
    async allow(key: string): Promise<boolean> {
      const [{ count }] = await query(
        `INSERT INTO rate_limits AS l (key, count, expires_at)
         VALUES ($1, 1, now() + $2::int * interval '1 second')
         ON CONFLICT (key) DO UPDATE SET
           count = CASE WHEN l.expires_at <= now() THEN 1 ELSE l.count + 1 END,
           expires_at = CASE WHEN l.expires_at <= now() THEN EXCLUDED.expires_at ELSE l.expires_at END
         RETURNING count`,
        [id(key), Math.ceil(windowMs / 1000)]
      )
      return Number(count) <= max
    },
    async clear(key: string) {
      await query('DELETE FROM rate_limits WHERE key = $1', [id(key)])
    },
  }
}

export const clearExpiredLimits = (query: Query) => query('DELETE FROM rate_limits WHERE expires_at <= now()')
