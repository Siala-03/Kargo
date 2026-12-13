import React from 'react'

/**
 * A reefer truck whose box carries a K that is also half a snowflake. The same
 * drawing is in public/logo-truck.svg. The browser tab uses the box alone, as
 * the truck is too fine at that size.
 */
function TruckMark({ light }: { light?: boolean }) {
  const wheel = light ? 'fill-brand' : 'fill-ink'
  return (
    <svg viewBox="0 0 45 32" className="h-8 w-[45px] shrink-0" aria-hidden="true">
      <path
        className={light ? 'fill-white' : 'fill-ink'}
        d="M5 0h19a5 5 0 0 1 5 5v21H14a5.4 5.4 0 0 0-10 0h-1a3 3 0 0 1-3-3V5a5 5 0 0 1 5-5z"
      />
      <path
        className="fill-brand"
        fillRule="evenodd"
        d="M31 8h6.6a3 3 0 0 1 2.6 1.5l4.1 6.9a5 5 0 0 1 .7 2.5V23a3 3 0 0 1-3 3a5.4 5.4 0 0 0-10 0h-1zM34 11v5.5h6.6l-2.9-4.9a1.2 1.2 0 0 0-1-.6z"
      />
      <path
        transform="translate(2 .5) scale(.78)"
        d="M9.5 6v20M9.5 16l12.5-10.4M9.5 16l12.5 10.4M16.4 10.3V5.4M16.4 10.3h6M16.4 21.7v4.9M16.4 21.7h6"
        fill="none"
        className={light ? 'stroke-ink' : 'stroke-white'}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle className={wheel} cx="9" cy="28" r="3.9" />
      <circle className={wheel} cx="37" cy="28" r="3.9" />
    </svg>
  )
}

/** `light` is for dark backgrounds. `compact` leaves only the truck on phones. */
export function Logo({ light, compact }: { light?: boolean; compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <TruckMark light={light} />
      <span
        className={`text-lg font-semibold tracking-tight whitespace-nowrap ${light ? 'text-white' : 'text-ink'} ${
          compact ? 'sr-only sm:not-sr-only' : ''
        }`}
      >
        Kago<span className={light ? 'text-brand' : 'text-brand-text'}>line</span>
      </span>
    </span>
  )
}
