import React from 'react'

/** A K that is also half a snowflake. The same drawing is in public/favicon.svg. */
export function LogoMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect width="32" height="32" rx="7" className="fill-frost" />
      <path
        d="M9.5 6v20M9.5 16l12.5-10.4M9.5 16l12.5 10.4M16.4 10.3V5.4M16.4 10.3h6M16.4 21.7v4.9M16.4 21.7h6"
        fill="none"
        stroke="#fff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** `light` is for dark backgrounds. `compact` leaves only the mark on phones. */
export function Logo({ light, compact }: { light?: boolean; compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span
        className={`text-lg font-semibold tracking-tight whitespace-nowrap ${light ? 'text-white' : 'text-ink'} ${
          compact ? 'sr-only sm:not-sr-only' : ''
        }`}
      >
        Kago<span className={light ? 'text-frost-light' : 'text-frost'}>line</span>
      </span>
    </span>
  )
}
