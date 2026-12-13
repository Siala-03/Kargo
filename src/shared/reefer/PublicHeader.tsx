import React from 'react'
import { Snowflake } from 'lucide-react'

import { BRAND } from './data'

type Props = {
  onHome?: () => void
  onPartner?: () => void
  onSignIn?: () => void
  current?: 'request' | 'partner'
}

export function PublicHeader({ onHome, onPartner, onSignIn, current = 'request' }: Props) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
        <button onClick={onHome} className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-md bg-frost text-white">
            <Snowflake className="size-4.5" strokeWidth={2.2} />
          </span>
          <span className="hidden text-[15px] font-semibold tracking-tight whitespace-nowrap text-ink sm:inline">{BRAND}</span>
        </button>
        <nav className="flex items-center gap-1 sm:gap-2">
          <button
            onClick={current === 'partner' ? onHome : onPartner}
            className="rounded-md px-3 py-2 text-sm whitespace-nowrap text-ink-2 transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink"
          >
            {current === 'partner' ? 'Request a truck' : 'List your company'}
          </button>
          <button
            onClick={onSignIn}
            className="h-9 rounded-md border border-line px-3.5 text-sm font-medium whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:border-line-strong"
          >
            Sign in
          </button>
        </nav>
      </div>
    </header>
  )
}
