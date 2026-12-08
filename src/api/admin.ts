/*
 * The admin API surface the BuiltGlory design screens call (`@/api/*` modules), implemented on this app's own
 * transport: lib/apiClient (auth header, silent token refresh, idle sign-out) and the zustand auth store.
 * Paths are relative to /api/v1, as in the design. The `accessToken` the design passes is only used to tell
 * signed-in calls from public ones: the client always sends the current session's token.
 */
import { ApiError, apiRequestEnvelope, formatApiError, type ApiMeta } from '@/lib/apiClient'
import { apiUrl } from '@/lib/runtimeConfig'
import { useAuthStore, type StoredSession } from '@/store/authStore'
import type { AdminDeviceSession, AdminLoginStats, AdminSession, AdminUser } from '@/types/auth'

export type { AdminDeviceSession, AdminLoginStats, AdminSession, AdminUser }
export type StoredAdminSession = StoredSession

export const ADMIN_API_BASE_URL = apiUrl('/api/v1')
export const AUTH_STORAGE_KEY = 'builtglory-admin-auth'
export const REDIRECT_AFTER_LOGIN_KEY = 'builtglory-redirect-after-login'

export { ApiError as AdminApiError }

export function formatAdminApiError(error: unknown, fallback = 'Request failed.'): string {
  return formatApiError(error, fallback)
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: Record<string, unknown>
  accessToken?: string | null
  skipAuthRefresh?: boolean
}

const v1 = (path: string) => `/v1${path.startsWith('/') ? path : `/${path}`}`

export async function adminApiRequestEnvelope<T>(path: string, options: RequestOptions = {}): Promise<{ data: T; meta?: ApiMeta }> {
  const { data, meta } = await apiRequestEnvelope<T>(v1(path), {
    method: options.method,
    body: options.body,
    anonymous: !options.accessToken,
  })
  return { data: data ?? (null as T), meta }
}

export async function adminApiRequest<T>(path: string, options: RequestOptions = {}) {
  const envelope = await adminApiRequestEnvelope<T>(path, options)
  return envelope.data
}

export async function adminFormRequest<T>(
  path: string,
  options: { accessToken: string; formData: FormData; skipAuthRefresh?: boolean; errorMessage?: string },
) {
  try {
    const { data } = await apiRequestEnvelope<T>(v1(path), { method: 'POST', formData: options.formData })
    return data ?? (null as T)
  } catch (error) {
    // The design shows its own message when the API sends none.
    if (error instanceof ApiError && options.errorMessage && !error.code) {
      throw new ApiError(options.errorMessage, error.status, { error: { details: error.details }, meta: { requestId: error.requestId } })
    }
    throw error
  }
}

export type AdminOverview = {
  kpis?: {
    activeProperties?: number
    featuredProperties?: number
    upcomingProperties?: number
    newEnquiries?: number
    tokenPaidDeals?: number
    closedDeals?: number
    revenue?: number
    overdueCallbacks?: number
    openSupportTickets?: number
    pendingKycUsers?: number
    pendingSellRequests?: number
  }
  schedule?: AdminOverviewScheduleItem[]
  recentActivities?: Array<{
    id: string
    description: string
    time: string
    route: string
    resourceType?: string
    action?: string
  }>
  pipelineCounts?: {
    acquisitions?: Array<{ value?: string; count?: number }>
    sales?: Array<{ value?: string; count?: number }>
  }
  chartSeries?: {
    enquiriesLast7Days?: Array<{ date?: string; day: string; count: number }>
    propertiesByType?: Array<{ value?: string; count: number }>
  }
  recentEnquiries?: Array<{
    id: string
    referenceId?: string
    buyer: string
    property: string
    type: string
    date: string
    status: string
    viewPath: string
  }>
  pendingApprovals?: Array<{
    id: string
    referenceId?: string
    seller: string
    title: string
    type: string
    submitted: string
    status?: string
    viewPath: string
  }>
  slaQueues?: {
    enquiries?: AdminOverviewSlaItem[]
    stagePayments?: AdminOverviewSlaItem[]
    interiorLeads?: AdminOverviewSlaItem[]
  }
  navBadges?: Record<string, number>
}

export type AdminOverviewScheduleItem = {
  id: string
  referenceId?: string
  buyerName: string
  buyerPhone?: string
  buyerEmail?: string
  buyerUserType?: string
  propertyTitle: string
  propertyId?: string
  propertyType?: string
  propertyLocation?: string
  propertyPrice?: number
  visitDate: string
  visitTime: string
  visitType: 'physical' | 'virtual' | string
  virtualPlatform?: string | null
  meetingLink?: string | null
  status: 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'missed' | 'rescheduled' | string
  assignedAdmin?: string
  rescheduleCount?: number
  createdAt?: string
  updatedAt?: string
  viewPath: string
}

export type AdminOverviewSlaItem = {
  id: string
  name: string
  property: string
  phone?: string
  viewPath: string
  sourceTime: string
  limitHours: number
  elapsedHours: number
  remainingHours: number
  progressPercent: number
  status: 'ok' | 'warning' | 'breached'
}

export async function loginAdmin(email: string, password: string) {
  return adminApiRequest<AdminSession>('/auth/admin/login', { method: 'POST', body: { email, password } })
}

export async function getAdminLoginStats() {
  return adminApiRequest<AdminLoginStats>('/public/admin-login-stats')
}

export async function logoutAdminSession(accessToken: string | null, refreshToken: string) {
  return adminApiRequest<{ revoked: boolean }>('/auth/logout', { method: 'POST', accessToken, body: { refreshToken } })
}

export async function listAdminDeviceSessions(accessToken: string) {
  return adminApiRequest<AdminDeviceSession[]>('/admin/sessions', { accessToken })
}

export async function revokeAdminDeviceSession(accessToken: string, sid: string) {
  return adminApiRequest<{ revoked: boolean; sid: string }>(`/admin/sessions/${sid}`, { method: 'DELETE', accessToken })
}

export async function revokeOtherAdminDeviceSessions(accessToken: string) {
  return adminApiRequest<{ revoked: number }>('/admin/sessions', { method: 'DELETE', accessToken })
}

export async function getAdminOverview(accessToken: string) {
  return adminApiRequest<AdminOverview>('/admin/overview', { accessToken })
}

/** The signed-in admin, from the app's auth store (same storage as the design's `builtglory-admin-auth`). */
export function readAdminSession(): StoredAdminSession | null {
  return useAuthStore.getState().session
}

export function storeAdminSession(session: AdminSession): StoredAdminSession {
  useAuthStore.getState().signIn(session)
  return useAuthStore.getState().session as StoredAdminSession
}

export function clearAdminSession() {
  useAuthStore.getState().signOut()
}

/** The app's client refreshes on a 401, so the current session is always usable here. */
export async function ensureFreshAdminSession() {
  return readAdminSession()
}
