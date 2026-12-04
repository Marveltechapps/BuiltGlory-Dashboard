import { TYPE_LABELS } from '../constants/labels'
import type { CareNote } from './care'

export type PropertyType = string

const getPropertyTypeLabel = (type: string) => TYPE_LABELS[type] ?? type

/* ------------------------------------------------------------------ */
/* ORGANIC section: Organic page content, Built Glory Bytes panels,   */
/* organic lead tags, and Home Monitoring (air & water sensors).      */
/* All endpoints are answered by the prototype mock for now.          */
/* ------------------------------------------------------------------ */

/* ---------- property types used on the Organic page ---------- */

export const ORGANIC_TYPE_OPTIONS: { key: PropertyType; label: string }[] = [
  { key: 'apartment', label: 'Apartment' },
  { key: 'villa', label: 'Villa' },
  { key: 'ceo_mansion', label: 'Luxury Mansion' },
  { key: 'interior', label: 'Interior' },
  { key: 'organic_home', label: 'Organic Home' },
  { key: '3d_printing', label: '3D Print Home' },
  { key: 'holiday_home', label: 'Holiday Home' },
  { key: 'fractional', label: 'Fractional' },
  { key: 'commercial', label: 'Commercial' },
  { key: 'plot', label: 'Plot' },
  { key: 'land', label: 'Land Bank' },
  { key: 'farmhouse', label: 'Farmhouse' },
]

export const ORGANIC_TYPE_LABEL = Object.fromEntries(ORGANIC_TYPE_OPTIONS.map((t) => [t.key, t.label])) as Record<string, string>

export function organicTypeLabel(type: string) {
  return ORGANIC_TYPE_LABEL[type] ?? getPropertyTypeLabel(type)
}

/** Every listing type, for Built Glory Bytes panels. */
export const ALL_TYPE_OPTIONS: { key: PropertyType; label: string }[] = [
  ...ORGANIC_TYPE_OPTIONS,
  { key: 'residential', label: 'Residential (independent house)' },
  { key: 'nri', label: 'NRI' },
]

/* ---------- Organic page ---------- */

export type OrganicButtonAction = 'scroll_listings' | 'open_call_us' | 'open_build_request' | 'open_buy_results'

export const BUTTON_ACTIONS: { key: OrganicButtonAction; label: string }[] = [
  { key: 'scroll_listings', label: 'Scrolls to listings' },
  { key: 'open_call_us', label: 'Opens Call Us' },
  { key: 'open_build_request', label: 'Opens the organic build request form' },
  { key: 'open_buy_results', label: 'Opens Buy results (Organic Home)' },
]

export const BUTTON_ACTION_LABEL = Object.fromEntries(BUTTON_ACTIONS.map((a) => [a.key, a.label])) as Record<OrganicButtonAction, string>

export interface OrganicButton {
  label: string
  action: OrganicButtonAction
}

export interface OrganicTab {
  id: string
  name: string
  image: string
  types: PropertyType[]
  visible: boolean
  /** The "All" tab always includes every type and can't be removed. */
  isAll?: boolean
}

export interface OrganicCard {
  id: string
  icon: string
  title: string
  line: string
  visible: boolean
}

export interface WellnessFeature {
  id: string
  icon: string
  title: string
  description: string
  visible: boolean
}

export type MetricKey = 'aqi' | 'pm25' | 'co2' | 'humidity' | 'temperature' | 'tds' | 'ph' | 'hardness'

export interface OrganicPageContent {
  hero: {
    image: string
    badge: string
    headline: string
    intro: string
    primary: OrganicButton
    secondary: OrganicButton
  }
  tabs: OrganicTab[]
  why: { title: string; text: string; cards: OrganicCard[] }
  wellness: { title: string; text: string; features: WellnessFeature[] }
  monitor: { showSample: boolean; label: string; title: string; values: Record<MetricKey, number> }
  closing: { title: string; text: string; buttons: [OrganicButton, OrganicButton] }
}

export interface OrganicPageVersion {
  id: string
  version: number
  at: string
  by: string
  note: string
  content: OrganicPageContent
}

export interface OrganicPageState {
  published: OrganicPageContent
  draft: OrganicPageContent | null
  draftSavedAt: string | null
  version: number
  publishedAt: string
  publishedBy: string
  versions: OrganicPageVersion[]
}

/* ---------- Built Glory Bytes ---------- */

export type BytesPanelKey = 'plots_land' | 'commercial' | '3d_home' | 'residential' | 'organic_home'

export const RETURNS_NOTE =
  'Returns are not guaranteed. Past price movement does not indicate future returns — please do your own due diligence before investing.'

export interface BytesStat {
  id: string
  value: string
  label: string
}

export interface BytesPoint {
  id: string
  icon: string
  title: string
  description: string
}

export interface BytesPanel {
  key: BytesPanelKey
  /** Admin-facing name of the panel, e.g. "Plots & Land". */
  name: string
  badge: string
  whyHeading: string
  title: string
  intro: string
  stats: BytesStat[]
  points: BytesPoint[]
  /** Extra disclaimer text. Plot and Commercial panels always show RETURNS_NOTE as well. */
  disclaimer: string
  types: PropertyType[]
  updatedAt: string
  updatedBy: string
}

export const MAX_BYTES_STATS = 4

/** Plot and Commercial panels must always carry the returns note. */
export function needsReturnsNote(panel: Pick<BytesPanel, 'key' | 'types'>) {
  return (
    panel.key === 'plots_land' ||
    panel.key === 'commercial' ||
    panel.types.some((t) => t === 'plot' || t === 'land' || t === 'commercial')
  )
}

/* ---------- Organic lead tags ---------- */

export type OrganicLeadSource = 'organic_expert' | 'organic_explore' | 'organic_build'

export const ORGANIC_LEAD_SOURCES: { key: OrganicLeadSource; label: string; short: string }[] = [
  { key: 'organic_expert', label: 'Organic page – Talk to an organic expert', short: 'Organic · Talk to expert' },
  { key: 'organic_explore', label: 'Organic page – Explore listings', short: 'Organic · Explore listings' },
  { key: 'organic_build', label: 'Organic build request', short: 'Organic build request' },
]

export const ORGANIC_LEAD_SOURCE_LABEL = Object.fromEntries(ORGANIC_LEAD_SOURCES.map((s) => [s.key, s.label])) as Record<
  OrganicLeadSource,
  string
>

export type OrganicLeadKind = 'callbacks' | 'buyEnquiries'

export interface OrganicLeadTag {
  source: OrganicLeadSource
  /** Name of the Organic page tab the visitor was on, e.g. "Villa". */
  tab: string | null
  at: string
  converted: boolean
  build?: { plotSize: string; budget: string; city: string; timeline: string } | null
}

export type OrganicLeadTags = Record<OrganicLeadKind, Record<string, OrganicLeadTag>>

/* ---------- Home monitoring ---------- */

export interface MetricInfo {
  key: MetricKey
  label: string
  short: string
  unit: string
  kind: 'air' | 'water'
  decimals: number
}

export const METRICS: MetricInfo[] = [
  { key: 'aqi', label: 'Air quality index (AQI)', short: 'AQI', unit: '', kind: 'air', decimals: 0 },
  { key: 'pm25', label: 'PM2.5', short: 'PM2.5', unit: 'µg/m³', kind: 'air', decimals: 0 },
  { key: 'co2', label: 'CO₂', short: 'CO₂', unit: 'ppm', kind: 'air', decimals: 0 },
  { key: 'humidity', label: 'Humidity', short: 'Humidity', unit: '%', kind: 'air', decimals: 0 },
  { key: 'temperature', label: 'Temperature', short: 'Temp', unit: '°C', kind: 'air', decimals: 1 },
  { key: 'tds', label: 'Total dissolved solids (TDS)', short: 'TDS', unit: 'ppm', kind: 'water', decimals: 0 },
  { key: 'ph', label: 'pH', short: 'pH', unit: '', kind: 'water', decimals: 1 },
  { key: 'hardness', label: 'Hardness', short: 'Hardness', unit: 'mg/L', kind: 'water', decimals: 0 },
]

export const METRIC = Object.fromEntries(METRICS.map((m) => [m.key, m])) as Record<MetricKey, MetricInfo>

export function fmtMetric(key: MetricKey, value: number | null | undefined, withUnit = true) {
  if (value == null || Number.isNaN(value)) return '—'
  const m = METRIC[key]
  const v = value.toFixed(m.decimals)
  return withUnit && m.unit ? `${v} ${m.unit}` : v
}

/** Indian National AQI categories (CPCB). */
export const AQI_BANDS: { max: number; label: string; color: string; text: string }[] = [
  { max: 50, label: 'Good', color: '#15803d', text: '#ffffff' },
  { max: 100, label: 'Satisfactory', color: '#65a30d', text: '#ffffff' },
  { max: 200, label: 'Moderate', color: '#facc15', text: '#422006' },
  { max: 300, label: 'Poor', color: '#f97316', text: '#431407' },
  { max: 400, label: 'Very poor', color: '#dc2626', text: '#ffffff' },
  { max: 500, label: 'Severe', color: '#7f1d1d', text: '#ffffff' },
]

export function aqiBand(aqi: number | null | undefined) {
  if (aqi == null) return null
  return AQI_BANDS.find((b) => aqi <= b.max) ?? AQI_BANDS[AQI_BANDS.length - 1]
}

export interface MonitoredHome {
  id: string
  propertyId: string | null
  title: string
  city: string
  ownerName: string
  ownerPhone: string
  ownerEmail: string
  /** NRI maintenance contract, when the home has one; service tickets go there. */
  contractId: string | null
  organic: boolean
  app: {
    installed: boolean
    lastOpenAt: string | null
    pushEnabled: boolean
    visible: MetricKey[]
    lastAlertSentAt: string | null
    sent: { id: string; at: string; text: string; by: string }[]
  }
}

export type DeviceType = 'air' | 'water'
export type DeviceStatus = 'online' | 'offline' | 'needs_service' | 'inactive'

export const DEVICE_TYPE_LABEL: Record<DeviceType, string> = { air: 'Air sensor', water: 'Water sensor' }

export const DEVICE_STATUS_LABEL: Record<DeviceStatus, string> = {
  online: 'Online',
  offline: 'Offline',
  needs_service: 'Needs service',
  inactive: 'Deactivated',
}

export interface MonitorDevice {
  id: string
  type: DeviceType
  model: string
  firmware: string
  homeId: string | null
  installedOn: string | null
  status: DeviceStatus
  lastSyncAt: string | null
  power: { source: 'battery' | 'mains'; level: number | null }
  replacedBy?: string | null
  history: { id: string; at: string; text: string; by: string }[]
}

export interface RangeBand {
  goodMin: number
  goodMax: number
  warnMin: number
  warnMax: number
}

export interface HealthyRanges {
  global: Record<MetricKey, RangeBand>
  overrides: Record<string, Partial<Record<MetricKey, RangeBand>>>
  updatedAt: string
}

export type RangeLevel = 'good' | 'warning' | 'alert'

export function levelFor(value: number, band: RangeBand): RangeLevel {
  if (value >= band.goodMin && value <= band.goodMax) return 'good'
  if (value >= band.warnMin && value <= band.warnMax) return 'warning'
  return 'alert'
}

export function bandFor(ranges: HealthyRanges, homeId: string | null, metric: MetricKey): RangeBand {
  return (homeId && ranges.overrides[homeId]?.[metric]) || ranges.global[metric]
}

export type AlertStatus = 'open' | 'acknowledged' | 'resolved'

export const ALERT_STATUS_LABEL: Record<AlertStatus, string> = {
  open: 'Open',
  acknowledged: 'Acknowledged',
  resolved: 'Resolved',
}

export interface MonitorAlert {
  id: string
  homeId: string
  deviceId: string
  metric: MetricKey
  value: number
  level: 'warning' | 'alert'
  at: string
  ownerNotified: boolean
  status: AlertStatus
  assigneeId: string | null
  notes: CareNote[]
  ticket: { contractId: string; repairId: string; at: string } | null
  resolvedAt: string | null
}

export type ReadingRange = '24h' | '7d' | '30d'

export type ReadingPoint = { t: string } & Partial<Record<MetricKey, number>>

export interface ReadingSeries {
  homeId: string
  range: ReadingRange
  points: ReadingPoint[]
  latest: Partial<Record<MetricKey, number>>
  latestAt: string | null
}

export interface OrganicOverview {
  pageVisits30d: number
  visitsChangePct: number
  leads: number
  converted: number
  convertedPct: number
  sensorsOnline: number
  sensorsOffline: number
  sensorsNeedService: number
  openAlerts: number
  avgIndoorAqi: number | null
  monitoredHomes: number
}
