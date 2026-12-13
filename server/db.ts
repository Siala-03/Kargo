import { neon } from '@neondatabase/serverless'

import type { Query } from './app.ts'

export function connect(): Query {
  const url = process.env.DATABASE_URL
  if (!url) {
    console.error('DATABASE_URL is not set. Copy .env.example to .env and paste in your Neon connection string.')
    process.exit(1)
  }
  const sql = neon(url)
  return (text, params) => sql.query(text, params) as ReturnType<Query>
}
