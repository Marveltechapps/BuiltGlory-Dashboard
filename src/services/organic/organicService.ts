import { apiRequest, type RequestOptions } from '../../lib/apiClient';
import type {
  OrganicPageContent,
  OrganicPageState,
  BytesPanel,
  OrganicLeadTags,
  MonitoredHome,
  MonitorDevice,
  HealthyRanges,
  MonitorAlert,
  ReadingRange,
  ReadingSeries,
  OrganicOverview,
} from '../../types/organic';

/* /api/v1/admin/organic/* and /api/v1/admin/monitoring/* — Organic page, Built Glory Bytes, lead tags and home monitoring.
   Returns an error (shown as an empty state) until BG-Service serves these endpoints. */

const get = <T,>(path: string, query?: RequestOptions['query']) => apiRequest<T>(path, { query })
const patch = <T,>(path: string, body: Record<string, unknown>) => apiRequest<T>(path, { method: 'PATCH', body })
const post = <T,>(path: string, body: Record<string, unknown> = {}) => apiRequest<T>(path, { method: 'POST', body })
const enc = encodeURIComponent

export const organicApi = {
  page: () => get<OrganicPageState>('/v1/admin/organic/page'),
  saveDraft: (content: OrganicPageContent | null) => patch<OrganicPageState>('/v1/admin/organic/page/draft', { content }),
  publish: (content: OrganicPageContent, note: string) =>
    post<OrganicPageState>('/v1/admin/organic/page/publish', { content: content as unknown as Record<string, unknown>, note }),
  bytes: () => get<BytesPanel[]>('/v1/admin/organic/bytes'),
  saveBytes: (panels: BytesPanel[]) => patch<BytesPanel[]>('/v1/admin/organic/bytes', { panels }),
  leadTags: () => get<OrganicLeadTags>('/v1/admin/organic/lead-tags'),
  overview: () => get<OrganicOverview>('/v1/admin/organic/overview'),
  homes: () => get<MonitoredHome[]>('/v1/admin/monitoring/homes'),
  saveHome: (id: string, body: Partial<MonitoredHome>) =>
    patch<MonitoredHome>(`/v1/admin/monitoring/homes/${enc(id)}`, body as Record<string, unknown>),
  resendAlert: (homeId: string) => post<MonitoredHome>(`/v1/admin/monitoring/homes/${enc(homeId)}/resend-alert`),
  devices: () => get<MonitorDevice[]>('/v1/admin/monitoring/devices'),
  createDevice: (body: Partial<MonitorDevice>) => post<MonitorDevice>('/v1/admin/monitoring/devices', body as Record<string, unknown>),
  saveDevice: (id: string, body: Partial<MonitorDevice> & { note?: string }) =>
    patch<MonitorDevice>(`/v1/admin/monitoring/devices/${enc(id)}`, body as Record<string, unknown>),
  replaceDevice: (id: string, body: { newId: string; model: string }) =>
    post<MonitorDevice[]>(`/v1/admin/monitoring/devices/${enc(id)}/replace`, body),
  readings: (homeId: string, range: ReadingRange) =>
    get<ReadingSeries>(`/v1/admin/monitoring/readings/${enc(homeId)}`, { range }),
  ranges: () => get<HealthyRanges>('/v1/admin/monitoring/ranges'),
  saveRanges: (body: Pick<HealthyRanges, 'global' | 'overrides'>) =>
    patch<HealthyRanges>('/v1/admin/monitoring/ranges', body as unknown as Record<string, unknown>),
  alerts: () => get<MonitorAlert[]>('/v1/admin/monitoring/alerts'),
  saveAlert: (id: string, body: Partial<MonitorAlert>) =>
    patch<MonitorAlert>(`/v1/admin/monitoring/alerts/${enc(id)}`, body as Record<string, unknown>),
  addAlertNote: (id: string, text: string) => post<MonitorAlert>(`/v1/admin/monitoring/alerts/${enc(id)}/notes`, { text }),
}
