import React from 'react'

import { AccountButton } from './Account'
import { Logo } from './Logo'

type Props = {
  onHome?: () => void
  onPartner?: () => void
  onRequests?: () => void
  current?: 'request' | 'partner'
}

export function PublicHeader({ onHome, onPartner, onRequests, current = 'request' }: Props) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
        <button onClick={onHome}>
          <Logo compact />
        </button>
        <nav className="flex items-center gap-1 sm:gap-2">
          <button
            onClick={current === 'partner' ? onHome : onPartner}
            className="rounded-md px-3 py-2 text-sm whitespace-nowrap text-ink-2 transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink"
          >
            {current === 'partner' ? 'Request a truck' : 'List your company'}
          </button>
          <button
            onClick={onRequests}
            className="h-9 rounded-md border border-line px-3.5 text-sm font-medium whitespace-nowrap text-ink transition-colors duration-150 ease-out hover:border-line-strong"
          >
            My requests
          </button>
          <AccountButton />
        </nav>
      </div>
    </header>
  )
}
