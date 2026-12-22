// The API as a Vercel function. `scripts/build-vercel.mjs` bundles it.
import { getRequestListener } from '@hono/node-server'
import { waitUntil } from '@vercel/functions'

import { createAlerts } from './alerts.ts'
import { createApp } from './app.ts'
import { connect } from './db.ts'
import { connectMail } from './mail.ts'

const query = connect()
const mail = connectMail()
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
const siteUrl = process.env.SITE_URL?.trim() || (host ? `https://${host}` : 'http://localhost:5173')
const alerts = mail && createAlerts(query, mail.send, `${siteUrl}/dispatch`)
if (!mail) console.warn('Email alerts are off: SMTP_USER and SMTP_PASS are not set')

const app = createApp(query, {
  // Keeps the function running until the email has gone, after the customer has their answer.
  siteUrl,
  emailCustomer: mail?.sendTo,
  sendAlerts: alerts ? () => waitUntil(alerts.notify()) : undefined,
  // Vercel sets this itself and replaces anything a visitor sends.
  clientIp: (c) => c.req.header('x-real-ip') ?? 'unknown',
})

export default getRequestListener(app.fetch)
