import React from 'react'

import type { PartnerStatus, RequestStatus } from './data'

type Status = RequestStatus | PartnerStatus

export function StatusPill({ status }: { status: Status }) {
  const styles: Record<Status, string> = {
    New: 'bg-warn-soft text-warn',
    Contacted: 'bg-ice-soft text-ice-ink',
    Approved: 'bg-ok-soft text-ok',
    Declined: 'bg-sunken text-ink-2',
    Pending: 'bg-warn-soft text-warn',
    Confirmed: 'bg-ice-soft text-ice-ink',
    'In transit': 'bg-ink text-white',
    Delivered: 'bg-ok-soft text-ok',
  }
  return <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${styles[status]}`}>{status}</span>
}
