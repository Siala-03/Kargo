import React, { useState } from 'react'
import { Truck, FileCheck2, Minus, Plus, Upload, Check, Loader2, ArrowRight, CheckCircle2 } from 'lucide-react'

import { PublicHeader } from '../shared/reefer/PublicHeader'
import { Field, Section, inputClass } from '../shared/reefer/Field'
import { TRUCKS, COUNTRIES, BORDERS } from '../shared/reefer/data'

type Props = Partial<typeof args> & {
  onSubmit?: () => void
  onHome?: () => void
  onSignIn?: () => void
}

export default function BecomePartner(props: Props) {
  const { state, partnerType: initialType, onSubmit, onHome, onSignIn } = { ...args, ...props }
  const [type, setType] = useState(initialType)
  const [fleet, setFleet] = useState<Record<number, number>>({ 5: 2, 10: 3, 23: 1 })
  const [areas, setAreas] = useState<string[]>(['Rwanda', 'Uganda'])
  const [posts, setPosts] = useState<string[]>([BORDERS[0], BORDERS[2]])
  const [files, setFiles] = useState<Record<string, string>>({ rdb: 'RDB-certificate.pdf' })
  const trucking = type === 'trucking'
  const totalFleet = Object.values(fleet).reduce((a, b) => a + b, 0)

  const toggle = (list: string[], set: (v: string[]) => void, v: string) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  return (
    <div className="flex h-screen flex-col bg-page text-ink">
      <PublicHeader current="partner" onHome={onHome} onSignIn={onSignIn} />
      <main className="flex-1 overflow-y-auto">
        {state === 'submitted' ? (
          <div className="mx-auto max-w-lg px-4 py-16 sm:py-24">
            <CheckCircle2 className="size-9 text-ok" />
            <h1 className="mt-4 text-2xl font-semibold tracking-tight">Application received</h1>
            <p className="mt-2 text-ink-2">
              Our partnerships team checks your documents{trucking ? ' and inspects one reefer unit' : ''} within 3 working
              days. You'll get an SMS and email when your listing is live.
            </p>
            <dl className="mt-8 divide-y divide-line rounded-lg border border-line bg-surface text-sm">
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-muted">Application</dt>
                <dd className="font-mono font-medium">PT-0318</dd>
              </div>
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-muted">Listed as</dt>
                <dd className="font-medium">{trucking ? 'Trucking & logistics' : 'Clearing & forwarding'}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-12">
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
                  <input className={inputClass} defaultValue={trucking ? 'Nyiramana Cold Transport Ltd' : 'Gatuna Clearing Agency Ltd'} />
                </Field>
                <Field label="TIN">
                  <input className={`${inputClass} font-mono`} defaultValue="108 552 019" />
                </Field>
                <Field label={trucking ? 'Years operating reefers' : 'Customs agent licence no.'}>
                  {trucking ? (
                    <input type="number" className={`${inputClass} font-mono`} defaultValue={6} />
                  ) : (
                    <input className={`${inputClass} font-mono`} defaultValue="RRA/CA/2023/0147" />
                  )}
                </Field>
                <Field label="Office address" className="sm:col-span-2">
                  <input className={inputClass} defaultValue="Kicukiro, Gikondo industrial zone, Kigali" />
                </Field>
                <Field label="Contact person">
                  <input className={inputClass} defaultValue="Jean Bosco Habimana" />
                </Field>
                <Field label="Phone">
                  <input className={`${inputClass} font-mono`} defaultValue="+250 783 551 207" />
                </Field>
              </div>
            </Section>

            {trucking ? (
              <Section
                title="Reefer fleet"
                description="Only temperature-controlled trucks."
                aside={<span className="font-mono text-sm text-muted">{totalFleet} trucks</span>}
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
                          <span className="w-4 text-center font-mono text-sm">{n}</span>
                          <Step label={`More ${t.tons}t`} onClick={() => setFleet((f) => ({ ...f, [t.tons]: n + 1 }))}>
                            <Plus className="size-3" />
                          </Step>
                        </span>
                      </div>
                    )
                  })}
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <Check2 label="GPS tracking on every truck" defaultChecked />
                  <Check2 label="Temperature data loggers" defaultChecked />
                  <Check2 label="Goods-in-transit insurance" defaultChecked />
                  <Check2 label="Pharma-grade (GDP) certified" />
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

            <Section title="Documents" description="We verify these before your listing goes live.">
              <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
                {(trucking ? TRUCK_DOCS : AGENT_DOCS).map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className={`grid size-5 shrink-0 place-items-center rounded-full ${
                          files[d.id] ? 'bg-ok text-white' : 'border border-line-strong'
                        }`}
                      >
                        {files[d.id] && <Check className="size-3" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-ink">{d.label}</span>
                        {files[d.id] && <span className="block truncate text-xs text-muted">{files[d.id]}</span>}
                      </span>
                    </span>
                    <label
                      className="relative flex h-8 shrink-0 cursor-pointer focus-within:border-brand-text items-center gap-1.5 rounded-md border border-line px-3 text-sm text-ink-2 transition-colors duration-150 ease-out hover:border-brand hover:text-brand-text"
                    >
                      {files[d.id] ? (
                        'Replace'
                      ) : (
                        <>
                          <Upload className="size-3.5" /> Upload
                        </>
                      )}
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="sr-only"
                        aria-label={`Upload ${d.label}`}
                        onChange={(e) => {
                          const name = e.target.files?.[0]?.name
                          if (name) setFiles((f) => ({ ...f, [d.id]: name }))
                        }}
                      />
                    </label>
                  </li>
                ))}
              </ul>
            </Section>

            <div className="flex flex-col-reverse items-stretch gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted">By applying you agree to the partner terms and service standards.</p>
              <button
                onClick={onSubmit}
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
          </div>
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
  { id: 'rdb', label: 'RDB certificate of incorporation' },
  { id: 'rura', label: 'RURA goods transport licence' },
  { id: 'insurance', label: 'Fleet & goods-in-transit insurance' },
  { id: 'logbooks', label: 'Truck logbooks (yellow cards)' },
]

const AGENT_DOCS = [
  { id: 'rdb', label: 'RDB certificate of incorporation' },
  { id: 'rra', label: 'RRA customs agent licence' },
  { id: 'bond', label: 'Customs bond / guarantee' },
  { id: 'eac', label: 'EAC customs agent practising certificate' },
]

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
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
      onClick={onClick}
      aria-label={label}
      className="grid size-7 place-items-center rounded-md border border-line bg-surface text-ink-2 hover:border-line-strong"
    >
      {children}
    </button>
  )
}

function Check2({ label, defaultChecked }: { label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-2">
      <input type="checkbox" defaultChecked={defaultChecked} className="size-4 accent-brand" />
      {label}
    </label>
  )
}
