import { apiRequest, type RequestOptions } from '../../lib/apiClient';
import type {
  CareStaff,
  CareEntityType,
  SellDraft,
  NriContract,
  HomeCategory,
  HomeContent,
  OfferBanner,
  SavedSearch,
  NotificationEvent,
  NotificationTemplate,
  CareSettings,
  CareFilters,
  CareAlert,
  CareOverview,
} from '../../types/care';

/* /api/v1/admin/care/* — NRI maintenance, Senior care, sell journey, home content, saved searches and SLA alerts.
   Returns an error (shown as an empty state) until BG-Service serves these endpoints. */

const get = <T,>(path: string, query?: RequestOptions['query']) => apiRequest<T>(path, { query })
const patch = <T,>(path: string, body: Record<string, unknown>) => apiRequest<T>(path, { method: 'PATCH', body })
const post = <T,>(path: string, body: Record<string, unknown> = {}) => apiRequest<T>(path, { method: 'POST', body })
const del = <T,>(path: string) => apiRequest<T>(path, { method: 'DELETE' })
const enc = encodeURIComponent

export const careApi = {
  staff: () => get<CareStaff[]>('/v1/admin/care/staff'),
  extMap: <T,>(type: CareEntityType) => get<Record<string, T>>(`/v1/admin/care/ext/${type}`),
  saveExt: <T,>(type: CareEntityType, id: string, body: Partial<T>) =>
    patch<T>(`/v1/admin/care/ext/${type}/${enc(id)}`, body as Record<string, unknown>),
  categories: () => get<HomeCategory[]>('/v1/admin/care/categories'),
  saveCategories: (items: HomeCategory[]) => patch<HomeCategory[]>('/v1/admin/care/categories', { items }),
  filters: () => get<CareFilters>('/v1/admin/care/filters'),
  saveFilters: (body: Partial<CareFilters>) => patch<CareFilters>('/v1/admin/care/filters', body as Record<string, unknown>),
  settings: () => get<CareSettings>('/v1/admin/care/settings'),
  saveSettings: (body: Partial<CareSettings>) => patch<CareSettings>('/v1/admin/care/settings', body as Record<string, unknown>),
  home: () => get<HomeContent>('/v1/admin/care/home'),
  saveHome: (body: Partial<HomeContent>) => patch<HomeContent>('/v1/admin/care/home', body as Record<string, unknown>),
  contracts: () => get<NriContract[]>('/v1/admin/care/nri'),
  contract: (id: string) => get<NriContract>(`/v1/admin/care/nri/${enc(id)}`),
  createContract: (body: Partial<NriContract>) => post<NriContract>('/v1/admin/care/nri', body as Record<string, unknown>),
  saveContract: (id: string, body: Partial<NriContract>) =>
    patch<NriContract>(`/v1/admin/care/nri/${enc(id)}`, body as Record<string, unknown>),
  drafts: () => get<SellDraft[]>('/v1/admin/care/sell-drafts'),
  saveDraft: (id: string, body: Partial<SellDraft>) =>
    patch<SellDraft>(`/v1/admin/care/sell-drafts/${enc(id)}`, body as Record<string, unknown>),
  banners: () => get<OfferBanner[]>('/v1/admin/care/banners'),
  createBanner: (body: Partial<OfferBanner>) => post<OfferBanner>('/v1/admin/care/banners', body as Record<string, unknown>),
  saveBanner: (id: string, body: Partial<OfferBanner>) => patch<OfferBanner>(`/v1/admin/care/banners/${enc(id)}`, body as Record<string, unknown>),
  deleteBanner: (id: string) => del<{ deleted: boolean }>(`/v1/admin/care/banners/${enc(id)}`),
  reorderBanners: (ids: string[]) => patch<OfferBanner[]>('/v1/admin/care/banners/order', { ids }),
  savedSearches: () => get<SavedSearch[]>('/v1/admin/care/saved-searches'),
  saveSavedSearch: (id: string, body: Partial<SavedSearch>) =>
    patch<SavedSearch>(`/v1/admin/care/saved-searches/${enc(id)}`, body as Record<string, unknown>),
  templates: () => get<NotificationTemplate[]>('/v1/admin/care/notification-templates'),
  saveTemplate: (event: NotificationEvent, body: Partial<NotificationTemplate>) =>
    patch<NotificationTemplate>(`/v1/admin/care/notification-templates/${event}`, body as Record<string, unknown>),
  alerts: () => get<CareAlert[]>('/v1/admin/care/alerts'),
  escalate: (id: string, body: { to?: string; note?: string } = {}) => post(`/v1/admin/care/alerts/${enc(id)}/escalate`, body),
  overview: () => get<CareOverview>('/v1/admin/care/overview'),
  /** Adds photos from the home visit straight to the sell request's listing photos. */
  addSellRequestPhotos: async (sellRequestId: string, urls: string[]) => {
    const current = await get<{ photos?: string[] }>(`/v1/admin/sell-requests/${enc(sellRequestId)}`)
    const photos = [...(current?.photos ?? []), ...urls]
    return patch(`/v1/admin/sell-requests/${enc(sellRequestId)}`, { photos, photosCount: photos.length })
  },
}
