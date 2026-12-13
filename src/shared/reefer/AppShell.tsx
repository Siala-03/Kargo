import React from 'react'
import { Truck, FileCheck2, ListChecks, Snowflake } from 'lucide-react'

import { BRAND } from './data'

export type NavKey = 'trucks' | 'clearing' | 'requests' | 'profile'

type Props = {
  active: NavKey
  onNavigate?: (key: NavKey) => void
  children: React.ReactNode
  company?: string
  requestCount?: number
}

export function AppShell({ active, onNavigate, children, company = 'Inyange Fresh Ltd', requestCount }: Props) {
  return (
    <div className="flex h-screen flex-col bg-page text-ink lg:flex-row">
      <aside className="flex shrink-0 flex-col bg-nav text-white lg:w-64">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:px-5 lg:py-5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-md bg-frost">
              <Snowflake className="size-4.5" strokeWidth={2.2} />
            </span>
            <span className="text-[15px] font-semibold tracking-tight whitespace-nowrap">{BRAND}</span>
          </div>
          <button
            onClick={() => onNavigate?.('profile')}
            className="grid size-8 place-items-center rounded-full bg-nav-2 text-xs font-semibold lg:hidden"
            aria-label="Profile"
          >
            {initials(company)}
          </button>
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
          <div className="mb-4 rounded-md bg-nav-2 p-3 text-xs leading-relaxed text-white/70">
            Dispatch desk, 24/7
            <div className="mt-0.5 font-mono text-[13px] text-white">+250 788 300 400</div>
          </div>
          <button
            onClick={() => onNavigate?.('profile')}
            className={`flex w-full items-center gap-3 rounded-md p-1.5 text-left transition-colors duration-150 ease-out hover:bg-white/5 ${
              active === 'profile' ? 'bg-white/5' : ''
            }`}
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-frost text-xs font-semibold">
              {initials(company)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{company}</span>
              <span className="block text-xs text-white/55">Company profile</span>
            </span>
          </button>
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

function initials(name: string) {
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}
