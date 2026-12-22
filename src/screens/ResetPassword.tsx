import React, { useEffect, useState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'

import { customerReset } from '../api'
import { MIN_PASSWORD } from '../shared/reefer/Account'
import { Field, FormError, inputClass } from '../shared/reefer/Field'
import { Logo } from '../shared/reefer/Logo'

/** Opened from a reset link. The token is after the #, so it never reaches the server's logs. */
export default function ResetPassword() {
  const [token] = useState(() => window.location.hash.slice(1))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(token ? '' : 'This link is not complete. Open it again from the message you were sent.')
  const [name, setName] = useState('')

  useEffect(() => {
    document.title = 'Choose a new password · Kagoline'
    // Keeps the token out of the browser's history once it has been read.
    window.history.replaceState(null, '', window.location.pathname)
  }, [])

  const submit = async (form: HTMLFormElement) => {
    const data = new FormData(form)
    const password = String(data.get('password') ?? '')
    setError('')
    if (password !== String(data.get('again') ?? '')) return setError('The passwords do not match.')
    setBusy(true)
    try {
      setName((await customerReset(token, password)).name)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-page px-4 text-ink">
      <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 sm:p-8">
        <a href="/">
          <Logo />
        </a>
        {name ? (
          <>
            <CheckCircle2 className="mt-6 size-6 text-ok" />
            <h1 className="mt-3 text-xl font-semibold tracking-tight">Password changed</h1>
            <p className="mt-2 text-sm text-ink-2">
              You are signed in, {name.split(' ')[0]}. Use the new password next time, on any phone or computer.
            </p>
            <a
              href="/"
              className="mt-6 flex h-11 w-full items-center justify-center rounded-md bg-brand text-sm font-semibold text-ink hover:bg-brand-hover"
            >
              Continue
            </a>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submit(e.currentTarget)
            }}
          >
            <h1 className="mt-6 text-xl font-semibold tracking-tight">Choose a new password</h1>
            <p className="mt-1 text-sm text-muted">This signs you out on any other phone or computer.</p>
            <div className="mt-6 grid gap-4">
              <Field label="New password" hint={`At least ${MIN_PASSWORD} characters.`}>
                <input name="password" type="password" required minLength={MIN_PASSWORD} autoComplete="new-password" className={inputClass} />
              </Field>
              <Field label="Repeat password">
                <input name="again" type="password" required autoComplete="new-password" className={inputClass} />
              </Field>
            </div>
            <div className="mt-6">
              <FormError message={error} />
            </div>
            <button
              type="submit"
              disabled={busy || !token}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-brand text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-brand-hover disabled:opacity-60"
            >
              {busy && <Loader2 className="size-4 animate-spin" />} Save new password
            </button>
          </form>
        )}
      </div>
    </main>
  )
}
