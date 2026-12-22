import type {
  CargoService, FleetLoad, Load, PartnerStatus, RequestStatus, ServiceRequest, StaffPartner, StaffRequest,
} from './shared/reefer/data'
import { visitSource } from './source'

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
  company: string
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
  company: string
  hsCode: string
  declaredValue: string
  currency: string
  needsTruck: boolean
}

/** The short form adverts open. */
export type CargoInput = Contact & {
  type: 'cargo'
  service: CargoService
  load?: Load
  from: string
  to: string
  goods: string
  tons?: number
  when: string
}

export type RequestInput = QuickInput | TrucksInput | ClearingInput
export type RatingInput = { stars: number; tags: string[]; comment: string }

export type PartnerInput = Contact & { company: string; tin: string; address: string; areas: string[] } & (
    | { type: 'trucking'; years: number; fleet: Record<number, number>; features: string[] }
    | { type: 'clearing'; licenceNo: string; borders: string[] }
  )

/** The short form adverts open. */
export type PartnerSignup = Contact & { signup: true; company: string } & (
    | { type: 'trucking'; load: FleetLoad; sizes: number[]; count: number }
    | { type: 'clearing' }
  )

/** Sent with every form: what the hidden `SpamTrap` field holds, and which advert brought the visitor. */
const extras = () => ({
  trap: document.querySelector<HTMLInputElement>('input[name="trap"]')?.value,
  source: visitSource(),
})

export const listRequests = () => call<ServiceRequest[]>('/api/requests')
export const createRequest = (input: RequestInput) =>
  call<ServiceRequest>('/api/requests', 'POST', { ...input, ...extras() })
export const createCargoLead = (input: CargoInput) =>
  call<ServiceRequest>('/api/requests', 'POST', { ...input, ...extras() })
export const createPartner = (input: PartnerInput | PartnerSignup) =>
  call<{ ref: string }>('/api/partners', 'POST', { ...input, ...extras() })
export const rateRequest = (ref: string, input: RatingInput) =>
  call<ServiceRequest>(`/api/requests/${encodeURIComponent(ref)}/rating`, 'PUT', input)

export type Customer = { name: string; phone: string; email: string | null }
export const currentCustomer = () => call<Customer>('/api/account/me')
export const customerSignup = (input: { name: string; phone: string; email: string; password: string }) =>
  call<Customer>('/api/account/signup', 'POST', { ...input, ...extras() })
export const customerLogin = (login: string, password: string) =>
  call<Customer>('/api/account/login', 'POST', { login, password })
export const customerLogout = () => call('/api/account/logout', 'POST')
export const customerForgot = (login: string) => call<{ message: string }>('/api/account/forgot', 'POST', { login })
export const customerReset = (token: string, password: string) =>
  call<Customer>('/api/account/reset', 'POST', { token, password })

export type StaffCustomer = { id: string; name: string; phone: string; email: string | null; createdAt: string; requests: number }
export const listCustomers = () => call<StaffCustomer[]>('/api/staff/customers')
export const customerResetLink = (id: string) =>
  call<{ link: string; hours: number }>(`/api/staff/customers/${encodeURIComponent(id)}/reset`, 'POST')

export type TeamMember = { id: string; name: string; email: string; createdAt: string; approved: boolean; approvedBy?: string; isMe: boolean }
export const staffSignup = (input: { name: string; email: string; password: string }) =>
  call('/api/staff/signup', 'POST', { ...input, trap: extras().trap })
export const listTeam = () => call<TeamMember[]>('/api/staff/team')
export const approveStaff = (id: string) => call<TeamMember>(`/api/staff/team/${encodeURIComponent(id)}/approve`, 'POST')
export const removeStaff = (id: string) => call(`/api/staff/team/${encodeURIComponent(id)}`, 'DELETE')

export const currentStaff = () => call<{ name: string }>('/api/staff/me')
export const staffLogin = (email: string, password: string) =>
  call<{ name: string }>('/api/staff/login', 'POST', { email, password })
export const staffLogout = () => call('/api/staff/logout', 'POST')
export const listStaffRequests = () => call<StaffRequest[]>('/api/staff/requests')
export const setRequestStatus = (ref: string, from: RequestStatus, to: RequestStatus) =>
  call<StaffRequest>(`/api/staff/requests/${encodeURIComponent(ref)}/status`, 'PUT', { from, to })

export const listStaffPartners = () => call<StaffPartner[]>('/api/staff/partners')
export const setPartnerStatus = (ref: string, from: PartnerStatus, to: PartnerStatus) =>
  call<StaffPartner>(`/api/staff/partners/${encodeURIComponent(ref)}/status`, 'PUT', { from, to })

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
