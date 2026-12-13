import type { Context } from 'hono'

import type { PartnerStatus, RequestStatus, ServiceRequest, StaffPartner, StaffRequest } from '../src/shared/reefer/data.ts'
import { InvalidInput } from './validate.ts'

export const COLUMNS = 'ref, type, title, route, detail, temp, status, rating, created_at'
export const STAFF_COLUMNS = `${COLUMNS}, contact_name, contact_phone, details, rating_tags, rating_comment, updated_by, updated_at`

export const PARTNER_COLUMNS =
  'ref, type, status, company, contact_name, contact_phone, details, created_at, updated_by, updated_at'

export function toStaffPartner(row: Record<string, unknown>): StaffPartner {
  return {
    ref: String(row.ref),
    type: row.type as StaffPartner['type'],
    status: row.status as PartnerStatus,
    company: String(row.company),
    contactName: String(row.contact_name),
    contactPhone: String(row.contact_phone),
    details: row.details as Record<string, unknown>,
    createdAt: new Date(row.created_at as string | Date).toISOString(),
    updatedBy: (row.updated_by as string) ?? undefined,
    updatedAt: row.updated_at == null ? undefined : new Date(row.updated_at as string | Date).toISOString(),
  }
}

/** Requiring JSON also stops other sites posting here with a plain form. */
export async function readJson(c: Context): Promise<unknown> {
  if (!c.req.header('content-type')?.startsWith('application/json')) throw new InvalidInput('Send JSON.')
  try {
    return await c.req.json()
  } catch (error) {
    if (error instanceof SyntaxError) throw new InvalidInput('Send valid JSON.')
    throw error
  }
}

export function toServiceRequest(row: Record<string, unknown>): ServiceRequest {
  return {
    ref: String(row.ref),
    kind: row.type === 'clearing' ? 'Clearing' : 'Reefer',
    title: String(row.title),
    route: String(row.route),
    detail: String(row.detail),
    date: new Date(row.created_at as string | Date).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Kigali',
    }),
    status: row.status as RequestStatus,
    rating: row.rating == null ? undefined : Number(row.rating),
    temp: row.temp == null ? undefined : String(row.temp),
  }
}

export function toStaffRequest(row: Record<string, unknown>): StaffRequest {
  return {
    ...toServiceRequest(row),
    contactName: String(row.contact_name),
    contactPhone: String(row.contact_phone),
    details: row.details as Record<string, unknown>,
    createdAt: new Date(row.created_at as string | Date).toISOString(),
    ratingTags: (row.rating_tags as string[]) ?? [],
    ratingComment: (row.rating_comment as string) ?? undefined,
    updatedBy: (row.updated_by as string) ?? undefined,
    updatedAt: row.updated_at == null ? undefined : new Date(row.updated_at as string | Date).toISOString(),
  }
}
