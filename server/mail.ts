import nodemailer from 'nodemailer'

import type { SendEmail } from './alerts.ts'

/** Sends mail with the SMTP settings in .env, or null when they are not filled in. */
export function connectMail(): { send: SendEmail; to: string } | null {
  const user = process.env.SMTP_USER?.trim()
  const pass = process.env.SMTP_PASS?.trim()
  if (!user || !pass) return null

  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com'
  const port = Number(process.env.SMTP_PORT?.trim() || 465)
  const to = process.env.ALERT_TO?.trim() || user
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    // Never send the password unencrypted, except to a mail catcher on this computer.
    requireTLS: host !== 'localhost',
    // Google shows app passwords with spaces that are not part of them.
    auth: { user, pass: host === 'smtp.gmail.com' ? pass.replace(/\s/g, '') : pass },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  })
  return {
    to,
    send: (email) => transport.sendMail({ from: { name: 'FrostLine requests', address: process.env.SMTP_FROM?.trim() || user }, to, ...email }),
  }
}
