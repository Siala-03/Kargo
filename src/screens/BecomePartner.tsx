import React, { useState } from 'react'
import { Truck, FileCheck2, Minus, Plus, Loader2, ArrowRight, CheckCircle2 } from 'lucide-react'

import type { PartnerInput } from '../api'
import { PrivacyNote } from '../shared/reefer/LeadPage'
import { PublicHeader } from '../shared/reefer/PublicHeader'
import { DocList, Field, FormError, Section, SpamTrap, inputClass } from '../shared/reefer/Field'
import { TRUCKS, COUNTRIES, BORDERS, PARTNER_FEATURES } from '../shared/reefer/data'

type Props = Partial<typeof args> & {
  error?: string
  reference?: string
  onSubmit?: (input: PartnerInput) => void
  onHome?: () => void
  onRequests?: () => void
}

export default function BecomePartner(props: Props) {
  const { state, partnerType: initialType, error, reference, onSubmit, onHome, onRequests } = { ...args, ...props }
  const [type, setType] = useState(initialType)
  const [fleet, setFleet] = useState<Record<number, number>>({})
  const [areas, setAreas] = useState<string[]>(['Rwanda'])
  const [posts, setPosts] = useState<string[]>([])
  const trucking = type === 'trucking'
  const totalFleet = Object.values(fleet).reduce((a, b) => a + b, 0)

  const toggle = (list: string[], set: (v: string[]) => void, v: string) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  const submit = (form: HTMLFormElement) => {
    const data = new FormData(form)
    const value = (name: string) => String(data.get(name) ?? '')
    const shared = {
      company: value('company'),
      tin: value('tin'),
      address: value('address'),
      contactName: value('contactName'),
      contactPhone: value('contactPhone'),
      areas,
    }
    onSubmit?.(
      trucking
        ? { ...shared, type: 'trucking', years: Number(value('years')), fleet, features: data.getAll('features').map(String) }
        : { ...shared, type: 'clearing', licenceNo: value('licenceNo'), borders: posts }
    )
  }

  return (
    <div className="flex h-screen flex-col bg-page text-ink">
      <PublicHeader current="partner" onHome={onHome} onRequests={onRequests} />
      <main className="flex-1 overflow-y-auto">
        {state === 'submitted' ? (
          <div className="mx-auto max-w-lg px-4 py-16 sm:py-24">
            <CheckCircle2 className="size-9 text-ok" />
            <h1 className="mt-4 text-2xl font-semibold tracking-tight">Application received</h1>
            <p className="mt-2 text-ink-2">
              Our team will call you to go through your documents and the next steps. Keep your application number for that call.
            </p>
            <dl className="mt-8 divide-y divide-line rounded-lg border border-line bg-surface text-sm">
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-muted">Application</dt>
                <dd className="font-mono font-medium">{reference}</dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-muted">Applied as</dt>
                <dd className="font-medium">{trucking ? 'Trucking & logistics' : 'Clearing & forwarding'}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <form
            className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-12"
            onSubmit={(e) => {
              e.preventDefault()
              submit(e.currentTarget)
            }}
          >
            <header className="mb-8">
              <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">List your company</h1>
              <p className="mt-1.5 max-w-xl text-sm text-muted">
                Get cold chain jobs from shippers across Rwanda and East Africa. Free to list. We take a commission only on
                completed jobs.
              </p>
            </header>

            <div className="mb-8 grid gap-3 sm:grid-cols-2">
              {TYPES.map((t) => {
                const on = t.id === type
                return (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => setType(t.id)}
                    aria-pressed={on}
                    className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-colors duration-150 ease-out ${
                      on ? 'border-brand bg-brand-soft/60' : 'border-line bg-surface hover:border-line-strong'
                    }`}
                  >
                    <span
                      className={`grid size-9 shrink-0 place-items-center rounded-md ${
                        on ? 'bg-brand text-ink' : 'bg-sunken text-ink-2'
                      }`}
                    >
                      <t.icon className="size-4.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium text-ink">{t.label}</span>
                      <span className="mt-0.5 block text-sm text-muted">{t.description}</span>
                    </span>
                  </button>
                )
              })}
            </div>

            <Section title="Company">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Registered company name" className="sm:col-span-2">
                  <input name="company" required maxLength={200} autoComplete="organization" className={inputClass} />
                </Field>
                <Field label="TIN">
                  <input
                    name="tin"
                    required
                    maxLength={30}
                    inputMode="numeric"
                    placeholder="9 digits"
                    className={`${inputClass} font-mono`}
                  />
                </Field>
                {trucking ? (
                  <Field key="years" label="Years operating reefers">
                    <input name="years" type="number" required min={0} max={100} className={`${inputClass} font-mono`} />
                  </Field>
                ) : (
                  <Field key="licence" label="Customs agent licence no.">
                    <input name="licenceNo" required maxLength={60} className={`${inputClass} font-mono`} />
                  </Field>
                )}
                <Field label="Office address" className="sm:col-span-2">
                  <input name="address" required maxLength={300} autoComplete="street-address" className={inputClass} />
                </Field>
                <Field label="Contact person">
                  <input name="contactName" required maxLength={120} autoComplete="name" placeholder="Full name" className={inputClass} />
                </Field>
                <Field label="Phone">
                  <input
                    name="contactPhone"
                    type="tel"
                    required
                    maxLength={30}
                    autoComplete="tel"
                    placeholder="07XX XXX XXX"
                    className={`${inputClass} font-mono`}
                  />
                </Field>
              </div>
            </Section>

            {trucking ? (
              <Section
                title="Reefer fleet"
                description="Only temperature-controlled trucks."
                aside={
                  <span className="font-mono text-sm text-muted">
                    {totalFleet} {totalFleet === 1 ? 'truck' : 'trucks'}
                  </span>
                }
              >
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {TRUCKS.map((t) => {
                    const n = fleet[t.tons] ?? 0
                    return (
                      <div
                        key={t.tons}
                        className={`flex items-center justify-between rounded-md border px-3 py-2.5 ${
                          n ? 'border-brand/40 bg-brand-soft/50' : 'border-line bg-surface'
                        }`}
                      >
                        <span className="text-sm font-medium">{t.tons} ton</span>
                        <span className="flex items-center gap-2">
                          <Step label={`Fewer ${t.tons}t`} onClick={() => setFleet((f) => ({ ...f, [t.tons]: Math.max(0, n - 1) }))}>
                            <Minus className="size-3" />
                          </Step>
                          <span className="min-w-4 text-center font-mono text-sm">{n}</span>
                          <Step label={`More ${t.tons}t`} onClick={() => setFleet((f) => ({ ...f, [t.tons]: Math.min(500, n + 1) }))}>
                            <Plus className="size-3" />
                          </Step>
                        </span>
                      </div>
                    )
                  })}
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {PARTNER_FEATURES.map((f) => (
                    <label key={f} className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-2">
                      <input type="checkbox" name="features" value={f} className="size-4 accent-brand" />
                      {f}
                    </label>
                  ))}
                </div>
              </Section>
            ) : (
              <Section title="Border posts and ports you cover">
                <div className="flex flex-wrap gap-2">
                  {BORDERS.map((b) => (
                    <Chip key={b} on={posts.includes(b)} onClick={() => toggle(posts, setPosts, b)}>
                      {b}
                    </Chip>
                  ))}
                </div>
              </Section>
            )}

            <Section title={trucking ? 'Where you operate' : 'Countries you clear for'}>
              <div className="flex flex-wrap gap-2">
                {COUNTRIES.map((c) => (
                  <Chip key={c.code} on={areas.includes(c.name)} onClick={() => toggle(areas, setAreas, c.name)}>
                    {c.name}
                    {c.name === 'DRC' ? ' (Goma, Bukavu)' : ''}
                  </Chip>
                ))}
              </div>
            </Section>

            <Section title="Documents to have ready" description="Nothing to send now. We will ask for these when we call.">
              <DocList docs={trucking ? TRUCK_DOCS : AGENT_DOCS} />
            </Section>

            <div className="border-t border-line pt-6">
              <SpamTrap />
              <FormError message={error} />
              <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted">We will call you before your company is listed.</p>
                <button
                  type="submit"
                  disabled={state === 'submitting'}
                  className="flex h-11 items-center justify-center gap-2 rounded-md bg-brand px-5 text-sm font-semibold whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:bg-brand-hover disabled:opacity-60"
                >
                  {state === 'submitting' ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Submitting…
                    </>
                  ) : (
                    <>
                      Submit application <ArrowRight className="size-4" />
                    </>
                  )}
                </button>
              </div>
              <PrivacyNote />
            </div>
          </form>
        )}
      </main>
    </div>
  )
}

export const args = {
  state: 'default',
  partnerType: 'trucking',
}

export const argTypes = {
  state: { control: 'radio', options: ['default', 'submitting', 'submitted'] },
  partnerType: { control: 'radio', options: ['trucking', 'clearing'] },
}

const TYPES = [
  { id: 'trucking', label: 'Trucking & logistics', description: 'You own or operate reefer trucks', icon: Truck },
  { id: 'clearing', label: 'Clearing & forwarding', description: 'You are a licensed customs agency', icon: FileCheck2 },
]

const TRUCK_DOCS = [
  { label: 'RDB certificate of incorporation' },
  { label: 'RURA goods transport licence' },
  { label: 'Fleet & goods-in-transit insurance' },
  { label: 'Truck logbooks (yellow cards)' },
]

const AGENT_DOCS = [
  { label: 'RDB certificate of incorporation' },
  { label: 'RRA customs agent licence' },
  { label: 'Customs bond / guarantee' },
  { label: 'EAC customs agent practising certificate' },
]

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-md border px-3 py-2 text-sm transition-colors duration-150 ease-out ${
        on ? 'border-brand bg-brand-soft font-medium text-brand-ink' : 'border-line bg-surface text-ink-2 hover:border-line-strong'
      }`}
    >
      {children}
    </button>
  )
}

function Step({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid size-7 place-items-center rounded-md border border-line bg-surface text-ink-2 hover:border-line-strong"
    >
      {children}
    </button>
  )
}
