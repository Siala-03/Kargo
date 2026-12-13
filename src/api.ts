import type { RequestStatus, ServiceRequest, StaffRequest } from './shared/reefer/data'

type Contact = { contactName: string; contactPhone: string }
type Place = { country: string; city: string; address?: string }

export type QuickInput = Contact & {
  type: 'quick'
  routeType: string
  from: string
  to: string
  commodity: string
  pickupDate: string
  size: number | 'unsure'
  count: number
  company: string
}

export type TrucksInput = Contact & {
  type: 'trucks'
  routeType: string
  origin: Place
  stops: Place[]
  commodity: string
  tons: number
  trucks: Record<number, number>
  pickupDate: string
  pickupWindow: string
  cargoValueUsd: string
  notes: string
  withClearing: boolean
}

export type ClearingInput = Contact & {
  type: 'clearing'
  service: string
  border: string
  commodity: string
  arrivalDate: string
  counterparty: string
  hsCode: string
  declaredValue: string
  currency: string
  needsTruck: boolean
}

export type RequestInput = QuickInput | TrucksInput | ClearingInput
export type RatingInput = { stars: number; tags: string[]; comment: string }

export const listRequests = () => call<ServiceRequest[]>('/api/requests')
export const createRequest = (input: RequestInput) =>
  call<ServiceRequest>('/api/requests', 'POST', {
    ...input,
    trap: document.querySelector<HTMLInputElement>('input[name="trap"]')?.value,
  })
export const rateRequest = (ref: string, input: RatingInput) =>
  call<ServiceRequest>(`/api/requests/${encodeURIComponent(ref)}/rating`, 'PUT', input)

export const currentStaff = () => call<{ name: string }>('/api/staff/me')
export const staffLogin = (email: string, password: string) =>
  call<{ name: string }>('/api/staff/login', 'POST', { email, password })
export const staffLogout = () => call('/api/staff/logout', 'POST')
export const listStaffRequests = () => call<StaffRequest[]>('/api/staff/requests')
export const setRequestStatus = (ref: string, from: RequestStatus, to: RequestStatus) =>
  call<StaffRequest>(`/api/staff/requests/${encodeURIComponent(ref)}/status`, 'PUT', { from, to })

/** Carries the HTTP status, or 0 when the server could not be reached. */
export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let data: unknown
  let ok = false
  let status = 0
  try {
    const res = await fetch(path, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
    ok = res.ok
    status = res.status
    data = await res.json()
  } catch {
    throw new ApiError('We could not reach the server. Please try again.', 0)
  }
  if (!ok) throw new ApiError((data as { error?: string }).error ?? 'Something went wrong. Please try again.', status)
  return data as T
}

/** A day as a date input wants it, in the visitor's own time zone. */
export function dayFromNow(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}
