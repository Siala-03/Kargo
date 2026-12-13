import React from 'react'
import { Snowflake, Loader2, ArrowRight, AlertCircle } from 'lucide-react'

import { Field, inputClass } from '../shared/reefer/Field'
import { BRAND } from '../shared/reefer/data'

type Props = Partial<typeof args> & {
  onSubmit?: () => void
  onQuickRequest?: () => void
  onSignIn?: () => void
}

export default function CreateProfile(props: Props) {
  const { state, companyName, tin, onSubmit, onQuickRequest, onSignIn } = { ...args, ...props }
  const submitting = state === 'submitting'
  const tinError = state === 'error'

  return (
    <div className="grid h-screen bg-surface text-ink lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden overflow-hidden bg-nav lg:block">
        <img src={HERO} alt="Reefer truck on a hill road in Rwanda" className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-nav/45" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <Logo />
          <div className="rounded-lg bg-nav/80 p-6 backdrop-blur-sm">
            <p className="text-xl font-semibold leading-snug">
              Temperature-controlled trucks from Kigali to Mombasa, Dar es Salaam, Kampala, Goma and Bukavu.
            </p>
            <p className="mt-3 text-sm text-white/70">3 to 23 ton reefers · −25 °C to +15 °C · live temperature logs</p>
          </div>
        </div>
      </aside>

      <main className="overflow-y-auto">
        <div className="mx-auto flex min-h-full max-w-xl flex-col justify-center px-5 py-10 sm:px-10">
          <div className="mb-8 lg:hidden">
            <Logo dark />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Create your company profile</h1>
          <p className="mt-1.5 text-sm text-muted">Fill this once. Every truck and clearance request uses it.</p>

          <form
            className="mt-8 grid gap-5"
            onSubmit={(e) => {
              e.preventDefault()
              onSubmit?.()
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Company name" className="sm:col-span-2">
                <input className={inputClass} defaultValue={companyName} />
              </Field>
              <Field label="TIN" hint={tinError ? undefined : '9 digits, from RRA'}>
                <input
                  className={`${inputClass} font-mono ${tinError ? 'border-danger focus:border-danger focus:ring-danger/15' : ''}`}
                  defaultValue={tin}
                  inputMode="numeric"
                />
                {tinError && (
                  <span role="alert" className="flex items-center gap-1 text-xs text-danger">
                    <AlertCircle className="size-3.5" /> TIN must be 9 digits
                  </span>
                )}
              </Field>
              <Field label="Business type">
                <select className={inputClass} defaultValue="Food processing">
                  <option>Food processing</option>
                  <option>Farm / cooperative</option>
                  <option>Pharmaceuticals</option>
                  <option>Retail / supermarket</option>
                  <option>Exporter</option>
                  <option>Hotel / restaurant</option>
                  <option>Other</option>
                </select>
              </Field>
              <Field label="Address" className="sm:col-span-2">
                <input className={inputClass} defaultValue="KG 9 Ave, Gasabo, Kigali" />
              </Field>
            </div>

            <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
              <Field label="Contact person">
                <input className={inputClass} defaultValue="Eric Mugisha" />
              </Field>
              <Field label="Phone">
                <div className="flex">
                  <span className="flex h-10 items-center rounded-l-md border border-r-0 border-line bg-sunken px-3 font-mono text-sm text-muted">
                    +250
                  </span>
                  <input className={`${inputClass} rounded-l-none font-mono`} defaultValue="788 214 905" />
                </div>
              </Field>
              <Field label="Work email">
                <input type="email" className={inputClass} defaultValue="eric@inyangefresh.rw" />
              </Field>
              <Field label="Password">
                <input type="password" className={inputClass} defaultValue="coldchain2025" />
              </Field>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex h-11 items-center justify-center gap-2 rounded-md bg-frost text-sm font-semibold text-white transition-colors duration-150 ease-out hover:bg-frost-hover disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Creating profile…
                </>
              ) : (
                <>
                  Create profile and request a truck <ArrowRight className="size-4" />
                </>
              )}
            </button>
            <p className="text-center text-sm text-muted">
              Already have a profile?{' '}
              <button type="button" onClick={onSignIn} className="font-medium text-frost hover:text-frost-hover">
                Sign in
              </button>
            </p>
            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
            </div>
            <button
              type="button"
              onClick={onQuickRequest}
              className="h-11 rounded-md border border-line text-sm font-medium text-ink transition-colors duration-150 ease-out hover:border-line-strong"
            >
              Request a truck without an account
            </button>
          </form>
        </div>
      </main>
    </div>
  )
}

export const args = {
  state: 'default',
  companyName: 'Inyange Fresh Ltd',
  tin: '102948337',
}

export const argTypes = {
  state: { control: 'radio', options: ['default', 'error', 'submitting'] },
  companyName: { control: 'text' },
  tin: { control: 'text' },
}

const HERO = 'https://cdn.magicpatterns.com/patterns/generated-images/1af37350-98d9-4a4f-b394-e6be85243274.jpg'

function Logo({ dark }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-md bg-frost text-white">
        <Snowflake className="size-4.5" strokeWidth={2.2} />
      </span>
      <span className={`text-[15px] font-semibold tracking-tight ${dark ? 'text-ink' : 'text-white'}`}>{BRAND}</span>
    </div>
  )
}
