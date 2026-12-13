import React, { useState } from 'react'
import { Upload, Check, Loader2, ArrowRight, X } from 'lucide-react'

import { AppShell, NavKey } from '../shared/reefer/AppShell'
import { type ClearingInput, dayFromNow } from '../api'
import { Field, FormError, Section, SpamTrap, inputClass } from '../shared/reefer/Field'
import { BORDERS, COMMODITIES } from '../shared/reefer/data'

type Props = Partial<typeof args> & {
  onNavigate?: (key: NavKey) => void
  onSubmit?: (input: ClearingInput) => void
  error?: string
  requestCount?: number
}

export default function ClearingForwarding(props: Props) {
  const { state, service: initialService, onNavigate, onSubmit, error, requestCount } = { ...args, ...props }
  const [service, setService] = useState(initialService)
  const [uploaded, setUploaded] = useState<Record<string, string>>({})
  const [addTruck, setAddTruck] = useState(false)
  const submitting = state === 'submitting'

  const [form, setForm] = useState({
    border: BORDERS[0],
    arrivalDate: dayFromNow(2),
    counterparty: '',
    commodity: 'dairy',
    hsCode: '',
    declaredValue: '',
    currency: 'USD',
    contactName: '',
    contactPhone: '',
  })
  const bind = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const { value } = e.target
      setForm((f) => ({ ...f, [key]: value }))
    },
  })

  const docs = DOCS.filter((d) => d.for.includes(service))
  const required = docs.filter((d) => !d.optional)
  const requiredDone = required.filter((d) => uploaded[d.id]).length

  return (
    <AppShell active="clearing" onNavigate={onNavigate} requestCount={requestCount}>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-6 sm:px-8 sm:py-10 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <header className="mb-8">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Clearing & forwarding</h1>
            <p className="mt-1.5 max-w-xl text-sm text-muted">
              Our licensed agents file customs entries and release your cargo at the border, port or airport.
            </p>
          </header>

          <Section title="Service">
            <div className="grid gap-3 sm:grid-cols-3">
              {SERVICES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setService(s.id)}
                  className={`rounded-lg border p-4 text-left transition-colors duration-150 ease-out ${
                    service === s.id ? 'border-brand bg-brand-soft/60' : 'border-line bg-surface hover:border-line-strong'
                  }`}
                >
                  <span className="flex items-center justify-between">
                    <span className="font-medium text-ink">{s.label}</span>
                    <span
                      className={`grid size-4 place-items-center rounded-full border ${
                        service === s.id ? 'border-brand bg-brand' : 'border-line-strong'
                      }`}
                    >
                      {service === s.id && <span className="size-1.5 rounded-full bg-white" />}
                    </span>
                  </span>
                  <span className="mt-1 block text-sm text-muted">{s.description}</span>
                </button>
              ))}
            </div>
          </Section>

          <Section title="Shipment">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Border post, port or airport">
                <select className={inputClass} {...bind('border')}>
                  {BORDERS.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </Field>
              <Field label="Expected arrival at border">
                <input type="date" min={dayFromNow(0)} className={inputClass} {...bind('arrivalDate')} />
              </Field>
              <Field label={service === 'import' ? 'Supplier (shipper)' : 'Buyer (consignee)'}>
                <input className={inputClass} maxLength={200} placeholder="Company name and city" {...bind('counterparty')} />
              </Field>
              <Field label="Commodity">
                <select className={inputClass} {...bind('commodity')}>
                  {COMMODITIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="HS code" optional hint="We can classify it for you.">
                <input className={`${inputClass} font-mono`} maxLength={20} placeholder="e.g. 0401.20" {...bind('hsCode')} />
              </Field>
              <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-2">
                <Field label="Declared value">
                  <input className={`${inputClass} font-mono`} maxLength={40} placeholder="e.g. 24,800" {...bind('declaredValue')} />
                </Field>
                <Field label="Currency">
                  <select className={inputClass} {...bind('currency')}>
                    <option>USD</option>
                    <option>RWF</option>
                    <option>KES</option>
                    <option>UGX</option>
                    <option>TZS</option>
                  </select>
                </Field>
              </div>
            </div>
          </Section>

          <Section title="Documents" description="Upload what you have now. You can add the rest later.">
            <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
              {docs.map((d) => {
                const file = uploaded[d.id]
                return (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`grid size-5 shrink-0 place-items-center rounded-full ${
                          file ? 'bg-ok text-white' : 'border border-line-strong'
                        }`}
                      >
                        {file && <Check className="size-3" strokeWidth={3} />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink">
                          {d.label}
                          {d.optional && <span className="ml-2 text-xs font-normal text-muted">Optional</span>}
                        </p>
                        <p className="truncate text-xs text-muted">{file ?? d.hint}</p>
                      </div>
                    </div>
                    {file ? (
                      <button
                        onClick={() => setUploaded(({ [d.id]: _, ...rest }) => rest)}
                        className="text-muted hover:text-ink"
                        aria-label={`Remove ${d.label}`}
                      >
                        <X className="size-4" />
                      </button>
                    ) : (
                      <button
                        onClick={() => setUploaded((u) => ({ ...u, [d.id]: `${d.id}-scan.pdf` }))}
                        className="flex h-8 items-center gap-1.5 rounded-md border border-line px-3 text-sm text-ink-2 transition-colors duration-150 ease-out hover:border-brand hover:text-brand-text"
                      >
                        <Upload className="size-3.5" /> Upload
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </Section>

          <Section title="Contact" description="Who our agent should call about this shipment.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Contact person">
                <input className={inputClass} maxLength={120} placeholder="Full name" {...bind('contactName')} />
              </Field>
              <Field label="Phone">
                <input type="tel" className={`${inputClass} font-mono`} placeholder="07XX XXX XXX" {...bind('contactPhone')} />
              </Field>
            </div>
          </Section>

          <Section title="Transport">
            <label className="flex cursor-pointer items-start gap-3 rounded-md bg-sunken p-3.5">
              <input
                type="checkbox"
                checked={addTruck}
                onChange={(e) => setAddTruck(e.target.checked)}
                className="mt-0.5 size-4 accent-brand"
              />
              <span className="text-sm">
                <span className="font-medium text-ink">I also need a reefer truck for this shipment</span>
                <span className="mt-0.5 block text-muted">Dispatch will call you to arrange the truck.</span>
              </span>
            </label>
          </Section>
        </div>

        <aside className="xl:sticky xl:top-10 xl:self-start">
          <div className="rounded-lg border border-line bg-surface">
            <div className="border-b border-line p-5">
              <h2 className="text-sm font-semibold text-muted">Clearance summary</h2>
              <p className="mt-3 text-[15px] font-medium">{SERVICES.find((s) => s.id === service)?.label} clearance</p>
              <p className="mt-1 text-sm text-muted">Typical release: {service === 'transit' ? '4–8 hours' : '24–48 hours'}</p>
            </div>
            <div className="p-5">
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-muted">Required documents</span>
                <span className="font-mono font-medium">
                  {requiredDone}/{required.length}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sunken">
                <div
                  className="h-full rounded-full bg-brand transition-[width] duration-300 ease-out"
                  style={{ width: `${(requiredDone / Math.max(required.length, 1)) * 100}%` }}
                />
              </div>
              <p className="mt-3 text-xs text-muted">
                Missing documents won't block your request. An agent will tell you exactly what's needed.
              </p>
            </div>
            <div className="border-t border-line p-5">
              <SpamTrap />
              <FormError message={error} />
              <button
                onClick={() => onSubmit?.({ type: 'clearing', service, needsTruck: addTruck, ...form })}
                disabled={submitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-brand text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-brand-hover disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Sending to agent…
                  </>
                ) : (
                  <>
                    Request clearance <ArrowRight className="size-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </aside>
      </div>
    </AppShell>
  )
}

export const args = {
  state: 'default',
  service: 'export',
}

export const argTypes = {
  state: { control: 'radio', options: ['default', 'submitting'] },
  service: { control: 'radio', options: ['export', 'import', 'transit'] },
}

const SERVICES = [
  { id: 'export', label: 'Export', description: 'Goods leaving Rwanda' },
  { id: 'import', label: 'Import', description: 'Goods coming into Rwanda' },
  { id: 'transit', label: 'Transit', description: 'Passing through Rwanda' },
]

const DOCS = [
  { id: 'invoice', label: 'Commercial invoice', hint: 'PDF or photo', for: ['export', 'import', 'transit'] },
  { id: 'packing', label: 'Packing list', hint: 'Quantities and weights per item', for: ['export', 'import', 'transit'] },
  { id: 'licence', label: 'Export licence', hint: 'Issued by RDB or MINICOM', optional: true, for: ['export'] },
  { id: 'origin', label: 'Certificate of origin', hint: 'EAC or COMESA certificate', optional: true, for: ['export', 'import'] },
  { id: 'health', label: 'Phytosanitary or health certificate', hint: 'Required for food and plants', for: ['export', 'import'] },
  { id: 'bl', label: 'Bill of lading or airway bill', hint: 'From the carrier', for: ['import', 'transit'] },
]
