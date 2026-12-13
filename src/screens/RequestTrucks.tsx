import React, { useMemo, useState } from 'react'
import { Minus, Plus, X, Upload, Thermometer, MapPin, Building2, Sparkles, Loader2, ArrowRight } from 'lucide-react'

import { AppShell, NavKey } from '../shared/reefer/AppShell'
import { type TrucksInput, dayFromNow } from '../api'
import { Field, FormError, Section, SpamTrap, inputClass } from '../shared/reefer/Field'
import { TRUCKS, COUNTRIES, COMMODITIES } from '../shared/reefer/data'

type Props = Partial<typeof args> & {
  onNavigate?: (key: NavKey) => void
  onSubmit?: (input: TrucksInput) => void
  error?: string
  requestCount?: number
}

export default function RequestTrucks(props: Props) {
  const { state, routeType: initialRouteType, destination, cargoTons, commodity: initialCommodity, onNavigate, onSubmit, error, requestCount } = {
    ...args,
    ...props,
  }

  const [routeType, setRouteType] = useState(initialRouteType)
  const [originCountry, setOriginCountry] = useState('Rwanda')
  const [originCity, setOriginCity] = useState(RW[0])
  const [stops, setStops] = useState<Stop[]>(() =>
    initialRouteType === 'regional'
      ? [{ country: destination, city: citiesOf(destination)[0] }]
      : [{ country: 'Rwanda', city: 'Musanze' }]
  )
  const local = routeType === 'local'

  const switchRoute = (type: string) => {
    if (type === routeType) return
    setRouteType(type)
    setOriginCountry('Rwanda')
    setOriginCity(RW[0])
    setStops(type === 'local' ? [{ country: 'Rwanda', city: 'Musanze' }] : [{ country: 'Uganda', city: 'Kampala' }])
  }
  const [commodity, setCommodity] = useState(initialCommodity)
  const [tons, setTons] = useState(cargoTons)
  const [counts, setCounts] = useState<Record<number, number>>(() => suggest(cargoTons))
  const [withClearing, setWithClearing] = useState(true)
  const [licence, setLicence] = useState<string | null>(null)

  const crossBorder = !local && (stops.some((s) => s.country !== 'Rwanda') || originCountry !== 'Rwanda')
  const regionalAllRwanda = !local && !crossBorder
  const temp = COMMODITIES.find((c) => c.id === commodity)?.temp ?? ''
  const totalTrucks = Object.values(counts).reduce((a, b) => a + b, 0)
  const capacity = TRUCKS.reduce((sum, t) => sum + t.tons * (counts[t.tons] ?? 0), 0)
  const suggestion = useMemo(() => suggest(tons), [tons])
  const matchesSuggestion = TRUCKS.every((t) => (suggestion[t.tons] ?? 0) === (counts[t.tons] ?? 0))
  const submitting = state === 'submitting'

  const [form, setForm] = useState({
    pickupAddress: '',
    cargoValueUsd: '',
    notes: '',
    pickupDate: dayFromNow(1),
    pickupWindow: 'Early morning (05:00–08:00)',
    contactName: '',
    contactPhone: '',
  })
  const bind = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const { value } = e.target
      setForm((f) => ({ ...f, [key]: value }))
    },
  })
  const submit = () => {
    const { pickupAddress, ...rest } = form
    onSubmit?.({
      type: 'trucks',
      routeType,
      origin: { country: originCountry, city: originCity, address: local ? pickupAddress : '' },
      stops,
      commodity,
      tons,
      trucks: counts,
      withClearing: crossBorder && withClearing,
      ...rest,
    })
  }

  const setCount = (t: number, d: number) => setCounts((c) => ({ ...c, [t]: Math.max(0, Math.min(20, (c[t] ?? 0) + d)) }))

  return (
    <AppShell active="trucks" onNavigate={onNavigate} requestCount={requestCount}>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-6 sm:px-8 sm:py-10 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <header className="mb-8">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Request reefer trucks</h1>
            <p className="mt-1.5 max-w-xl text-sm text-muted">
              Tell us what you are moving and where. Dispatch confirms the trucks and price within 2 hours.
            </p>
          </header>

          <Section
            title="Company"
            description="Pulled from your profile."
            aside={
              <button onClick={() => onNavigate?.('profile')} className="text-sm font-medium text-brand-text hover:text-brand-ink">
                Edit profile
              </button>
            }
          >
            <div className="grid gap-x-8 gap-y-3 rounded-md bg-sunken px-4 py-3.5 text-sm sm:grid-cols-3">
              <Info icon={Building2} label="Company" value="Inyange Fresh Ltd" />
              <Info label="TIN" value="102 948 337" mono />
              <Info label="Address" value="KG 9 Ave, Gasabo, Kigali" />
            </div>
          </Section>

          <Section title="Route" description="Add up to three drop-off points on the same trip.">
            <div className="mb-6 grid gap-2 sm:grid-cols-2">
              {ROUTE_TYPES.map((r) => {
                const on = r.id === routeType
                return (
                  <button
                    key={r.id}
                    onClick={() => switchRoute(r.id)}
                    aria-pressed={on}
                    className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-colors duration-150 ease-out ${
                      on ? 'border-brand bg-brand-soft/60' : 'border-line bg-surface hover:border-line-strong'
                    }`}
                  >
                    <span
                      className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border ${
                        on ? 'border-brand bg-brand' : 'border-line-strong'
                      }`}
                    >
                      {on && <span className="size-1.5 rounded-full bg-white" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium text-ink">{r.label}</span>
                      <span className="mt-0.5 block text-sm text-muted">{r.description}</span>
                    </span>
                  </button>
                )
              })}
            </div>
            <div className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] sm:items-end">
                <RouteDot label="A" />
                {local ? (
                  <>
                    <Field label="Pickup district">
                      <select className={inputClass} value={originCity} onChange={(e) => setOriginCity(e.target.value)}>
                        {RW.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Pickup address or landmark">
                      <input className={inputClass} maxLength={300} placeholder="e.g. KG 9 Ave, main depot" {...bind('pickupAddress')} />
                    </Field>
                  </>
                ) : (
                  <>
                <Field label="Pickup country">
                  <select
                    className={inputClass}
                    value={originCountry}
                    onChange={(e) => {
                      setOriginCountry(e.target.value)
                      setOriginCity(citiesOf(e.target.value)[0])
                    }}
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code}>{c.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Pickup city">
                  <select className={inputClass} value={originCity} onChange={(e) => setOriginCity(e.target.value)}>
                    {citiesOf(originCountry).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                  </>
                )}
              </div>

              {stops.map((stop, i) => (
                <div key={i} className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                  <RouteDot label={String.fromCharCode(66 + i)} filled />
                  {local ? (
                    <>
                      <Field label={stops.length > 1 ? `Drop-off ${i + 1} district` : 'Drop-off district'}>
                        <select
                          className={inputClass}
                          value={stop.city}
                          onChange={(e) => setStops((s) => s.map((x, j) => (j === i ? { ...x, city: e.target.value } : x)))}
                        >
                          {RW.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Address or landmark">
                        <input
                          className={inputClass}
                          maxLength={300}
                          placeholder="e.g. Simba Supermarket, Musanze town"
                          value={stop.address ?? ''}
                          onChange={(e) => setStops((s) => s.map((x, j) => (j === i ? { ...x, address: e.target.value } : x)))}
                        />
                      </Field>
                    </>
                  ) : (
                    <>
                  <Field label={stops.length > 1 ? `Drop-off ${i + 1} country` : 'Destination country'}>
                    <select
                      className={inputClass}
                      value={stop.country}
                      onChange={(e) =>
                        setStops((s) => s.map((x, j) => (j === i ? { country: e.target.value, city: citiesOf(e.target.value)[0] } : x)))
                      }
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code}>{c.name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="City">
                    <select
                      className={inputClass}
                      value={stop.city}
                      onChange={(e) => setStops((s) => s.map((x, j) => (j === i ? { ...x, city: e.target.value } : x)))}
                    >
                      {citiesOf(stop.country).map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </Field>
                    </>
                  )}
                  <button
                    disabled={stops.length === 1}
                    onClick={() => setStops((s) => s.filter((_, j) => j !== i))}
                    className="grid size-10 place-items-center rounded-md text-muted transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink disabled:invisible"
                    aria-label="Remove drop-off"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ))}

              {stops.length < 3 && (
                <button
                  onClick={() => setStops((s) => [...s, { country: local ? 'Rwanda' : 'Uganda', city: local ? RW[0] : 'Kampala' }])}
                  className="flex w-fit items-center gap-1.5 text-sm font-medium text-brand-text hover:text-brand-ink"
                >
                  <Plus className="size-4" /> Add drop-off
                </button>
              )}
              {regionalAllRwanda && (
                <p className="rounded-md bg-warn-soft px-3 py-2 text-sm text-warn">
                  Every stop is inside Rwanda.{' '}
                  <button onClick={() => switchRoute('local')} className="font-medium underline">
                    Switch to a local trip
                  </button>
                </p>
              )}
            </div>
          </Section>

          <Section title="Cargo">
            <div className="grid gap-5">
              <div className="flex flex-wrap gap-2">
                {COMMODITIES.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCommodity(c.id)}
                    className={`rounded-md border px-3 py-2 text-sm transition-colors duration-150 ease-out ${
                      c.id === commodity
                        ? 'border-brand bg-brand-soft font-medium text-brand-ink'
                        : 'border-line bg-surface text-ink-2 hover:border-line-strong'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Total weight (tons)">
                  <input
                    type="number"
                    min={0}
                    className={`${inputClass} font-mono`}
                    value={tons}
                    onChange={(e) => setTons(Number(e.target.value))}
                  />
                </Field>
                <Field label="Temperature setpoint" hint="Set from the commodity">
                  <div className="flex h-10 items-center gap-2 rounded-md border border-ice-ink/25 bg-ice-soft px-3 font-mono text-sm text-ice-ink">
                    <Thermometer className="size-4" /> {temp}
                  </div>
                </Field>
                <Field label="Cargo value (USD)" optional>
                  <input className={`${inputClass} font-mono`} maxLength={40} placeholder="e.g. 18,500" {...bind('cargoValueUsd')} />
                </Field>
              </div>
              <Field label="Description & handling notes" optional>
                <textarea
                  rows={2}
                  className={`${inputClass} h-auto py-2.5`}
                  maxLength={2000}
                  placeholder="e.g. Fresh milk in crates. Loading dock available from 05:30."
                  {...bind('notes')}
                />
              </Field>
            </div>
          </Section>

          <Section
            title="Trucks"
            description="Choose how many of each size you need."
            aside={
              !matchesSuggestion && tons > 0 ? (
                <button
                  onClick={() => setCounts(suggestion)}
                  className="flex items-center gap-1.5 rounded-md bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand-ink transition-colors duration-150 ease-out hover:bg-brand/15"
                >
                  <Sparkles className="size-3.5" /> Use best fit for {tons}t
                </button>
              ) : null
            }
          >
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {TRUCKS.map((t) => {
                const n = counts[t.tons] ?? 0
                return (
                  <div
                    key={t.tons}
                    className={`flex flex-col rounded-lg border p-4 transition-colors duration-150 ease-out ${
                      n > 0 ? 'border-brand bg-brand-soft/60' : 'border-line bg-surface'
                    }`}
                  >
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-semibold tracking-tight">{t.tons}</span>
                      <span className="text-sm text-muted">tons</span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      ~{t.pallets} pallets · {t.use}
                    </p>
                    <div className="mt-4 flex items-center justify-between">
                      <button
                        onClick={() => setCount(t.tons, -1)}
                        disabled={n === 0}
                        className="grid size-8 place-items-center rounded-md border border-line bg-surface text-ink-2 transition-colors duration-150 ease-out hover:border-line-strong disabled:opacity-40"
                        aria-label={`Fewer ${t.tons}t trucks`}
                      >
                        <Minus className="size-3.5" />
                      </button>
                      <span className="font-mono text-base font-medium">{n}</span>
                      <button
                        onClick={() => setCount(t.tons, 1)}
                        className="grid size-8 place-items-center rounded-md border border-line bg-surface text-ink-2 transition-colors duration-150 ease-out hover:border-line-strong"
                        aria-label={`More ${t.tons}t trucks`}
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </Section>

          <Section title="Schedule">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Pickup date">
                <input type="date" min={dayFromNow(0)} className={inputClass} {...bind('pickupDate')} />
              </Field>
              <Field label="Pickup window">
                <select className={inputClass} {...bind('pickupWindow')}>
                  <option>Early morning (05:00–08:00)</option>
                  <option>Morning (08:00–12:00)</option>
                  <option>Afternoon (12:00–17:00)</option>
                  <option>Night (18:00–23:00)</option>
                </select>
              </Field>
              <Field label="Contact at pickup">
                <input className={inputClass} maxLength={120} placeholder="Full name" {...bind('contactName')} />
              </Field>
              <Field label="Contact phone">
                <input type="tel" className={`${inputClass} font-mono`} placeholder="07XX XXX XXX" {...bind('contactPhone')} />
              </Field>
            </div>
          </Section>

          {crossBorder && (
            <Section title="Cross-border documents" description="This trip leaves Rwanda.">
              <div className="grid gap-4">
                <Field group label="Export licence" optional hint="Not required to book. Having it ready speeds up the border.">
                  {licence ? (
                    <div className="flex h-10 items-center justify-between rounded-md border border-line bg-surface px-3 text-sm">
                      <span className="truncate">{licence}</span>
                      <button onClick={() => setLicence(null)} className="text-muted hover:text-ink" aria-label="Remove file">
                        <X className="size-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.preventDefault()
                        setLicence('RDB-export-licence-2025.pdf')
                      }}
                      className="flex h-10 items-center justify-center gap-2 rounded-md border border-dashed border-line-strong bg-surface text-sm text-ink-2 transition-colors duration-150 ease-out hover:border-brand hover:text-brand-text"
                    >
                      <Upload className="size-4" /> Upload PDF or photo
                    </button>
                  )}
                </Field>
                <label className="flex cursor-pointer items-start gap-3 rounded-md bg-sunken p-3.5">
                  <input
                    type="checkbox"
                    checked={withClearing}
                    onChange={(e) => setWithClearing(e.target.checked)}
                    className="mt-0.5 size-4 accent-brand"
                  />
                  <span className="text-sm">
                    <span className="font-medium text-ink">Handle clearing & forwarding for me</span>
                    <span className="mt-0.5 block text-muted">
                      Our agents prepare customs entries and meet the truck at the border.
                    </span>
                  </span>
                </label>
              </div>
            </Section>
          )}
        </div>

        <aside className="xl:sticky xl:top-10 xl:self-start">
          <div className="rounded-lg border border-line bg-surface">
            <div className="border-b border-line p-5">
              <h2 className="text-sm font-semibold text-muted">Your request</h2>
              <div className="mt-3 flex items-start gap-2 text-[15px] font-medium leading-snug">
                <MapPin className="mt-0.5 size-4 shrink-0 text-brand-text" />
                <span>
                  {originCity} → {stops.map((s) => s.city).join(' → ')}
                </span>
              </div>
              <p className="mt-1 pl-6 text-sm text-muted">{transit(originCountry, stops)}</p>
            </div>
            <dl className="grid gap-3 p-5 text-sm">
              <Row label="Trip" value={local ? 'Local · Rwanda' : 'Regional · cross-border'} />
              <Row label="Trucks" value={totalTrucks ? truckSummary(counts) : 'None selected'} />
              <Row label="Capacity" value={`${capacity}t for ${tons}t cargo`} warn={capacity < tons} />
              <Row label="Temperature" value={temp} mono />
              {crossBorder && <Row label="Clearing" value={withClearing ? 'Included' : 'Not needed'} />}
            </dl>
            {capacity < tons && (
              <p className="mx-5 mb-4 rounded-md bg-warn-soft px-3 py-2 text-xs text-warn">
                Add {tons - capacity}t more capacity to carry everything.
              </p>
            )}
            {!(tons > 0) && (
              <p className="mx-5 mb-4 rounded-md bg-warn-soft px-3 py-2 text-xs text-warn">Enter the cargo weight to send your request.</p>
            )}
            <div className="border-t border-line p-5">
              <SpamTrap />
              <FormError message={error} />
              <button
                onClick={submit}
                disabled={submitting || totalTrucks === 0 || !(tons > 0) || capacity < tons}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-brand text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-brand-hover disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Sending to dispatch…
                  </>
                ) : (
                  <>
                    Send request <ArrowRight className="size-4" />
                  </>
                )}
              </button>
              <p className="mt-3 text-center text-xs text-muted">No payment now. You approve the quote first.</p>
            </div>
          </div>
        </aside>
      </div>
    </AppShell>
  )
}

export const args = {
  state: 'default',
  routeType: 'local',
  destination: 'Uganda',
  commodity: 'dairy',
  cargoTons: 18,
}

export const argTypes = {
  state: { control: 'radio', options: ['default', 'submitting'] },
  routeType: { control: 'radio', options: ['local', 'regional'] },
  destination: { control: 'select', options: ['Rwanda', 'Kenya', 'Uganda', 'Tanzania', 'DRC'] },
  commodity: { control: 'select', options: ['produce', 'dairy', 'meat', 'frozen', 'pharma', 'flowers'] },
  cargoTons: { control: 'number' },
}

type Stop = { country: string; city: string; address?: string }

const RW = COUNTRIES[0].cities

const ROUTE_TYPES = [
  { id: 'local', label: 'Local · within Rwanda', description: 'Any district to any district, usually same day' },
  { id: 'regional', label: 'Regional · East Africa', description: 'Kenya, Uganda, Tanzania and DRC (Goma, Bukavu)' },
]

function citiesOf(country: string) {
  return COUNTRIES.find((c) => c.name === country)?.cities ?? []
}

function suggest(tons: number): Record<number, number> {
  const out: Record<number, number> = {}
  let left = tons
  while (left > 23) {
    out[23] = (out[23] ?? 0) + 1
    left -= 23
  }
  if (left > 0) {
    const fit = TRUCKS.find((t) => t.tons >= left) ?? TRUCKS[TRUCKS.length - 1]
    out[fit.tons] = (out[fit.tons] ?? 0) + 1
  }
  return out
}

function truckSummary(counts: Record<number, number>) {
  return TRUCKS.filter((t) => counts[t.tons])
    .map((t) => `${counts[t.tons]} × ${t.tons}t`)
    .join(', ')
}

function transit(origin: string, stops: Stop[]) {
  const days: Record<string, string> = {
    Rwanda: 'Same day',
    DRC: 'About 1 day incl. border',
    Uganda: '1–2 days incl. border',
    Kenya: '2–3 days incl. borders',
    Tanzania: '2–3 days incl. border',
  }
  const order = ['Rwanda', 'DRC', 'Uganda', 'Tanzania', 'Kenya']
  const furthest = stops.reduce((a, s) => (order.indexOf(s.country) > order.indexOf(a) ? s.country : a), origin)
  return `Estimated transit: ${days[furthest].toLowerCase()}`
}

function Info({ label, value, mono, icon: Icon }: { label: string; value: string; mono?: boolean; icon?: typeof MapPin }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-0.5 flex items-center gap-1.5 truncate font-medium text-ink ${mono ? 'font-mono' : ''}`}>
        {Icon && <Icon className="size-3.5 text-muted" />}
        {value}
      </div>
    </div>
  )
}

function RouteDot({ label, filled }: { label: string; filled?: boolean }) {
  return (
    <span
      className={`hidden size-10 place-items-center rounded-full font-mono text-xs font-medium sm:grid ${
        filled ? 'bg-ink text-white' : 'border border-ink text-ink'
      }`}
    >
      {label}
    </span>
  )
}

function Row({ label, value, mono, warn }: { label: string; value: string; mono?: boolean; warn?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className={`text-right font-medium ${mono ? 'font-mono' : ''} ${warn ? 'text-warn' : 'text-ink'}`}>{value}</dd>
    </div>
  )
}
