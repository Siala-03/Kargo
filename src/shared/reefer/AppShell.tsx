import React from 'react'
import { Truck, FileCheck2, ListChecks } from 'lucide-react'

import { AccountButton } from './Account'
import { ADDRESS, PHONE } from './data'
import { Logo } from './Logo'

export type NavKey = 'home' | 'trucks' | 'clearing' | 'requests'

type Props = {
  active: NavKey
  onNavigate?: (key: NavKey) => void
  children: React.ReactNode
  requestCount?: number
}

export function AppShell({ active, onNavigate, children, requestCount }: Props) {
  return (
    <div className="flex h-screen flex-col bg-page text-ink lg:flex-row">
      <aside className="flex shrink-0 flex-col bg-nav text-white lg:w-64">
        <div className="flex items-center justify-between gap-2 pr-3">
          <button onClick={() => onNavigate?.('home')} className="px-4 py-3 lg:px-5 lg:py-5">
            <Logo light />
          </button>
          <AccountButton light />
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-3 lg:pb-0">
          {NAV.map((item) => {
            const isActive = item.key === active
            return (
              <button
                key={item.key}
                onClick={() => onNavigate?.(item.key)}
                className={`flex shrink-0 items-center gap-3 rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors duration-150 ease-out ${
                  isActive ? 'bg-nav-2 font-medium text-white' : 'text-white/65 hover:bg-white/5 hover:text-white'
                }`}
              >
                <item.icon className="size-4" />
                {item.label}
                {item.key === 'requests' && !!requestCount && (
                  <span className="ml-auto rounded bg-white/10 px-1.5 font-mono text-[11px] text-white/80">{requestCount}</span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="mt-auto hidden border-t border-white/10 p-4 lg:block">
          <div className="rounded-md bg-nav-2 p-3 text-xs leading-relaxed text-white/70">
            Dispatch desk
            <div className="mt-0.5 font-mono text-[13px] text-white">{PHONE}</div>
            <div className="mt-1.5">{ADDRESS}</div>
          </div>
          <a href="/dispatch" className="mt-3 block px-1 text-xs text-white/50 hover:text-white">
            Staff sign in
          </a>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  )
}

const NAV: { key: NavKey; label: string; icon: typeof Truck }[] = [
  { key: 'trucks', label: 'Request trucks', icon: Truck },
  { key: 'clearing', label: 'Clearing & forwarding', icon: FileCheck2 },
  { key: 'requests', label: 'My requests', icon: ListChecks },
]
