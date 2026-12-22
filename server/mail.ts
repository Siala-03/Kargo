import nodemailer from 'nodemailer'

import type { Email, SendEmail } from './alerts.ts'

type Mail = {
  /** To dispatch. */
  send: SendEmail
  to: string
  /** To anyone else, such as a customer. */
  sendTo: (address: string, email: Email) => Promise<unknown>
}

/** Sends mail with the SMTP settings in .env, or null when they are not filled in. */
export function connectMail(): Mail | null {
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
  const from = (name: string) => ({ name, address: process.env.SMTP_FROM?.trim() || user })
  return {
    to,
    send: (email) => transport.sendMail({ from: from('Kagoline requests'), to, ...email }),
    sendTo: (address, email) => transport.sendMail({ from: from('Kagoline'), to: address, ...email }),
  }
}
