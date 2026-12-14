import React, { useEffect } from 'react'

import { ADDRESS, PHONE } from '../shared/reefer/data'
import { Logo } from '../shared/reefer/Logo'

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: 'What we collect',
    body: [
      'What you type into our forms: your name, phone number, company, cargo, route and, for partners, your fleet and licence details.',
      'Which advert, link or QR code brought you here, so we know what works.',
      'What you send us if you choose to chat on WhatsApp, which has its own privacy policy.',
      'A coded form of your internet address and phone number, kept for up to a day, to stop spam.',
    ],
  },
  {
    title: 'Why we use it',
    body: [
      'To call you, give you a price, arrange transport and customs clearing, and offer jobs to partners. We do not sell your details.',
    ],
  },
  {
    title: 'Who sees it',
    body: [
      'Our dispatch staff, and the truck owners and clearing agents who need it to do your job.',
      'The companies that run our website, database and email. They store data outside Rwanda, including in the United States.',
      'Authorities, where the law requires it, such as for customs.',
    ],
  },
  {
    title: 'Cookies',
    body: [
      'We use one cookie so that you can see your own requests on your phone or computer, and one to keep staff signed in. We do not use advertising cookies. If that changes, we will update this page.',
      'Fonts on this site are loaded from Google, which sees your internet address when they load.',
    ],
  },
  {
    title: 'Your choices',
    body: [
      'You can ask to see, correct or delete your details at any time. We keep them while we need them for your request, our records or the law.',
    ],
  },
]

export default function Privacy() {
  useEffect(() => {
    document.title = 'Privacy | Kagoline'
  }, [])
  return (
    <div className="min-h-screen bg-page text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4 sm:px-8">
          <a href="/" aria-label="Kagoline home">
            <Logo />
          </a>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-14">
        <h1 className="text-3xl font-semibold tracking-tight">Privacy</h1>
        <p className="mt-2 text-sm text-muted">Last updated 14 December 2026</p>
        {SECTIONS.map((s) => (
          <section key={s.title} className="mt-8">
            <h2 className="text-lg font-semibold">{s.title}</h2>
            {s.body.map((p) => (
              <p key={p} className="mt-2 text-ink-2">
                {p}
              </p>
            ))}
          </section>
        ))}
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Contact</h2>
          <p className="mt-2 text-ink-2">
            Kagoline, {ADDRESS}. Call{' '}
            <a href={`tel:${PHONE.replaceAll(' ', '')}`} className="font-medium text-brand-text hover:text-brand-ink">
              {PHONE}
            </a>
            .
          </p>
        </section>
      </main>
    </div>
  )
}
