import {
  BORDERS, CARGO_SERVICES, CARGO_TIMES, COMMODITIES, COUNTRIES, FLEET_LOADS, PARTNER_FEATURES, REGIONAL_PLACES, TRUCKS,
} from '../src/shared/reefer/data.ts'

/** A problem with what the customer sent. Its message is shown to them. */
export class InvalidInput extends Error {}

type Input = Record<string, unknown>

export type NewRequest = {
  type: 'quick' | 'trucks' | 'clearing'
  title: string
  route: string
  detail: string
  temp: string | null
  contactName: string
  contactPhone: string
  details: Input
}

export function parseRequest(body: unknown): NewRequest {
  const input = object(body, 'request')
  switch (input.type) {
    case 'quick':
      return quick(input)
    case 'trucks':
      return trucks(input)
    case 'clearing':
      return clearing(input)
    case 'cargo':
      return cargo(input)
    default:
      throw new InvalidInput('Unknown request type.')
  }
}

/** Which advert brought them. Only for our own use, so anything odd is dropped rather than refused. */
export function parseSource(body: unknown): string | undefined {
  const { source } = body as Input
  const clean = typeof source === 'string' ? source.replace(/[\x00-\x1f]/g, '').trim().slice(0, 200) : ''
  return clean || undefined
}

export function parseRating(body: unknown) {
  const input = object(body, 'rating')
  const tags = Array.isArray(input.tags) ? input.tags.slice(0, 10).map((t) => text(t, 'tag', 40)) : []
  return { stars: whole(input.stars, 'rating', 1, 5), tags, comment: optional(input.comment, 'comment', 1000) }
}

export function parseLogin(body: unknown) {
  const input = object(body, 'sign-in')
  const email = text(input.email, 'email', 200).toLowerCase()
  if (typeof input.password !== 'string' || !input.password || input.password.length > 200) {
    throw new InvalidInput('Enter the password.')
  }
  return { email, password: input.password }
}

export const MIN_STAFF_PASSWORD = 12
export const MIN_CUSTOMER_PASSWORD = 8

export function parseStaffSignup(body: unknown) {
  const input = object(body, 'sign-up')
  return {
    name: text(input.name, 'name', 120),
    email: email(input.email),
    password: newPassword(input.password, MIN_STAFF_PASSWORD),
  }
}

export function parseCustomerSignup(body: unknown) {
  const input = object(body, 'sign-up')
  const { contactName: name, contactPhone } = contact({ contactName: input.name, contactPhone: input.phone })
  return {
    name,
    phone: phoneKey(contactPhone),
    email: optional(input.email, 'email', 200) === null ? null : email(input.email),
    password: newPassword(input.password, MIN_CUSTOMER_PASSWORD),
  }
}

/** Customers sign in with their phone number or their email. */
export function parseCustomerLogin(body: unknown) {
  const input = object(body, 'sign-in')
  const who = parseWho(input.login)
  if (typeof input.password !== 'string' || !input.password || input.password.length > 200) {
    throw new InvalidInput('Enter the password.')
  }
  return { ...who, password: input.password }
}

/** Which customer forgot their password. */
export function parseForgot(body: unknown) {
  return parseWho(object(body, 'request').login)
}

export function parseReset(body: unknown) {
  const input = object(body, 'new password')
  const token = typeof input.token === 'string' ? input.token.trim() : ''
  if (!/^[\w-]{20,100}$/.test(token)) throw new InvalidInput('This link is not complete. Open it again from the message you were sent.')
  return { token, password: newPassword(input.password, MIN_CUSTOMER_PASSWORD) }
}

function parseWho(value: unknown): { email: string } | { phone: string } {
  const login = text(value, 'phone number or email', 200)
  return login.includes('@') ? { email: login.toLowerCase() } : { phone: phoneKey(login) }
}

/** One way of writing each number, so 0788 123 456 and +250 788 123 456 are the same person. */
export function phoneKey(phone: string): string {
  let digits = phone.replace(/\D/g, '')
  if (digits.startsWith('0')) digits = `250${digits.slice(1)}`
  return `+${digits}`
}

function email(value: unknown): string {
  const clean = text(value, 'email', 200).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new InvalidInput('Enter a valid email address.')
  return clean
}

function newPassword(value: unknown, min: number): string {
  if (typeof value !== 'string' || value.length < min) throw new InvalidInput(`Use at least ${min} characters for the password.`)
  if (value.length > 200) throw new InvalidInput('That password is too long.')
  return value
}

export function parseStatusChange(body: unknown, statuses: string[]) {
  const input = object(body, 'status')
  return { from: oneOf(input.from, statuses, 'status'), to: oneOf(input.to, statuses, 'status') }
}

export function parsePartner(body: unknown) {
  const input = object(body, 'application')
  const type = oneOf(input.type, ['trucking', 'clearing'], 'type of company')
  const company = text(input.company, 'company name', 200)
  if (input.signup === true) return { type, company, ...contact(input), details: signup(input, type) }
  const tin = text(input.tin, 'TIN', 30).replace(/\D/g, '')
  if (tin.length !== 9) throw new InvalidInput('The TIN must be 9 digits.')
  const address = text(input.address, 'office address', 300)
  const areas = someOf(input.areas, COUNTRIES.map((c) => c.name), 'Choose at least one country.')
  const shared = { tin, address, areas }
  if (type === 'clearing') {
    const details = {
      ...shared,
      licenceNo: text(input.licenceNo, 'customs agent licence number', 60),
      borders: someOf(input.borders, BORDERS, 'Choose at least one border post or port.'),
    }
    return { type, company, ...contact(input), details }
  }
  const chosen = object(input.fleet, 'fleet')
  const fleet = TRUCKS.map((t) => ({ tons: t.tons, count: whole(chosen[t.tons] ?? 0, 'number of trucks', 0, 500) })).filter(
    (t) => t.count > 0
  )
  if (!fleet.length) throw new InvalidInput('Add at least one truck to your fleet.')
  const details = {
    ...shared,
    years: whole(input.years, 'years operating reefers', 0, 100),
    fleet,
    features: Array.isArray(input.features) ? PARTNER_FEATURES.filter((f) => (input.features as unknown[]).includes(f)) : [],
  }
  return { type, company, ...contact(input), details }
}

/** The few details the advert page asks for. */
function signup(input: Input, type: string): Input {
  if (type === 'clearing') return { signup: true }
  const load = oneOf(input.load, FLEET_LOADS.map((l) => l.id), 'type of truck')
  const chosen = Array.isArray(input.sizes) ? input.sizes : []
  const sizes = TRUCKS.map((t) => t.tons).filter((tons) => chosen.includes(tons))
  if (!sizes.length) throw new InvalidInput('Choose at least one truck size.')
  return { signup: true, load, sizes, count: whole(input.count, 'number of trucks', 1, 500) }
}

/** The advert page's short form. Kept with the other requests, under the nearest type. */
function cargo(input: Input): NewRequest {
  const service = oneOf(input.service, CARGO_SERVICES.map((s) => s.id), 'service')
  const load = service === 'clearing' ? null : oneOf(input.load, ['reefer', 'dry'], 'type of truck')
  const goods = text(input.goods, 'cargo', 120)
  const from = text(input.from, 'pickup place', 120)
  const to = text(input.to, 'destination', 120)
  const when = oneOf(input.when, CARGO_TIMES, 'time')
  const tons = input.tons ?? null
  if (tons !== null && !(typeof tons === 'number' && tons > 0 && tons <= 5000)) {
    throw new InvalidInput('Enter the cargo weight in tons.')
  }
  const truck = load === 'dry' ? 'Dry truck' : 'Reefer truck'
  return {
    type: service === 'clearing' ? 'clearing' : 'quick',
    title: `${service === 'clearing' ? 'Customs clearing' : service === 'both' ? `${truck} + clearing` : truck} · ${goods}`,
    route: `${from} → ${to}`,
    detail: tons === null ? when : `${tons} tons, ${when.toLowerCase()}`,
    temp: null,
    ...contact(input),
    details: { service, load, goods, from, to, tons, when },
  }
}

function quick(input: Input): NewRequest {
  const routeType = oneOf(input.routeType, ['local', 'regional'], 'route type')
  const places = routeType === 'local' ? COUNTRIES[0].cities : REGIONAL_PLACES
  const from = oneOf(input.from, places, 'pickup place')
  const to = oneOf(input.to, places, 'destination')
  if (from === to) throw new InvalidInput('Pickup and destination must be different.')
  const commodity = commodityOf(input.commodity)
  const pickupDate = date(input.pickupDate, 'pickup date')
  const size = input.size === 'unsure' ? 'unsure' : truckSize(input.size)
  const count = whole(input.count, 'number of trucks', 1, 20)
  return {
    type: 'quick',
    title: `${count} × ${size === 'unsure' ? 'reefer (size to confirm)' : `${size}t reefer`} · ${commodity.label}`,
    route: `${from} → ${to}`,
    detail: `Pickup ${shortDate(pickupDate)}`,
    temp: commodity.temp,
    ...contact(input),
    details: {
      routeType, from, to, commodity: commodity.id, pickupDate, size, count,
      company: optional(input.company, 'company', 200),
    },
  }
}

function someOf(value: unknown, options: string[], message: string): string[] {
  const chosen = Array.isArray(value) ? options.filter((o) => value.includes(o)) : []
  if (!chosen.length || chosen.length !== new Set(value as unknown[]).size) throw new InvalidInput(message)
  return chosen
}

function trucks(input: Input): NewRequest {
  const routeType = oneOf(input.routeType, ['local', 'regional'], 'route type')
  const origin = place(input.origin, 'pickup')
  if (!Array.isArray(input.stops) || input.stops.length < 1 || input.stops.length > 3) {
    throw new InvalidInput('Add between one and three drop-offs.')
  }
  const stops = input.stops.map((s, i) => place(s, `drop-off ${i + 1}`))
  if (routeType === 'local' && [origin, ...stops].some((p) => p.country !== 'Rwanda')) {
    throw new InvalidInput('A local trip must stay inside Rwanda.')
  }
  const commodity = commodityOf(input.commodity)
  const tons = Number(input.tons)
  if (!(tons > 0 && tons <= 5000)) throw new InvalidInput('Enter the cargo weight in tons.')

  const chosen = object(input.trucks, 'trucks')
  const fleet = TRUCKS.map((t) => ({ tons: t.tons, count: whole(chosen[t.tons] ?? 0, 'number of trucks', 0, 20) })).filter(
    (t) => t.count > 0
  )
  const capacity = fleet.reduce((sum, t) => sum + t.tons * t.count, 0)
  if (capacity < tons) throw new InvalidInput('The selected trucks cannot carry all of the cargo.')

  const pickupDate = date(input.pickupDate, 'pickup date')
  const pickupWindow = text(input.pickupWindow, 'pickup window', 60)
  return {
    type: 'trucks',
    title: `${fleet.map((t) => `${t.count} × ${t.tons}t`).join(', ')} reefer · ${commodity.label}`,
    route: [origin, ...stops].map((p) => p.city).join(' → '),
    detail: `Pickup ${shortDate(pickupDate)}, ${pickupWindow}`,
    temp: commodity.temp,
    ...contact(input),
    details: {
      routeType, origin, stops, commodity: commodity.id, tons, trucks: fleet, pickupDate, pickupWindow,
      company: optional(input.company, 'company', 200),
      cargoValueUsd: optional(input.cargoValueUsd, 'cargo value', 40),
      notes: optional(input.notes, 'notes', 2000),
      withClearing: input.withClearing === true,
    },
  }
}

function clearing(input: Input): NewRequest {
  const service = oneOf(input.service, ['export', 'import', 'transit'], 'service')
  const border = oneOf(input.border, BORDERS, 'border post')
  const commodity = commodityOf(input.commodity)
  const arrivalDate = date(input.arrivalDate, 'arrival date')
  return {
    type: 'clearing',
    title: `${service[0].toUpperCase()}${service.slice(1)} clearance · ${commodity.label}`,
    route: border,
    detail: `Expected at border ${shortDate(arrivalDate)}`,
    temp: null,
    ...contact(input),
    details: {
      service, border, commodity: commodity.id, arrivalDate,
      counterparty: text(input.counterparty, service === 'import' ? 'supplier' : 'buyer', 200),
      company: optional(input.company, 'company', 200),
      hsCode: optional(input.hsCode, 'HS code', 20),
      declaredValue: text(input.declaredValue, 'declared value', 40),
      currency: oneOf(input.currency, ['USD', 'RWF', 'KES', 'UGX', 'TZS'], 'currency'),
      needsTruck: input.needsTruck === true,
    },
  }
}

function contact(input: Input) {
  const contactName = text(input.contactName, 'contact name', 120)
  const contactPhone = text(input.contactPhone, 'phone number', 30)
  const digits = contactPhone.replace(/\D/g, '').length
  if (!/^\+?[\d\s()-]+$/.test(contactPhone) || digits < 9 || digits > 15) {
    throw new InvalidInput('Enter a valid phone number.')
  }
  return { contactName, contactPhone }
}

function place(value: unknown, name: string) {
  const input = object(value, name)
  const country = COUNTRIES.find((c) => c.name === input.country)
  if (!country) throw new InvalidInput(`Choose a ${name} country.`)
  return {
    country: country.name,
    city: oneOf(input.city, country.cities, `${name} city`),
    address: optional(input.address, `${name} address`, 300),
  }
}

function commodityOf(value: unknown) {
  const found = COMMODITIES.find((c) => c.id === value)
  if (!found) throw new InvalidInput('Choose what you are moving.')
  return found
}

function truckSize(value: unknown) {
  const found = TRUCKS.find((t) => t.tons === value)
  if (!found) throw new InvalidInput('Choose a truck size.')
  return found.tons
}

function object(value: unknown, name: string): Input {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new InvalidInput(`The ${name} is missing.`)
  return value as Input
}

function text(value: unknown, name: string, max: number): string {
  const clean = typeof value === 'string' ? value.trim() : ''
  if (!clean) throw new InvalidInput(`Enter the ${name}.`)
  if (clean.length > max) throw new InvalidInput(`The ${name} is too long.`)
  if (clean.includes('\0')) throw new InvalidInput(`The ${name} contains an invalid character.`)
  return clean
}

function optional(value: unknown, name: string, max: number): string | null {
  return value === undefined || value === null || (typeof value === 'string' && !value.trim()) ? null : text(value, name, max)
}

function whole(value: unknown, name: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new InvalidInput(`The ${name} must be between ${min} and ${max}.`)
  }
  return value
}

function oneOf(value: unknown, options: string[], name: string): string {
  if (typeof value !== 'string' || !options.includes(value)) throw new InvalidInput(`Choose a valid ${name}.`)
  return value
}

function date(value: unknown, name: string): string {
  const day = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null
  if (!day || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== value) {
    throw new InvalidInput(`Enter a valid ${name}.`)
  }
  // A day's slack, as "today" depends on the customer's time zone.
  if (day.getTime() < Date.now() - 2 * 24 * 60 * 60 * 1000) throw new InvalidInput(`The ${name} is in the past.`)
  return value as string
}

function shortDate(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}
