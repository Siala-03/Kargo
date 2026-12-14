import React, { useEffect, useState } from 'react'
import { ArrowRight, CheckCircle2, Download, Loader2, MapPin, MessageCircle, Phone } from 'lucide-react'

import { useInstall } from '../../pwa'
import { visitSource } from '../../source'
import { ADDRESS, PHONE } from './data'
import { FormError, SpamTrap } from './Field'
import { Logo } from './Logo'

type Props = {
  title: string
  intro: string
  points: { title: string; body: string }[]
  action: string
  /** Sends the form and gives back its reference number. */
  onSend: (value: (name: string) => string) => Promise<{ ref: string }>
  /** What happens next, shown once it is sent. */
  next: string
  after?: React.ReactNode
  /** What a WhatsApp chat starts with. */
  message: string
  children: React.ReactNode
}

/** A page an advert opens: one message, one short form. */
export function LeadPage({ title, intro, points, action, onSend, next, after, message, children }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reference, setReference] = useState('')

  useEffect(() => {
    document.title = `${title} | Kagoline`
  }, [title])

  const send = async (form: HTMLFormElement) => {
    const data = new FormData(form)
    setBusy(true)
    setError('')
    try {
      const { ref } = await onSend((name) => String(data.get(name) ?? ''))
      setReference(ref)
      window.scrollTo(0, 0)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-page text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
          <a href="/" aria-label="Kagoline home">
            <Logo />
          </a>
          <CallLink className="flex h-10 items-center gap-2 rounded-md border border-line px-3.5 text-sm font-medium hover:border-line-strong">
            <span className="sm:hidden">Call</span>
            <span className="hidden font-mono sm:inline">{PHONE}</span>
          </CallLink>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-4 py-8 sm:px-8 sm:py-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:content-start lg:gap-16">
        {reference ? (
          <div className="mx-auto w-full max-w-lg lg:col-span-2">
            <CheckCircle2 className="size-9 text-ok" />
            <h1 className="mt-4 text-2xl font-semibold tracking-tight">Thank you, we have it</h1>
            <p className="mt-2 text-ink-2">
              Your reference is <span className="font-mono font-medium text-ink">{reference}</span>. {next}
            </p>
            {after}
            <WhatsApp message={`Hello Kagoline, I just sent request ${reference}.`} />
            <InstallCard />
            <CallLink className="mt-6 inline-flex items-center gap-2 text-sm text-ink-2">
              Urgent? Call <span className="font-mono font-medium text-ink">{PHONE}</span>
            </CallLink>
          </div>
        ) : (
          <>
            <div className="lg:pt-4">
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
              <p className="mt-4 max-w-md text-base text-ink-2">{intro}</p>
              <ul className="mt-8 hidden gap-5 lg:grid">
                {points.map((p) => (
                  <li key={p.title} className="border-l-2 border-brand pl-4">
                    <p className="font-medium">{p.title}</p>
                    <p className="mt-0.5 text-sm text-muted">{p.body}</p>
                  </li>
                ))}
              </ul>
            </div>
            <form
              className="self-start rounded-xl border border-line bg-surface p-5 sm:p-8"
              onSubmit={(e) => {
                e.preventDefault()
                send(e.currentTarget)
              }}
            >
              {children}
              <div className="mt-6">
                <SpamTrap />
                <FormError message={error} />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-brand text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-brand-hover disabled:opacity-60"
              >
                {busy ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Sending…
                  </>
                ) : (
                  <>
                    {action} <ArrowRight className="size-4" />
                  </>
                )}
              </button>
              <WhatsApp message={message} />
              <PrivacyNote />
            </form>
            <ul className="grid gap-5 lg:hidden">
              {points.map((p) => (
                <li key={p.title} className="border-l-2 border-brand pl-4">
                  <p className="font-medium">{p.title}</p>
                  <p className="mt-0.5 text-sm text-muted">{p.body}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-sm text-muted sm:px-8">
          <span className="flex items-center gap-2">
            <MapPin className="size-4" /> {ADDRESS}
          </span>
          <a href="/privacy" className="hover:text-ink">
            Privacy
          </a>
        </div>
      </footer>
    </div>
  )
}

/** Opens in a new tab, so a half-filled form isn't lost. */
export function PrivacyNote() {
  return (
    <p className="mt-4 text-center text-xs text-muted">
      We use your details to arrange this and call you.{' '}
      <a href="/privacy" target="_blank" className="underline hover:text-ink">
        Privacy
      </a>
    </p>
  )
}

/** A choice of one or several, as buttons. */
export function Choices<T extends string | number>({
  label,
  options,
  chosen,
  onChoose,
}: {
  label: string
  options: { id: T; label: string }[]
  chosen: T[]
  onChoose: (id: T) => void
}) {
  return (
    <div role="group" aria-label={label}>
      <p className="text-[13px] font-medium text-ink-2">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {options.map((o) => {
          const on = chosen.includes(o.id)
          return (
            <button
              type="button"
              key={o.id}
              onClick={() => onChoose(o.id)}
              aria-pressed={on}
              className={`min-h-10 rounded-md border px-3.5 py-2 text-sm transition-colors duration-150 ease-out ${
                on ? 'border-brand bg-brand-soft font-medium text-brand-ink' : 'border-line bg-surface text-ink-2 hover:border-line-strong'
              }`}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function CallLink({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <a href={`tel:${PHONE.replaceAll(' ', '')}`} className={className}>
      <Phone className="size-4 text-brand-text" /> {children}
    </a>
  )
}

/** Says which advert they came from, as a chat doesn't pass through the form. */
function WhatsApp({ message }: { message: string }) {
  const source = visitSource()
  const text = source ? `[${source}] ${message} ` : `${message} `
  return (
    <a
      href={`https://wa.me/${PHONE.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`}
      target="_blank"
      rel="noopener"
      className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-md border border-line-strong bg-surface text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-sunken"
    >
      <MessageCircle className="size-4 text-ok" /> Chat on WhatsApp
    </a>
  )
}

function InstallCard() {
  const { way, install } = useInstall()
  if (!way) return null
  return (
    <div className="mt-8 rounded-lg border border-line bg-surface p-5">
      <p className="font-medium">Keep Kagoline on your phone</p>
      <p className="mt-1 text-sm text-muted">
        {way === 'button'
          ? 'Add it to your home screen. There is nothing to download from an app store.'
          : 'In Safari, tap the Share button, then “Add to Home Screen”.'}
      </p>
      {way === 'button' && (
        <button
          onClick={install}
          className="mt-4 flex h-10 items-center gap-2 rounded-md bg-nav px-4 text-sm font-semibold text-white hover:bg-nav-2"
        >
          <Download className="size-4" /> Add to home screen
        </button>
      )}
    </div>
  )
}
