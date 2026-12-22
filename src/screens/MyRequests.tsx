import React, { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Star, Truck, FileCheck2, CheckCircle2, Plus, Thermometer, Inbox } from 'lucide-react'

import { useAccount } from '../shared/reefer/Account'
import { AppShell, NavKey } from '../shared/reefer/AppShell'
import { FormError } from '../shared/reefer/Field'
import type { RatingInput } from '../api'
import type { ServiceRequest } from '../shared/reefer/data'
import { StatusPill } from '../shared/reefer/StatusPill'

type Props = {
  /** Null until they have loaded. */
  requests?: ServiceRequest[] | null
  loadError?: string
  /** The request just sent, to confirm it. */
  submitted?: ServiceRequest | null
  onRetry?: () => void
  onRate?: (ref: string, rating: RatingInput) => Promise<void>
  onNavigate?: (key: NavKey) => void
}

export default function MyRequests({ requests = [], loadError, submitted, onRetry, onRate, onNavigate }: Props) {
  const [filter, setFilter] = useState<Filter>('All')
  const [open, setOpen] = useState<string | null>(null)
  const account = useAccount()

  const items = requests ?? []
  const visible = items.filter((r) =>
    filter === 'All' ? true : filter === 'Active' ? r.status !== 'Delivered' : r.status === 'Delivered'
  )
  const toRate = items.filter((r) => r.status === 'Delivered' && !r.rating).length

  return (
    <AppShell active="requests" onNavigate={onNavigate} requestCount={items.length}>
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-10">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">My requests</h1>
            <p className="mt-1.5 text-sm text-muted">
              {toRate > 0 ? `${toRate} delivered trip${toRate > 1 ? 's' : ''} waiting for your rating.` : 'Track trucks and clearance in one place.'}
            </p>
          </div>
          <button
            onClick={() => onNavigate?.('trucks')}
            className="flex h-10 items-center gap-2 rounded-md bg-brand px-4 text-sm font-semibold whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:bg-brand-hover"
          >
            <Plus className="size-4" /> New request
          </button>
        </header>

        {submitted && (
          <div className="mb-6 flex items-start gap-3 rounded-lg border border-ok/25 bg-ok-soft p-4 text-sm">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok" />
            <div>
              <p className="font-medium text-ink">
                {submitted.kind === 'Clearing' ? `Clearance request ${submitted.ref} sent` : `Request ${submitted.ref} sent to dispatch`}
              </p>
              <p className="mt-0.5 text-ink-2">
                {submitted.kind === 'Clearing'
                  ? 'An agent will contact you about any documents still needed.'
                  : 'We will call your contact with truck plates and a quote.'}
              </p>
            </div>
          </div>
        )}

        {account?.customer === null && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4 text-sm">
            <p className="text-ink-2">These requests are saved on this phone or computer only. Create an account to see them anywhere.</p>
            <div className="flex gap-2">
              <button
                onClick={() => account.open('signin')}
                className="h-9 rounded-md border border-line px-3.5 font-medium whitespace-nowrap hover:border-line-strong"
              >
                Sign in
              </button>
              <button
                onClick={() => account.open('signup')}
                className="h-9 rounded-md bg-brand px-3.5 font-semibold whitespace-nowrap text-ink hover:bg-brand-hover"
              >
                Create account
              </button>
            </div>
          </div>
        )}

        <div className="mb-4 flex gap-1 border-b border-line">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`-mb-px border-b-2 px-3 py-2.5 text-sm transition-colors duration-150 ease-out ${
                filter === f ? 'border-brand font-medium text-ink' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {loadError ? (
          <div role="alert" className="rounded-md bg-danger-soft px-4 py-3 text-sm text-danger">
            {loadError}{' '}
            <button onClick={onRetry} className="font-medium underline">
              Try again
            </button>
          </div>
        ) : requests === null ? (
          <p className="py-20 text-center text-sm text-muted">Loading your requests…</p>
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center py-20 text-center">
            <Inbox className="size-8 text-muted" />
            <p className="mt-3 font-medium">No requests yet</p>
            <p className="mt-1 max-w-xs text-sm text-muted">Your truck bookings and clearance jobs will show here.</p>
            <button
              onClick={() => onNavigate?.('trucks')}
              className="mt-5 text-sm font-medium text-brand-text hover:text-brand-ink"
            >
              Request your first truck
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {visible.map((r) => (
              <RequestRow
                key={r.ref}
                request={r}
                open={open === r.ref}
                onToggle={() => setOpen((o) => (o === r.ref ? null : r.ref))}
                onRate={async (rating) => {
                  await onRate?.(r.ref, rating)
                  setOpen(null)
                }}
              />
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  )
}

type Filter = 'All' | 'Active' | 'Delivered'
const FILTERS: Filter[] = ['All', 'Active', 'Delivered']

function RequestRow({
  request: r,
  open,
  onToggle,
  onRate,
}: {
  request: ServiceRequest
  open: boolean
  onToggle: () => void
  onRate: (rating: RatingInput) => Promise<void>
}) {
  const { rating } = r
  const Icon = r.kind === 'Reefer' ? Truck : FileCheck2
  const canRate = r.status === 'Delivered' && !rating
  return (
    <li>
      <div className="grid gap-3 p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:px-5">
        <span className="hidden size-10 place-items-center rounded-md bg-sunken text-ink-2 sm:grid">
          <Icon className="size-4.5" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium text-ink">{r.route}</span>
            <StatusPill status={r.status} />
          </div>
          <p className="mt-0.5 text-sm text-ink-2">{r.title}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span className="font-mono">{r.ref}</span>
            <span>{r.detail}</span>
            {r.temp && (
              <span className="flex items-center gap-1 font-mono">
                <Thermometer className="size-3" />
                {r.temp}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center sm:justify-end">
          {rating ? (
            <Stars value={rating} size="sm" />
          ) : canRate ? (
            <button
              onClick={onToggle}
              className={`h-9 rounded-md border px-3.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 ease-out ${
                open ? 'border-line bg-sunken text-ink' : 'border-brand text-brand-text hover:bg-brand-soft'
              }`}
            >
              {open ? 'Close' : 'Rate this trip'}
            </button>
          ) : (
            <span className="text-xs text-muted">Requested {r.date}</span>
          )}
        </div>
      </div>
      <AnimatePresence initial={false}>{open && canRate && <RatingPanel onSubmit={onRate} />}</AnimatePresence>
    </li>
  )
}

function RatingPanel({ onSubmit }: { onSubmit: (rating: RatingInput) => Promise<void> }) {
  const reduce = useReducedMotion()
  const [stars, setStars] = useState(0)
  const [hover, setHover] = useState(0)
  const [tags, setTags] = useState<string[]>([])
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const submit = async () => {
    setSaving(true)
    setError('')
    try {
      await onSubmit({ stars, tags, comment })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }
  const shown = hover || stars
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
      className="border-t border-line bg-sunken/60 px-4 py-5 sm:px-5 sm:pl-[76px]"
    >
      <p className="text-sm font-medium text-ink">How was this trip?</p>
      <div className="mt-2 flex items-center gap-3">
        <div className="flex" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              onMouseEnter={() => setHover(n)}
              onClick={() => setStars(n)}
              className="p-0.5"
              aria-label={`${n} star${n > 1 ? 's' : ''}`}
            >
              <Star
                className={`size-7 transition-colors duration-100 ease-out ${
                  n <= shown ? 'fill-star text-star' : 'text-line-strong'
                }`}
              />
            </button>
          ))}
        </div>
        <span className="text-sm text-muted">{LABELS[shown] ?? ''}</span>
      </div>

      <p className="mt-5 text-[13px] font-medium text-ink-2">What went well?</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {TAGS.map((t) => {
          const on = tags.includes(t)
          return (
            <button
              key={t}
              onClick={() => setTags((x) => (on ? x.filter((y) => y !== t) : [...x, t]))}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors duration-150 ease-out ${
                on ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line bg-surface text-ink-2 hover:border-line-strong'
              }`}
            >
              {t}
            </button>
          )
        })}
      </div>

      <textarea
        rows={2}
        maxLength={1000}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Anything we should know? (optional)"
        className="mt-4 w-full max-w-xl rounded-md border border-line bg-surface px-3 py-2.5 text-sm outline-none transition-[border-color,box-shadow] duration-150 ease-out placeholder:text-muted/70 focus:border-brand-text focus:ring-3 focus:ring-brand/15"
      />
      <div className="mt-3">
        <FormError message={error} />
        <button
          disabled={!stars || saving}
          onClick={submit}
          className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-brand-hover disabled:opacity-50"
        >
          Submit rating
        </button>
      </div>
    </motion.div>
  )
}

const LABELS: Record<number, string> = { 1: 'Poor', 2: 'Fair', 3: 'Good', 4: 'Very good', 5: 'Excellent' }
const TAGS = ['On time', 'Temperature held', 'Professional driver', 'Clear updates', 'Clean truck', 'Smooth border']

function Stars({ value, size }: { value: number; size: 'sm' }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`Rated ${value} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`${size === 'sm' ? 'size-4' : 'size-6'} ${n <= value ? 'fill-star text-star' : 'text-line-strong'}`} />
      ))}
    </span>
  )
}

