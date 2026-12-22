# Kagoline

Exported from [this design](https://www.magicpatterns.com/os/hxR6RCo9sdhw1M71DXvbi6?file=sPaJyh5kM3aSufVRpaBtsp) on [Magic Patterns](https://magicpatterns.com).

## Getting started

1. `npm install`
2. Copy `.env.example` to `.env` and paste in your [Neon](https://neon.tech) connection string
3. `npm run db:setup` creates the database tables (safe to run again)
4. `npm run dev` starts the website and the API, then open http://localhost:5173

## Dispatch

Staff sign in at http://localhost:5173/dispatch to work through requests and partner applications.
`npm run staff:add` adds a staff member, or resets the password of an existing one.
New staff can also choose "Request access" on the sign-in page; someone already signed in approves or declines them in the Staff tab.

Customers can create an account with their phone number (and optionally an email) from "Sign in" in the header.
Requests they sent from that browser before signing up move into the account.
A customer who forgets their password chooses "Forgot password?": if their account has an email, a one-hour link is emailed to them (this needs the SMTP settings in `.env`).
Otherwise dispatch finds them in the Customers tab, makes a 24-hour reset link and sends it on WhatsApp.
Set `SITE_URL` online if the site has its own domain, so links in emails point to it.

## Adverts

Adverts and QR codes open a short form of their own. Add `src` to say where each one is, and dispatch shows it on the request:

- `/cargo?src=ksez-flyer` for cargo owners, or `/cargo?need=clearing&src=magerwa-flyer` to lead with customs clearing
- `/partners?src=magerwa-flyer` for truck owners and clearing agents

`utm_source`, `utm_campaign`, `utm_content` and `utm_term` work too.

## Email alerts

Fill in `SMTP_USER`, `SMTP_PASS` and `ALERT_TO` in `.env` (see `.env.example`), then run `npm run alerts:test`
to send a test email. Restart `npm run dev` after changing `.env`.

## Going online

The site runs on [Vercel](https://vercel.com): `npm run build:vercel` builds the website and one function for the API.

1. `npx vercel login`, then `npx vercel link` to create the project
2. In the project's Settings, under Environment Variables, add `DATABASE_URL`, `SMTP_USER`, `SMTP_PASS` and `ALERT_TO` for Production
3. `npx vercel --prod` puts the current code online. Repeat it after every change

Run `npm run db:setup` first if `server/schema.ts` has changed.

`npm test` checks the API against a temporary in-memory database, not Neon.
