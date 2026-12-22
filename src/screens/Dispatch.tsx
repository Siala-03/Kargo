import React, { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, ChevronDown, Copy, KeyRound, Inbox, Loader2, LogOut, Phone, RefreshCw, Search, Star } from 'lucide-react'

import {
  ApiError,
  type StaffCustomer,
  type TeamMember,
  approveStaff,
  currentStaff,
  customerResetLink,
  listCustomers,
  listTeam,
  listStaffPartners,
  listStaffRequests,
  removeStaff,
  setPartnerStatus,
  setRequestStatus,
  staffLogin,
  staffLogout,
  staffSignup,
} from '../api'
import { Field, FormError, SpamTrap, inputClass } from '../shared/reefer/Field'
import { Logo } from '../shared/reefer/Logo'
import { FLEET_LOADS, PARTNER_STATUSES, STATUSES, type StaffPartner, type StaffRequest } from '../shared/reefer/data'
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

const MIN_STAFF_PASSWORD = 12

function Login({ error: initialError, onSignedIn }: { error: string; onSignedIn: (name: string) => void }) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'requested'>('signin')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError)

  const submit = async (form: HTMLFormElement) => {
    const data = new FormData(form)
    const value = (name: string) => String(data.get(name) ?? '')
    setBusy(true)
    setError('')
    try {
      if (mode === 'signup') {
        if (value('password') !== value('again')) throw new Error('The passwords do not match.')
        await staffSignup({ name: value('name'), email: value('email'), password: value('password') })
        setMode('requested')
        setBusy(false)
      } else {
        onSignedIn((await staffLogin(value('email'), value('password'))).name)
      }
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  const switchTo = (next: typeof mode) => {
    setMode(next)
    setError('')
  }

  if (mode === 'requested') {
    return (
      <main className="grid min-h-screen place-items-center bg-page px-4 text-ink">
        <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 sm:p-8">
          <Logo />
          <CheckCircle2 className="mt-6 size-6 text-ok" />
          <h1 className="mt-3 text-xl font-semibold tracking-tight">Request sent</h1>
          <p className="mt-2 text-sm text-ink-2">
            Ask someone at dispatch to approve you in the Staff tab. Then sign in with the email and password you chose.
          </p>
          <button
            onClick={() => switchTo('signin')}
            className="mt-6 flex h-11 w-full items-center justify-center rounded-md border border-line text-sm font-medium hover:border-line-strong"
          >
            Back to sign in
          </button>
        </div>
      </main>
    )
  }

  const signup = mode === 'signup'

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
        <h1 className="mt-6 text-xl font-semibold tracking-tight">{signup ? 'Request staff access' : 'Dispatch sign in'}</h1>
        <p className="mt-1 text-sm text-muted">
          {signup ? 'Someone at dispatch approves new staff before they can sign in.' : 'For Kagoline staff only.'}
        </p>
        <div key={mode} className="mt-6 grid gap-4">
          {signup && (
            <Field label="Your name">
              <input name="name" required maxLength={120} autoComplete="name" className={inputClass} />
            </Field>
          )}
          <Field label="Email">
            <input name="email" type="email" required autoComplete="username" className={inputClass} />
          </Field>
          <Field label="Password" hint={signup ? `At least ${MIN_STAFF_PASSWORD} characters.` : undefined}>
            <input
              name="password"
              type="password"
              required
              minLength={signup ? MIN_STAFF_PASSWORD : undefined}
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
        {signup && <SpamTrap />}
        <div className="mt-6">
          <FormError message={error} />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-brand text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-brand-hover disabled:opacity-60"
        >
          {busy && <Loader2 className="size-4 animate-spin" />} {signup ? 'Request access' : 'Sign in'}
        </button>
        <p className="mt-5 text-center text-sm text-muted">
          {signup ? 'Already approved? ' : 'New to the team? '}
          <button
            type="button"
            onClick={() => switchTo(signup ? 'signin' : 'signup')}
            className="font-medium text-brand-text hover:text-brand-ink"
          >
            {signup ? 'Sign in' : 'Request access'}
          </button>
        </p>
      </form>
    </main>
  )
}

type SignedOut = (message?: string) => void
type Detail = [label: string, value: React.ReactNode]

/** One of the two lists dispatch works through, and how to show it. */
type Source<T extends StaffRequest | StaffPartner> = {
  noun: string
  intro: string
  placeholder: string
  statuses: T['status'][]
  list: () => Promise<T[]>
  setStatus: (ref: string, from: T['status'], to: T['status']) => Promise<T>
  heading: (item: T) => string
  title: (item: T) => string
  detail: (item: T) => string
  more: (item: T) => Detail[]
  searchable: (item: T) => string[]
}

function Board({ name, onSignedOut }: { name: string; onSignedOut: SignedOut }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('requests')
  const [error, setError] = useState('')

  const signOut = async () => {
    try {
      await staffLogout()
      onSignedOut()
    } catch (e) {
      setError((e as Error).message)
    }
  }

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
        <FormError message={error} />
        <div className="mb-6 grid w-full grid-cols-4 gap-1 rounded-md bg-sunken p-1 sm:w-[30rem]">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              aria-pressed={tab === t}
              className={`h-9 rounded text-sm capitalize transition-colors duration-150 ease-out ${
                tab === t ? 'bg-surface font-medium text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === 'requests' ? (
          <WorkList key="requests" source={REQUESTS} onSignedOut={onSignedOut} />
        ) : tab === 'partners' ? (
          <WorkList key="partners" source={PARTNERS} onSignedOut={onSignedOut} />
        ) : tab === 'customers' ? (
          <Customers onSignedOut={onSignedOut} />
        ) : (
          <Team onSignedOut={onSignedOut} />
        )}
      </main>
    </div>
  )
}

const TABS = ['requests', 'partners', 'customers', 'staff'] as const

/** Customers with an account, and a way to let one back in who forgot their password. */
function Customers({ onSignedOut }: { onSignedOut: SignedOut }) {
  const [customers, setCustomers] = useState<StaffCustomer[] | null>(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [reset, setReset] = useState<{ id: string; link: string; hours: number } | null>(null)
  const [making, setMaking] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const fail = (e: Error) => {
    if (e instanceof ApiError && e.status === 401) onSignedOut('Your session has ended. Please sign in again.')
    else setError(e.message)
  }

  const load = useCallback(async () => {
    try {
      setCustomers(await listCustomers())
      setError('')
    } catch (e) {
      fail(e as Error)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const makeLink = async (customer: StaffCustomer) => {
    setMaking(customer.id)
    setError('')
    setCopied(false)
    try {
      setReset({ id: customer.id, ...(await customerResetLink(customer.id)) })
    } catch (e) {
      fail(e as Error)
    } finally {
      setMaking(null)
    }
  }

  const words = search.trim().toLowerCase()
  const digits = words.replace(/\D/g, '')
  const visible = (customers ?? []).filter(
    (u) =>
      u.name.toLowerCase().includes(words) ||
      (u.email ?? '').includes(words) ||
      (digits.length > 2 && u.phone.includes(digits.replace(/^0/, '')))
  )

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Customers</h1>
          <p className="mt-1.5 text-sm text-muted">
            People with an account. If one forgot their password and has no email, send them a reset link.
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <label className="relative flex-1 sm:w-72">
            <Search className="absolute top-3 left-3 size-4 text-muted" />
            <input
              type="search"
              aria-label="Search customers"
              placeholder="Name, phone or email"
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
      <div className="mt-6">
        <FormError message={error} />
      </div>
      {customers === null ? (
        !error && <p className="py-20 text-center text-sm text-muted">Loading customers…</p>
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-center">
          <Inbox className="size-8 text-muted" />
          <p className="mt-3 text-sm text-muted">{words ? 'No customers match your search.' : 'No customer has an account yet.'}</p>
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {visible.map((u) => (
            <li key={u.id} className="p-4 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium break-words">{u.name}</p>
                  <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-ink-2">
                    <a href={`tel:${u.phone}`} className="font-mono text-[13px] text-brand-text hover:text-brand-ink">
                      {u.phone}
                    </a>
                    {u.email && <span className="break-all">{u.email}</span>}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Joined {when(u.createdAt)} · {u.requests} {u.requests === 1 ? 'request' : 'requests'}
                  </p>
                </div>
                <button
                  onClick={() => makeLink(u)}
                  disabled={making === u.id}
                  className="flex h-9 items-center gap-2 rounded-md border border-line px-3.5 text-sm font-medium text-ink-2 hover:border-line-strong hover:text-ink disabled:opacity-60"
                >
                  {making === u.id ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />} Reset link
                </button>
              </div>
              {reset?.id === u.id && (
                <div className="mt-4 rounded-md bg-sunken/60 p-4 text-sm">
                  <p className="text-ink-2">
                    Send this link only to {u.name.split(' ')[0]}, at {u.phone}. It works once, for {reset.hours} hours.
                  </p>
                  <p className="mt-2 font-mono text-xs break-all">{reset.link}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      onClick={() => navigator.clipboard.writeText(reset.link).then(() => setCopied(true), () => setCopied(false))}
                      className="flex h-9 items-center gap-2 rounded-md border border-line bg-surface px-3.5 font-medium hover:border-line-strong"
                    >
                      <Copy className="size-4" /> {copied ? 'Copied' : 'Copy link'}
                    </button>
                    <a
                      href={`https://wa.me/${u.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
                        `Hello ${u.name.split(' ')[0]}, here is your link to choose a new Kagoline password. It works once, for ${reset.hours} hours: ${reset.link}`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex h-9 items-center rounded-md bg-brand px-3.5 font-semibold text-ink hover:bg-brand-hover"
                    >
                      Send on WhatsApp
                    </a>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/** Who can use dispatch, and who is waiting to be let in. */
function Team({ onSignedOut }: { onSignedOut: SignedOut }) {
  const [team, setTeam] = useState<TeamMember[] | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState<string | null>(null)

  const fail = (e: Error) => {
    if (e instanceof ApiError && e.status === 401) onSignedOut('Your session has ended. Please sign in again.')
    else setError(e.message)
  }

  const load = useCallback(async () => {
    try {
      setTeam(await listTeam())
      setError('')
    } catch (e) {
      fail(e as Error)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const act = async (member: TeamMember, action: 'approve' | 'remove') => {
    if (action === 'remove') {
      const question = member.approved
        ? `Remove ${member.name}? They will be signed out and can no longer use dispatch.`
        : `Decline ${member.name}'s request for access?`
      if (!window.confirm(question)) return
    }
    setSaving(member.id)
    setError('')
    try {
      if (action === 'approve') await approveStaff(member.id)
      else await removeStaff(member.id)
    } catch (e) {
      fail(e as Error)
    } finally {
      setSaving(null)
      await load()
    }
  }

  const waiting = (team ?? []).filter((m) => !m.approved)
  const approved = (team ?? []).filter((m) => m.approved)

  const list = (members: TeamMember[]) => (
    <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
      {members.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
          <div className="min-w-0">
            <p className="font-medium break-words">
              {m.name} {m.isMe && <span className="text-sm font-normal text-muted">(you)</span>}
            </p>
            <p className="mt-0.5 text-sm break-words text-ink-2">{m.email}</p>
            <p className="mt-1 text-xs text-muted">
              {m.approved ? (m.approvedBy ? `Approved by ${m.approvedBy}` : 'Added by an administrator') : `Asked ${when(m.createdAt)}`}
            </p>
          </div>
          {!m.isMe && (
            <div className="flex gap-2">
              {!m.approved && (
                <button
                  onClick={() => act(m, 'approve')}
                  disabled={saving === m.id}
                  className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-ink hover:bg-brand-hover disabled:opacity-60"
                >
                  Approve
                </button>
              )}
              <button
                onClick={() => act(m, 'remove')}
                disabled={saving === m.id}
                className="h-9 rounded-md border border-line px-4 text-sm font-medium text-ink-2 hover:border-line-strong hover:text-ink disabled:opacity-60"
              >
                {m.approved ? 'Remove' : 'Decline'}
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Staff</h1>
          <p className="mt-1.5 text-sm text-muted">
            New staff ask for access from the sign-in page. Approve only people you know work here.
          </p>
        </div>
        <button
          onClick={load}
          aria-label="Refresh"
          className="grid size-10 shrink-0 place-items-center rounded-md border border-line bg-surface text-ink-2 hover:border-line-strong"
        >
          <RefreshCw className="size-4" />
        </button>
      </div>
      <div className="mt-6">
        <FormError message={error} />
      </div>
      {team === null ? (
        !error && <p className="py-20 text-center text-sm text-muted">Loading staff…</p>
      ) : (
        <div className="grid gap-8">
          <section>
            <h2 className="mb-3 text-base font-semibold">
              Waiting for approval <span className="ml-1 font-mono text-xs text-muted">{waiting.length}</span>
            </h2>
            {waiting.length ? list(waiting) : <p className="text-sm text-muted">Nobody is waiting.</p>}
          </section>
          <section>
            <h2 className="mb-3 text-base font-semibold">
              Can use dispatch <span className="ml-1 font-mono text-xs text-muted">{approved.length}</span>
            </h2>
            {list(approved)}
          </section>
        </div>
      )}
    </>
  )
}

function WorkList<T extends StaffRequest | StaffPartner>({ source, onSignedOut }: { source: Source<T>; onSignedOut: SignedOut }) {
  const [items, setItems] = useState<T[] | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<T['status'] | 'All'>(source.statuses[0])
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
      const list = await source.list()
      if (started !== changes.current) return
      setItems(list)
      setError('')
    } catch (e) {
      fail(e as Error)
    }
  }, [source, fail])

  useEffect(() => {
    load()
    const timer = window.setInterval(load, REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [load])

  const change = async (item: T, to: T['status']) => {
    changes.current++
    setSaving(item.ref)
    setError('')
    try {
      const updated = await source.setStatus(item.ref, item.status, to)
      setItems((list) => list && list.map((i) => (i.ref === updated.ref ? updated : i)))
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) await load()
      fail(e as Error)
    } finally {
      changes.current++
      setSaving(null)
    }
  }

  const words = search.trim().toLowerCase()
  const found = (items ?? []).filter((i) =>
    [i.ref, i.contactName, i.contactPhone, ...source.searchable(i)].some((v) => v.toLowerCase().includes(words))
  )
  const visible = found.filter((i) => filter === 'All' || i.status === filter)

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight capitalize sm:text-[28px]">{source.noun}</h1>
          <p className="mt-1.5 text-sm text-muted">{source.intro}</p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <label className="relative flex-1 sm:w-72">
            <Search className="absolute top-3 left-3 size-4 text-muted" />
            <input
              type="search"
              aria-label={`Search ${source.noun}`}
              placeholder={source.placeholder}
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
        {([...source.statuses, 'All'] as (T['status'] | 'All')[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={`border-b-2 px-3 py-2.5 text-sm whitespace-nowrap transition-colors duration-150 ease-out ${
              filter === f ? 'border-brand font-medium text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {f}{' '}
            <span className="ml-1 font-mono text-xs text-muted">
              {f === 'All' ? found.length : found.filter((i) => i.status === f).length}
            </span>
          </button>
        ))}
      </div>

      <FormError message={error} />

      {items === null ? (
        !error && <p className="py-20 text-center text-sm text-muted">Loading {source.noun}…</p>
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-center">
          <Inbox className="size-8 text-muted" />
          <p className="mt-3 text-sm text-muted">{words ? `No ${source.noun} match your search.` : 'Nothing here right now.'}</p>
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {visible.map((i) => (
            <Row
              key={i.ref}
              item={i}
              source={source}
              open={open === i.ref}
              saving={saving === i.ref}
              onToggle={() => setOpen((o) => (o === i.ref ? null : i.ref))}
              onChange={(to) => change(i, to)}
            />
          ))}
        </ul>
      )}
    </>
  )
}

function Row<T extends StaffRequest | StaffPartner>({
  item,
  source,
  open,
  saving,
  onToggle,
  onChange,
}: {
  item: T
  source: Source<T>
  open: boolean
  saving: boolean
  onToggle: () => void
  onChange: (to: T['status']) => void
}) {
  const details: Detail[] = [
    ...source.more(item),
    ['Last updated', item.updatedBy && item.updatedAt ? `${when(item.updatedAt)} by ${item.updatedBy}` : ''],
  ]
  return (
    <li>
      <div className="grid gap-3 p-4 sm:px-5 md:grid-cols-[minmax(0,1fr)_220px_150px_auto] md:items-center md:gap-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="min-w-0 font-medium break-words">{source.heading(item)}</span>
            <StatusPill status={item.status} />
          </div>
          <p className="mt-0.5 text-sm text-ink-2">{source.title(item)}</p>
          <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">
            <span className="font-mono">{item.ref}</span>
            <span>{source.detail(item)}</span>
            <span>Received {when(item.createdAt)}</span>
            {!!item.details.source && <span className="min-w-0 break-words">From {String(item.details.source)}</span>}
          </p>
        </div>
        <div className="min-w-0 text-sm">
          <p className="truncate font-medium">{item.contactName}</p>
          <a
            href={`tel:${item.contactPhone.replace(/[^\d+]/g, '')}`}
            className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-[13px] text-brand-text hover:text-brand-ink"
          >
            <Phone className="size-3.5" /> {item.contactPhone}
          </a>
        </div>
        <select
          aria-label={`Status of ${item.ref}`}
          className={inputClass}
          value={item.status}
          disabled={saving}
          onChange={(e) => onChange(e.target.value as T['status'])}
        >
          {source.statuses.map((s) => (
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
          {details
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="mt-0.5 break-words whitespace-pre-wrap">{value}</dd>
              </div>
            ))}
        </dl>
      )}
    </li>
  )
}

const REQUESTS: Source<StaffRequest> = {
  noun: 'requests',
  intro: 'New requests appear here automatically.',
  placeholder: 'Reference, name, phone or route',
  statuses: STATUSES,
  list: listStaffRequests,
  setStatus: setRequestStatus,
  heading: (r) => r.route,
  title: (r) => r.title,
  detail: (r) => r.detail,
  more: requestDetails,
  searchable: (r) => [r.route, r.title, String(r.details.company ?? ''), String(r.details.source ?? '')],
}

const PARTNERS: Source<StaffPartner> = {
  noun: 'partners',
  intro: 'Companies that applied to be listed.',
  placeholder: 'Reference, company, name or phone',
  statuses: PARTNER_STATUSES,
  list: listStaffPartners,
  setStatus: setPartnerStatus,
  heading: (p) => p.company,
  title: (p) => (p.type === 'trucking' ? 'Trucking & logistics' : 'Clearing & forwarding'),
  detail: (p) => {
    if (p.type === 'clearing') return p.details.signup ? 'Early access' : `Licence ${p.details.licenceNo}`
    const trucks = p.details.signup ? Number(p.details.count) : fleetOf(p).reduce((sum, t) => sum + t.count, 0)
    const count = `${trucks} ${trucks === 1 ? 'truck' : 'trucks'}`
    return p.details.signup ? `Early access, ${count}, ${loadOf(p)?.toLowerCase()}` : count
  },
  more: partnerDetails,
  searchable: (p) => [p.company, String(p.details.tin ?? ''), String(p.details.source ?? '')],
}

type Place = { country: string; city: string; address: string | null }

function requestDetails(r: StaffRequest): Detail[] {
  const d = r.details
  const text = (key: string) => (d[key] == null ? '' : String(d[key]))
  const yesNo = (key: string) => (d[key] ? 'Yes' : 'No')
  const place = (p: Place) => `${p.city}, ${p.country}${p.address ? ` (${p.address})` : ''}`
  const stops = (d.stops as Place[] | undefined) ?? []
  return [
    ['Company', text('company')],
    ['Pickup', d.origin ? place(d.origin as Place) : ''],
    ...stops.map((s, i): Detail => [stops.length > 1 ? `Drop-off ${i + 1}` : 'Drop-off', place(s)]),
    ['Cargo', text('goods')],
    ['Cargo weight', d.tons ? `${d.tons} tons` : ''],
    ['When', text('when')],
    ['Cargo value (USD)', text('cargoValueUsd')],
    ['Temperature', r.temp ?? ''],
    ['Clearing & forwarding wanted', 'withClearing' in d ? yesNo('withClearing') : ''],
    [d.service === 'import' ? 'Supplier' : 'Buyer', text('counterparty')],
    ['Declared value', d.declaredValue ? `${d.declaredValue} ${d.currency}` : ''],
    ['HS code', text('hsCode')],
    ['Also needs a reefer truck', 'needsTruck' in d ? yesNo('needsTruck') : ''],
    ['Notes', text('notes')],
    [
      'Customer rating',
      r.rating && (
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="flex items-center gap-1 font-medium">
            <Star className="size-4 fill-star text-star" /> {r.rating} of 5
          </span>
          {r.ratingTags.join(', ')}
          {r.ratingComment && <span className="w-full break-words">“{r.ratingComment}”</span>}
        </span>
      ),
    ],
  ]
}

function partnerDetails(p: StaffPartner): Detail[] {
  const d = p.details
  const list = (key: string) => ((d[key] as string[] | undefined) ?? []).join(', ')
  return [
    ['TIN', d.tin ? String(d.tin) : ''],
    ['Office address', d.address ? String(d.address) : ''],
    ['Trucks', d.count ? `${d.count}, ${loadOf(p)?.toLowerCase()}` : ''],
    ['Truck sizes', ((d.sizes as number[] | undefined) ?? []).map((t) => `${t}t`).join(', ')],
    ['Years operating reefers', d.years == null ? '' : String(d.years)],
    ['Customs agent licence no.', d.licenceNo ? String(d.licenceNo) : ''],
    ['Fleet', fleetOf(p).map((t) => `${t.count} × ${t.tons}t`).join(', ')],
    ['Equipment and cover', d.features ? list('features') || 'None selected' : ''],
    ['Border posts and ports', list('borders')],
    ['Countries', list('areas')],
  ]
}

function loadOf(p: StaffPartner) {
  const load = FLEET_LOADS.find((l) => l.id === p.details.load)
  return load?.id === 'both' ? 'Refrigerated and dry' : load?.label
}

function fleetOf(p: StaffPartner) {
  return (p.details.fleet as { tons: number; count: number }[] | undefined) ?? []
}

function when(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}
