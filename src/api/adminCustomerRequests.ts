import { adminApiRequest, adminApiRequestEnvelope } from './admin'

/** The record a request is raised on: a buyer's sales deal or a seller's sell request. */
export type CustomerRequestEntityType = 'sales_deal' | 'sell_request'
export type CustomerRequestItemKind = 'text' | 'number' | 'date' | 'document' | 'media'
export type CustomerRequestItemStatus = 'pending' | 'submitted' | 'verified' | 'rejected'
export type CustomerRequestStatus = CustomerRequestItemStatus | 'cancelled'

export interface CustomerRequestItem {
  key: string
  label: string
  kind: CustomerRequestItemKind
  required: boolean
  helpText: string
  status: CustomerRequestItemStatus
  value: string | null
  documentIds: string[]
  submittedAt: string | null
  reviewNote: string | null
  submissionCount: number
}

export interface CustomerRequest {
  id: string
  referenceId: string
  title: string
  message: string
  status: CustomerRequestStatus
  items: CustomerRequestItem[]
  createdAt: string
}

export interface NewCustomerRequestItem {
  label: string
  kind: CustomerRequestItemKind
  required: boolean
  helpText?: string
}

type Raw = Record<string, unknown>

const text = (value: unknown) => (typeof value === 'string' ? value : '')

function mapItem(raw: Raw): CustomerRequestItem {
  return {
    key: text(raw.key),
    label: text(raw.label),
    kind: (text(raw.kind) || 'text') as CustomerRequestItemKind,
    required: raw.required !== false,
    helpText: text(raw.helpText),
    status: (text(raw.status) || 'pending') as CustomerRequestItemStatus,
    value: raw.value == null ? null : String(raw.value),
    documentIds: Array.isArray(raw.documentIds) ? raw.documentIds.map(String) : [],
    submittedAt: text(raw.submittedAt) || null,
    reviewNote: text(raw.reviewNote) || null,
    submissionCount: Array.isArray(raw.submissions) ? raw.submissions.length : 0,
  }
}

function mapRequest(raw: Raw): CustomerRequest {
  return {
    id: String(raw._id ?? raw.id ?? ''),
    referenceId: text(raw.referenceId),
    title: text(raw.title),
    message: text(raw.message),
    status: (text(raw.status) || 'pending') as CustomerRequestStatus,
    items: Array.isArray(raw.items) ? (raw.items as Raw[]).map(mapItem) : [],
    createdAt: text(raw.createdAt),
  }
}

export async function listAdminCustomerRequests(
  accessToken: string,
  entityType: CustomerRequestEntityType,
  entityId: string,
): Promise<CustomerRequest[]> {
  const query = new URLSearchParams({ entityType, entityId, limit: '50' })
  const result = await adminApiRequestEnvelope<Raw[]>(`/admin/customer-requests?${query}`, { accessToken })
  return (result.data ?? []).map(mapRequest)
}

export async function createAdminCustomerRequest(
  accessToken: string,
  body: { entityType: CustomerRequestEntityType; entityId: string; title: string; message?: string; items: NewCustomerRequestItem[] },
) {
  const data = await adminApiRequest<Raw>('/admin/customer-requests', { accessToken, method: 'POST', body })
  return mapRequest(data)
}

export async function reviewAdminCustomerRequest(
  accessToken: string,
  requestId: string,
  items: Array<{ key: string; decision: 'verified' | 'rejected'; note?: string }>,
) {
  const data = await adminApiRequest<Raw>(`/admin/customer-requests/${requestId}/review`, {
    accessToken,
    method: 'PATCH',
    body: { items },
  })
  return mapRequest(data)
}

export async function cancelAdminCustomerRequest(accessToken: string, requestId: string, reason?: string) {
  const data = await adminApiRequest<Raw>(`/admin/customer-requests/${requestId}/cancel`, {
    accessToken,
    method: 'PATCH',
    body: reason ? { reason } : {},
  })
  return mapRequest(data)
}
