import React from 'react'

import type { RequestStatus } from './data'

export function StatusPill({ status }: { status: RequestStatus }) {
  const styles: Record<RequestStatus, string> = {
    Pending: 'bg-warn-soft text-warn',
    Confirmed: 'bg-ice-soft text-ice-ink',
    'In transit': 'bg-ink text-white',
    Delivered: 'bg-ok-soft text-ok',
  }
  return <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${styles[status]}`}>{status}</span>
}
