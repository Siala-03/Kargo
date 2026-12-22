// The API for development, next to Vite. Online, `vercel.ts` runs instead.
import { serve } from '@hono/node-server'

import { createAlerts } from './alerts.ts'
import { createApp } from './app.ts'
import { connect } from './db.ts'
import { connectMail } from './mail.ts'

const RETRY_MS = 5 * 60_000

const query = connect()
const mail = connectMail()
const siteUrl = process.env.SITE_URL?.trim() || 'http://localhost:5173'
const alerts = mail && createAlerts(query, mail.send, `${siteUrl}/dispatch`)
const port = Number(process.env.API_PORT ?? 3001)

const app = createApp(query, { siteUrl, emailCustomer: mail?.sendTo, sendAlerts: alerts?.notify })

serve({ fetch: app.fetch, port, hostname: '127.0.0.1' }, () => {
  console.log(`API ready on http://127.0.0.1:${port}`)
  console.log(mail ? `New request alerts go to ${mail.to}` : 'Email alerts are off: SMTP_USER and SMTP_PASS are not set in .env')
  if (!alerts) return
  // Catches requests whose email failed, or that came in while this was stopped.
  alerts.notify()
  setInterval(alerts.notify, RETRY_MS)
})
