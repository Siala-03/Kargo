import React from 'react'

export function Field({
  label,
  hint,
  optional,
  children,
  className = '',
}: {
  label: string
  hint?: string
  optional?: boolean
  children: React.ReactNode
  className?: string
}) {
  return (
    <label className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <span className="flex items-baseline gap-2 text-[13px] font-medium text-ink-2">
        {label}
        {optional && <span className="text-xs font-normal text-muted">Optional</span>}
      </span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  )
}

/** Papers to have ready. Nothing is uploaded here. */
export function DocList({ docs }: { docs: { label: string; hint?: string; optional?: boolean }[] }) {
  return (
    <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
      {docs.map((d) => (
        <li key={d.label} className="px-4 py-3">
          <p className="text-sm font-medium text-ink">
            {d.label}
            {d.optional && <span className="ml-2 text-xs font-normal text-muted">Optional</span>}
          </p>
          {d.hint && <p className="text-xs text-muted">{d.hint}</p>}
        </li>
      ))}
    </ul>
  )
}

/** A field only spam programs fill in. The forms in `api.ts` send it along. */
export function SpamTrap() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
      <input name="trap" tabIndex={-1} autoComplete="off" />
    </div>
  )
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p role="alert" className="mb-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
      {message}
    </p>
  )
}

export const inputClass =
  'h-10 w-full min-w-0 rounded-md border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted/70 outline-none transition-[border-color,box-shadow] duration-150 ease-out focus:border-brand-text focus:ring-3 focus:ring-brand/15'

export function Section({
  title,
  description,
  children,
  aside,
}: {
  title: string
  description?: string
  children: React.ReactNode
  aside?: React.ReactNode
}) {
  return (
    <section className="border-t border-line py-7 first:border-t-0 first:pt-0">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  )
}
