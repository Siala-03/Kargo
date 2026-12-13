import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, Inbox, Loader2, LogOut, Phone, RefreshCw, Search, Snowflake, Star } from 'lucide-react'

import { ApiError, currentStaff, listStaffRequests, setRequestStatus, staffLogin, staffLogout } from '../api'
import { Field, FormError, inputClass } from '../shared/reefer/Field'
import { BRAND, type RequestStatus, STATUSES, type StaffRequest } from '../shared/reefer/data'
import { StatusPill } from '../shared/reefer/StatusPill'

const REFRESH_MS = 30_000

export default function Dispatch() {
  const [name, setName] = useState<string | null>()
  const [error, setError] = useState('')

  useEffect(() => {
    currentStaff().then(
      (staff) => setName(staff.name),
      (e) => {
        if (!(e instanceof ApiError && e.status === 401)) setError(e.message)
        setName(null)
      }
    )
  }, [])

  if (name === undefined) return <div className="min-h-screen bg-page" />
  if (name === null) {
    return (
      <Login
        error={error}
        onSignedIn={(staff) => {
          setError('')
          setName(staff)
        }}
      />
    )
  }
  return (
    <Board
      name={name}
      onSignedOut={(message = '') => {
        setError(message)
        setName(null)
      }}
    />
  )
}

function Login({ error: initialError, onSignedIn }: { error: string; onSignedIn: (name: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError)

  const submit = async (form: HTMLFormElement) => {
    const data = new FormData(form)
    setBusy(true)
    setError('')
    try {
      onSignedIn((await staffLogin(String(data.get('email')), String(data.get('password')))).name)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-page px-4 text-ink">
      <form
        className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 sm:p-8"
        onSubmit={(e) => {
          e.preventDefault()
          submit(e.currentTarget)
        }}
      >
        <Logo />
        <h1 className="mt-6 text-xl font-semibold tracking-tight">Dispatch sign in</h1>
        <p className="mt-1 text-sm text-muted">For FrostLine staff only.</p>
        <div className="mt-6 grid gap-4">
          <Field label="Email">
            <input name="email" type="email" required autoComplete="username" className={inputClass} />
          </Field>
          <Field label="Password">
            <input name="password" type="password" required autoComplete="current-password" className={inputClass} />
          </Field>
        </div>
        <div className="mt-6">
          <FormError message={error} />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-frost text-sm font-semibold text-white transition-colors duration-150 ease-out hover:bg-frost-hover disabled:opacity-60"
        >
          {busy && <Loader2 className="size-4 animate-spin" />} Sign in
        </button>
      </form>
    </main>
  )
}

type Filter = RequestStatus | 'All'

function Board({ name, onSignedOut }: { name: string; onSignedOut: (message?: string) => void }) {
  const [requests, setRequests] = useState<StaffRequest[] | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('Pending')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [saving, setSaving] = useState<string | null>(null)
  // A refresh that started before a status change would bring the old status back.
  const changes = useRef(0)

  const fail = useCallback(
    (e: Error) => {
      if (e instanceof ApiError && e.status === 401) onSignedOut('Your session has ended. Please sign in again.')
      else setError(e.message)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  const load = useCallback(async () => {
    const started = changes.current
    try {
      const list = await listStaffRequests()
      if (started !== changes.current) return
      setRequests(list)
      setError('')
    } catch (e) {
      fail(e as Error)
    }
  }, [fail])

  useEffect(() => {
    load()
    const timer = window.setInterval(load, REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [load])

  const change = async (request: StaffRequest, to: RequestStatus) => {
    changes.current++
    setSaving(request.ref)
    setError('')
    try {
      const updated = await setRequestStatus(request.ref, request.status, to)
      setRequests((list) => list && list.map((r) => (r.ref === updated.ref ? updated : r)))
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) await load()
      fail(e as Error)
    } finally {
      changes.current++
      setSaving(null)
    }
  }

  const signOut = async () => {
    try {
      await staffLogout()
      onSignedOut()
    } catch (e) {
      fail(e as Error)
    }
  }

  const words = search.trim().toLowerCase()
  const found = (requests ?? []).filter((r) =>
    [r.ref, r.route, r.title, r.contactName, r.contactPhone].some((v) => v.toLowerCase().includes(words))
  )
  const visible = found.filter((r) => filter === 'All' || r.status === filter)

  return (
    <div className="min-h-screen bg-page text-ink">
      <header className="bg-nav text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
          <Logo light />
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-white/70 sm:inline">{name}</span>
            <button onClick={signOut} className="flex items-center gap-2 text-white/80 hover:text-white">
              <LogOut className="size-4" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Dispatch</h1>
            <p className="mt-1.5 text-sm text-muted">New requests appear here automatically.</p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <label className="relative flex-1 sm:w-72">
              <Search className="absolute top-3 left-3 size-4 text-muted" />
              <input
                type="search"
                aria-label="Search requests"
                placeholder="Reference, name, phone or route"
                className={`${inputClass} pl-9`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <button
              onClick={load}
              aria-label="Refresh"
              className="grid size-10 shrink-0 place-items-center rounded-md border border-line bg-surface text-ink-2 hover:border-line-strong"
            >
              <RefreshCw className="size-4" />
            </button>
          </div>
        </div>

        <div className="mt-6 mb-4 flex gap-1 overflow-x-auto border-b border-line">
          {([...STATUSES, 'All'] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`border-b-2 px-3 py-2.5 text-sm whitespace-nowrap transition-colors duration-150 ease-out ${
                filter === f ? 'border-frost font-medium text-ink' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {f}{' '}
              <span className="ml-1 font-mono text-xs text-muted">
                {f === 'All' ? found.length : found.filter((r) => r.status === f).length}
              </span>
            </button>
          ))}
        </div>

        <FormError message={error} />

        {requests === null ? (
          !error && <p className="py-20 text-center text-sm text-muted">Loading requests…</p>
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center py-20 text-center">
            <Inbox className="size-8 text-muted" />
            <p className="mt-3 text-sm text-muted">{words ? 'No requests match your search.' : 'Nothing here right now.'}</p>
          </div>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {visible.map((r) => (
              <Row
                key={r.ref}
                request={r}
                open={open === r.ref}
                saving={saving === r.ref}
                onToggle={() => setOpen((o) => (o === r.ref ? null : r.ref))}
                onChange={(to) => change(r, to)}
              />
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}

function Row({
  request: r,
  open,
  saving,
  onToggle,
  onChange,
}: {
  request: StaffRequest
  open: boolean
  saving: boolean
  onToggle: () => void
  onChange: (to: RequestStatus) => void
}) {
  return (
    <li>
      <div className="grid gap-3 p-4 sm:px-5 md:grid-cols-[minmax(0,1fr)_220px_150px_auto] md:items-center md:gap-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium">{r.route}</span>
            <StatusPill status={r.status} />
          </div>
          <p className="mt-0.5 text-sm text-ink-2">{r.title}</p>
          <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">
            <span className="font-mono">{r.ref}</span>
            <span>{r.detail}</span>
            <span>Received {when(r.createdAt)}</span>
          </p>
        </div>
        <div className="min-w-0 text-sm">
          <p className="truncate font-medium">{r.contactName}</p>
          <a
            href={`tel:${r.contactPhone.replace(/[^\d+]/g, '')}`}
            className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-[13px] text-frost hover:text-frost-hover"
          >
            <Phone className="size-3.5" /> {r.contactPhone}
          </a>
        </div>
        <select
          aria-label={`Status of ${r.ref}`}
          className={inputClass}
          value={r.status}
          disabled={saving}
          onChange={(e) => onChange(e.target.value as RequestStatus)}
        >
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button
          onClick={onToggle}
          aria-expanded={open}
          className="flex h-10 items-center gap-1 text-sm font-medium text-ink-2 hover:text-ink"
        >
          Details <ChevronDown className={`size-4 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {open && (
        <dl className="grid gap-x-8 gap-y-3 border-t border-line bg-sunken/60 px-4 py-5 text-sm sm:grid-cols-2 sm:px-5">
          {detailsOf(r).map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-0.5 break-words whitespace-pre-wrap">{value}</dd>
            </div>
          ))}
          {r.rating && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted">Customer rating</dt>
              <dd className="mt-0.5 flex flex-wrap items-center gap-x-2">
                <span className="flex items-center gap-1 font-medium">
                  <Star className="size-4 fill-star text-star" /> {r.rating} of 5
                </span>
                {r.ratingTags.join(', ')}
                {r.ratingComment && <span className="w-full break-words">“{r.ratingComment}”</span>}
              </dd>
            </div>
          )}
        </dl>
      )}
    </li>
  )
}

type Place = { country: string; city: string; address: string | null }

function detailsOf(r: StaffRequest): [string, string][] {
  const d = r.details
  const text = (key: string) => (d[key] == null ? '' : String(d[key]))
  const yesNo = (key: string) => (d[key] ? 'Yes' : 'No')
  const place = (p: Place) => `${p.city}, ${p.country}${p.address ? ` (${p.address})` : ''}`
  const stops = (d.stops as Place[] | undefined) ?? []
  const all: [string, string][] = [
    ['Company', text('company')],
    ['Pickup', d.origin ? place(d.origin as Place) : ''],
    ...stops.map((s, i): [string, string] => [stops.length > 1 ? `Drop-off ${i + 1}` : 'Drop-off', place(s)]),
    ['Cargo weight', d.tons ? `${d.tons} tons` : ''],
    ['Cargo value (USD)', text('cargoValueUsd')],
    ['Temperature', r.temp ?? ''],
    ['Clearing & forwarding wanted', 'withClearing' in d ? yesNo('withClearing') : ''],
    [d.service === 'import' ? 'Supplier' : 'Buyer', text('counterparty')],
    ['Declared value', d.declaredValue ? `${d.declaredValue} ${d.currency}` : ''],
    ['HS code', text('hsCode')],
    ['Also needs a reefer truck', 'needsTruck' in d ? yesNo('needsTruck') : ''],
    ['Notes', text('notes')],
    ['Last updated', r.updatedBy && r.updatedAt ? `${when(r.updatedAt)} by ${r.updatedBy}` : ''],
  ]
  return all.filter(([, value]) => value)
}

function when(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function Logo({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-md bg-frost text-white">
        <Snowflake className="size-4.5" strokeWidth={2.2} />
      </span>
      <span className={`text-[15px] font-semibold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>{BRAND}</span>
    </div>
  )
}
