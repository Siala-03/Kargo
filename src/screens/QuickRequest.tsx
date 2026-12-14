import React, { useState } from 'react'
import { ArrowRight, Loader2, CheckCircle2, MapPin, Minus, Plus, Phone } from 'lucide-react'

import { PrivacyNote } from '../shared/reefer/LeadPage'
import { PublicHeader } from '../shared/reefer/PublicHeader'
import { type QuickInput, dayFromNow } from '../api'
import { Field, FormError, SpamTrap, inputClass } from '../shared/reefer/Field'
import { ADDRESS, COUNTRIES, COMMODITIES, PHONE, REGIONAL_PLACES, TRUCKS } from '../shared/reefer/data'

type Props = Partial<typeof args> & {
  error?: string
  reference?: string
  onSubmit?: (input: QuickInput) => void
  onFullForm?: () => void
  onRequests?: () => void
  onPartner?: () => void
  onHome?: () => void
}

export default function QuickRequest(props: Props) {
  const { state, routeType: initialRoute, error, reference, onSubmit, onFullForm, onRequests, onPartner, onHome } = { ...args, ...props }
  const [routeType, setRouteType] = useState(initialRoute)
  const [size, setSize] = useState<number | 'unsure'>(10)
  const [count, setCount] = useState(1)
  const [phone, setPhone] = useState('')
  const local = routeType === 'local'
  const places = local ? RW : REGIONAL_PLACES
  const fullPhone = phone.trim().startsWith('+') ? phone.trim() : `+250 ${phone.trim().replace(/^0/, '')}`

  const submit = (form: HTMLFormElement) => {
    const data = new FormData(form)
    const value = (name: string) => String(data.get(name) ?? '')
    onSubmit?.({
      type: 'quick',
      routeType,
      from: value('from'),
      to: value('to'),
      commodity: value('commodity'),
      pickupDate: value('pickupDate'),
      size,
      count,
      contactName: value('contactName'),
      contactPhone: fullPhone,
      company: value('company'),
    })
  }

  return (
    <div className="flex h-screen flex-col bg-page text-ink">
      <PublicHeader onHome={onHome} onRequests={onRequests} onPartner={onPartner} />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-8 sm:px-8 sm:py-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div className="lg:pt-4">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Need a reefer truck? Ask in one minute.</h1>
            <p className="mt-4 max-w-md text-base text-ink-2">
              No account needed. Tell us where and what, and our dispatch team calls you back with a price.
            </p>
            <ol className="mt-10 grid gap-6 border-l border-line pl-6">
              {HOW.map((h, i) => (
                <li key={h.title} className="relative">
                  <span className="absolute top-0 -left-[37px] grid size-6 place-items-center rounded-full bg-ink font-mono text-[11px] text-white">
                    {i + 1}
                  </span>
                  <p className="font-medium text-ink">{h.title}</p>
                  <p className="mt-0.5 text-sm text-muted">{h.body}</p>
                </li>
              ))}
            </ol>
            <a href={`tel:${PHONE.replaceAll(' ', '')}`} className="mt-10 inline-flex items-center gap-2 text-sm text-ink-2">
              <Phone className="size-4 text-brand-text" /> Prefer to call?
              <span className="font-mono font-medium text-ink">{PHONE}</span>
            </a>
            <p className="mt-3 flex items-center gap-2 text-sm text-ink-2">
              <MapPin className="size-4 text-brand-text" /> {ADDRESS}
            </p>
          </div>

          {state === 'sent' ? (
            <div className="self-start rounded-xl border border-line bg-surface p-6 sm:p-8">
              <CheckCircle2 className="size-8 text-ok" />
              <h2 className="mt-4 text-xl font-semibold">Request received</h2>
              <p className="mt-2 text-sm text-ink-2">
                Reference <span className="font-mono font-medium text-ink">{reference}</span>. Dispatch will call{' '}
                <span className="font-mono">{fullPhone}</span> with trucks and a price.
              </p>
              <div className="mt-6 rounded-lg bg-sunken p-4">
                <p className="text-sm font-medium text-ink">Follow this request</p>
                <p className="mt-1 text-sm text-muted">
                  See its status and rate the trip afterwards. Use this same phone or computer, as no account is needed.
                </p>
                <button
                  onClick={onRequests}
                  className="mt-4 flex h-10 items-center gap-2 rounded-md bg-brand px-4 text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-brand-hover"
                >
                  My requests <ArrowRight className="size-4" />
                </button>
              </div>
            </div>
          ) : (
            <form
              className="self-start rounded-xl border border-line bg-surface p-5 sm:p-8"
              onSubmit={(e) => {
                e.preventDefault()
                submit(e.currentTarget)
              }}
            >
              <div className="grid grid-cols-2 gap-1 rounded-md bg-sunken p-1">
                {[
                  { id: 'local', label: 'Within Rwanda' },
                  { id: 'regional', label: 'East Africa' },
                ].map((r) => (
                  <button
                    type="button"
                    key={r.id}
                    onClick={() => setRouteType(r.id)}
                    className={`h-9 rounded text-sm whitespace-nowrap transition-colors duration-150 ease-out ${
                      routeType === r.id ? 'bg-surface font-medium text-ink shadow-sm' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <Field label="From">
                  <select name="from" key={`from-${routeType}`} className={inputClass} defaultValue={places[0]}>
                    {places.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </Field>
                <Field label="To">
                  <select name="to" key={`to-${routeType}`} className={inputClass} defaultValue={local ? 'Rubavu' : 'Uganda · Kampala'}>
                    {places.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </Field>
                <Field label="What are you moving?">
                  <select name="commodity" className={inputClass} defaultValue="produce">
                    {COMMODITIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Pickup date">
                  <input name="pickupDate" type="date" required min={dayFromNow(0)} className={inputClass} defaultValue={dayFromNow(1)} />
                </Field>
              </div>

              <div className="mt-6">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-medium text-ink-2">Truck size</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted">Trucks</span>
                    <button
                      type="button"
                      onClick={() => setCount((c) => Math.max(1, c - 1))}
                      className="grid size-7 place-items-center rounded-md border border-line text-ink-2 hover:border-line-strong"
                      aria-label="Fewer trucks"
                    >
                      <Minus className="size-3" />
                    </button>
                    <span className="w-5 text-center font-mono text-sm">{count}</span>
                    <button
                      type="button"
                      onClick={() => setCount((c) => Math.min(20, c + 1))}
                      className="grid size-7 place-items-center rounded-md border border-line text-ink-2 hover:border-line-strong"
                      aria-label="More trucks"
                    >
                      <Plus className="size-3" />
                    </button>
                  </div>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {TRUCKS.map((t) => (
                    <SizeChip key={t.tons} on={size === t.tons} onClick={() => setSize(t.tons)}>
                      {t.tons}t
                    </SizeChip>
                  ))}
                  <SizeChip on={size === 'unsure'} onClick={() => setSize('unsure')}>
                    Not sure
                  </SizeChip>
                </div>
              </div>

              <div className="mt-6 grid gap-4 border-t border-line pt-6 sm:grid-cols-2">
                <Field label="Your name">
                  <input name="contactName" required maxLength={120} autoComplete="name" className={inputClass} />
                </Field>
                <Field label="Phone">
                  <div className="flex">
                    <span className="flex h-10 items-center rounded-l-md border border-r-0 border-line bg-sunken px-3 font-mono text-sm text-muted">
                      +250
                    </span>
                    <input
                      type="tel"
                      required
                      autoComplete="tel-national"
                      className={`${inputClass} rounded-l-none font-mono`}
                      placeholder="7XX XXX XXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </Field>
                <Field label="Company" optional className="sm:col-span-2">
                  <input name="company" maxLength={200} className={inputClass} placeholder="Leave empty if you're booking for yourself" />
                </Field>
              </div>

              <div className="mt-6">
                <SpamTrap />
                <FormError message={error} />
              </div>
              <button
                type="submit"
                disabled={state === 'submitting'}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-brand text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-brand-hover disabled:opacity-60"
              >
                {state === 'submitting' ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Sending…
                  </>
                ) : (
                  <>
                    Get a call back with a price <ArrowRight className="size-4" />
                  </>
                )}
              </button>
              <p className="mt-4 text-center text-sm text-muted">
                Several trucks or drop-offs?{' '}
                <button type="button" onClick={onFullForm} className="font-medium text-brand-text hover:text-brand-ink">
                  Use the full form
                </button>
              </p>
              <PrivacyNote />
            </form>
          )}
        </div>
      </main>
    </div>
  )
}

export const args = {
  state: 'default',
  routeType: 'local',
}

export const argTypes = {
  state: { control: 'radio', options: ['default', 'submitting', 'sent'] },
  routeType: { control: 'radio', options: ['local', 'regional'] },
}

const RW = COUNTRIES[0].cities

const HOW = [
  { title: 'Send the basics', body: 'Route, cargo, truck size and a phone number.' },
  { title: 'We call you back', body: 'Dispatch confirms availability and gives you a price.' },
  { title: 'Truck arrives pre-cooled', body: 'Set to the right temperature before loading.' },
]

function SizeChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-10 rounded-md border text-sm whitespace-nowrap transition-colors duration-150 ease-out ${
        on ? 'border-brand bg-brand-soft font-medium text-brand-ink' : 'border-line bg-surface text-ink-2 hover:border-line-strong'
      }`}
    >
      {children}
    </button>
  )
}
