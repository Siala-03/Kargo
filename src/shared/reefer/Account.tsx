import React, { createContext, useContext, useEffect, useState } from 'react'
import { Loader2, LogOut, UserRound, X } from 'lucide-react'

import { type Customer, customerForgot, customerLogin, customerLogout, customerSignup } from '../../api'
import { Field, FormError, SpamTrap, inputClass } from './Field'

export const MIN_PASSWORD = 8

type Account = {
  /** Undefined while loading, null when signed out. */
  customer: Customer | null | undefined
  open: (mode?: Mode) => void
}

type Mode = 'signin' | 'signup' | 'forgot'

/** Given by the customer app. Absent elsewhere, such as when a screen is shown on its own. */
export const AccountContext = createContext<Account | null>(null)
export const useAccount = () => useContext(AccountContext)

/** Opens sign-in, or shows who is signed in. */
export function AccountButton({ light = false }: { light?: boolean }) {
  const account = useAccount()
  if (!account || account.customer === undefined) return null
  const { customer } = account
  return (
    <button
      onClick={() => account.open()}
      className={`flex h-9 max-w-40 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150 ease-out ${
        light ? 'text-white/80 hover:bg-white/5 hover:text-white' : 'border border-line text-ink hover:border-line-strong'
      }`}
    >
      <UserRound className="size-4 shrink-0" />
      <span className="truncate">{customer ? customer.name.split(' ')[0] : 'Sign in'}</span>
    </button>
  )
}

type DialogProps = {
  customer: Customer | null | undefined
  mode: Mode
  onClose: () => void
  onChange: (customer: Customer | null) => void
}

export function AccountDialog({ customer, mode: initialMode, onClose, onChange }: DialogProps) {
  const [mode, setMode] = useState(initialMode)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const run = async (action: () => Promise<Customer | null>) => {
    setBusy(true)
    setError('')
    try {
      onChange(await action())
      onClose()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  const submit = (form: HTMLFormElement) => {
    const data = new FormData(form)
    const value = (name: string) => String(data.get(name) ?? '')
    if (mode === 'forgot') {
      setBusy(true)
      setError('')
      customerForgot(value('login')).then(
        ({ message }) => setNotice(message),
        (e: Error) => setError(e.message)
      ).finally(() => setBusy(false))
      return
    }
    run(async () => {
      if (mode === 'signin') return customerLogin(value('login'), value('password'))
      if (value('password') !== value('again')) throw new Error('The passwords do not match.')
      return customerSignup({ name: value('name'), phone: value('phone'), email: value('email'), password: value('password') })
    })
  }

  const switchTo = (next: Mode) => {
    setMode(next)
    setError('')
    setNotice('')
  }

  const signup = mode === 'signup'
  const button =
    'flex h-11 w-full items-center justify-center gap-2 rounded-md bg-brand text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-brand-hover disabled:opacity-60'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-title"
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/40 px-4 py-8"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="relative w-full max-w-sm rounded-xl border border-line bg-surface p-6 text-ink shadow-lg sm:p-8">
        <button onClick={onClose} aria-label="Close" className="absolute top-4 right-4 text-muted hover:text-ink">
          <X className="size-5" />
        </button>

        {customer ? (
          <>
            <h2 id="account-title" className="text-xl font-semibold tracking-tight">
              Your account
            </h2>
            <dl className="mt-5 grid gap-3 text-sm">
              {(
                [
                  ['Name', customer.name],
                  ['Phone', customer.phone],
                  ['Email', customer.email],
                ] as const
              )
                .filter(([, v]) => v)
                .map(([label, v]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="mt-0.5 break-words">{v}</dd>
                  </div>
                ))}
            </dl>
            <div className="mt-6">
              <FormError message={error} />
            </div>
            <button
              onClick={() => run(async () => (await customerLogout(), null))}
              disabled={busy}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-md border border-line text-sm font-medium hover:border-line-strong disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />} Sign out
            </button>
          </>
        ) : mode === 'forgot' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submit(e.currentTarget)
            }}
          >
            <h2 id="account-title" className="text-xl font-semibold tracking-tight">
              Forgot your password?
            </h2>
            {notice ? (
              <p role="status" className="mt-4 rounded-md bg-ok-soft px-3 py-2.5 text-sm text-ink">
                {notice}
              </p>
            ) : (
              <>
                <p className="mt-1 text-sm text-muted">We will send a link to choose a new one to the email on your account.</p>
                <div className="mt-6 grid gap-4">
                  <Field label="Phone number or email">
                    <input name="login" required autoComplete="username" className={inputClass} />
                  </Field>
                </div>
                <div className="mt-6">
                  <FormError message={error} />
                </div>
                <button type="submit" disabled={busy} className={button}>
                  {busy && <Loader2 className="size-4 animate-spin" />} Send link
                </button>
              </>
            )}
            <p className="mt-5 text-center text-sm text-muted">
              <button type="button" onClick={() => switchTo('signin')} className="font-medium text-brand-text hover:text-brand-ink">
                Back to sign in
              </button>
            </p>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submit(e.currentTarget)
            }}
          >
            <h2 id="account-title" className="text-xl font-semibold tracking-tight">
              {signup ? 'Create an account' : 'Sign in'}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {signup
                ? 'See your requests on any phone or computer. Requests you sent from this one come with you.'
                : 'See your requests on any phone or computer.'}
            </p>
            <div key={mode} className="mt-6 grid gap-4">
              {signup ? (
                <>
                  <Field label="Your name">
                    <input name="name" required maxLength={120} autoComplete="name" className={inputClass} />
                  </Field>
                  <Field label="Phone number">
                    <input name="phone" type="tel" required placeholder="0788 123 456" autoComplete="tel" className={inputClass} />
                  </Field>
                  <Field label="Email" optional hint="Lets you sign in with your email too.">
                    <input name="email" type="email" autoComplete="email" className={inputClass} />
                  </Field>
                </>
              ) : (
                <Field label="Phone number or email">
                  <input name="login" required autoComplete="username" className={inputClass} />
                </Field>
              )}
              <Field label="Password" hint={signup ? `At least ${MIN_PASSWORD} characters.` : undefined}>
                <input
                  name="password"
                  type="password"
                  required
                  minLength={signup ? MIN_PASSWORD : undefined}
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  className={inputClass}
                />
              </Field>
              {signup && (
                <Field label="Repeat password">
                  <input name="again" type="password" required autoComplete="new-password" className={inputClass} />
                </Field>
              )}
            </div>
            {!signup && (
              <button
                type="button"
                onClick={() => switchTo('forgot')}
                className="mt-2 text-sm font-medium text-brand-text hover:text-brand-ink"
              >
                Forgot password?
              </button>
            )}
            {signup && <SpamTrap />}
            <div className="mt-6">
              <FormError message={error} />
            </div>
            <button type="submit" disabled={busy} className={button}>
              {busy && <Loader2 className="size-4 animate-spin" />} {signup ? 'Create account' : 'Sign in'}
            </button>
            <p className="mt-5 text-center text-sm text-muted">
              {signup ? 'Already have an account? ' : 'New here? '}
              <button
                type="button"
                onClick={() => switchTo(signup ? 'signin' : 'signup')}
                className="font-medium text-brand-text hover:text-brand-ink"
              >
                {signup ? 'Sign in' : 'Create an account'}
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  )
}
