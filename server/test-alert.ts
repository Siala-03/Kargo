import { connectMail } from './mail.ts'

const mail = connectMail()
if (!mail) {
  console.error('Email alerts are off. Fill in SMTP_USER and SMTP_PASS in .env, save it and try again.')
  process.exit(1)
}
try {
  await mail.send({
    subject: 'FrostLine test alert',
    text: 'Email alerts are working. You will get a message like this when a new request arrives.\n',
  })
  console.log(`Test email sent to ${mail.to}. Check the spam folder if it does not arrive.`)
} catch (error) {
  const { code, message } = error as Error & { code?: string }
  console.error(`The test email was not sent: ${message}`)
  if (code === 'EAUTH') console.error('The email address or app password was refused. Gmail needs an app password, not your normal one.')
  process.exit(1)
}
