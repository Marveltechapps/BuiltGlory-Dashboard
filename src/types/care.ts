/* Types for the "care" admin API (NRI, Senior, sell journey, home content, saved searches, SLA). */

/* ------------------------------------------------------------------ */
/* Web/app features managed from the dashboard ("care" admin API):   */
/* NRI, Senior Citizen, sell journey, home content, saved searches.   */
/* ------------------------------------------------------------------ */

export type PillTone = 'slate' | 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'teal'

export type StaffRole =
  | 'advisor'
  | 'senior_advisor'
  | 'nri_rm'
  | 'field_executive'
  | 'driver'
  | 'maintenance_coordinator'
  | 'technician'
  | 'vendor'
  | 'manager'

export const STAFF_ROLE_LABEL: Record<StaffRole, string> = {
  advisor: 'Builtglory advisor',
  senior_advisor: 'Senior advisor',
  nri_rm: 'Relationship Manager (NRI)',
  field_executive: 'Field executive',
  driver: 'Driver',
  maintenance_coordinator: 'Maintenance coordinator',
  technician: 'Technician',
  vendor: 'Vendor',
  manager: 'Manager',
}

export interface CareStaff {
  id: string
  name: string
  role: StaffRole
  phone: string
  vehicle?: string
  trade?: string
}

export type CareEntityType = 'callbacks' | 'visits' | 'sellRequests' | 'properties' | 'users' | 'buyEnquiries'

export interface CareNote {
  id: string
  text: string
  at: string
  by: string
}

/* ---------- Callbacks ---------- */

export type CallbackCareSource = 'senior_buying' | 'senior_selling' | 'property_advisor' | 'nri_enquiry'

export const CALLBACK_SOURCES: { key: CallbackCareSource; label: string; senior: boolean }[] = [
  { key: 'senior_buying', label: 'Senior assisted buying', senior: true },
  { key: 'senior_selling', label: 'Senior assisted selling', senior: true },
  { key: 'property_advisor', label: 'Advisor call · property page', senior: false },
  { key: 'nri_enquiry', label: 'NRI enquiry', senior: false },
]

export const CALLBACK_SOURCE_LABEL = Object.fromEntries(CALLBACK_SOURCES.map((s) => [s.key, s.label])) as Record<
  CallbackCareSource,
  string
>

export const isSeniorSource = (s?: CallbackCareSource | null) => s === 'senior_buying' || s === 'senior_selling'

export type CallbackOutcome = 'connected' | 'visit_booked' | 'call_back_later' | 'no_answer' | 'not_interested' | 'wrong_number'

export const CALLBACK_OUTCOMES: { key: CallbackOutcome; label: string; tone: PillTone }[] = [
  { key: 'connected', label: 'Connected', tone: 'green' },
  { key: 'visit_booked', label: 'Visit booked', tone: 'green' },
  { key: 'call_back_later', label: 'Call back later', tone: 'amber' },
  { key: 'no_answer', label: 'No answer', tone: 'red' },
  { key: 'not_interested', label: 'Not interested', tone: 'slate' },
  { key: 'wrong_number', label: 'Wrong number', tone: 'slate' },
]

export interface CallbackCare {
  source?: CallbackCareSource | null
  slaStartAt?: string
  respondedAt?: string | null
  advisorId?: string | null
  outcomes?: { id: string; outcome: CallbackOutcome; note: string; at: string; by: string }[]
  docHelp?: {
    assigneeId: string | null
    date: string
    status: TaskStatus
    address: string
  } | null
}

export type TaskStatus = 'not_started' | 'scheduled' | 'in_progress' | 'done'

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  not_started: 'Not started',
  scheduled: 'Scheduled',
  in_progress: 'In progress',
  done: 'Done',
}

/* ---------- Visits ---------- */

export type CareVisitType = 'site_visit' | 'nri_video_tour' | 'senior_pickup'

export const VISIT_TYPES: { key: CareVisitType; label: string }[] = [
  { key: 'site_visit', label: 'Site visit' },
  { key: 'nri_video_tour', label: 'NRI video tour' },
  { key: 'senior_pickup', label: 'Senior pickup & drop' },
]

export const VISIT_TYPE_LABEL = Object.fromEntries(VISIT_TYPES.map((v) => [v.key, v.label])) as Record<CareVisitType, string>

export type PickupStatus = 'pending' | 'assigned' | 'en_route' | 'picked_up' | 'dropped'

export const PICKUP_STATUS_LABELS: Record<PickupStatus, string> = {
  pending: 'Driver not assigned',
  assigned: 'Driver assigned',
  en_route: 'On the way',
  picked_up: 'Picked up',
  dropped: 'Dropped home',
}

export interface VisitCare {
  type?: CareVisitType
  advisorId?: string | null
  videoTour?: { platform: string; link: string } | null
  pickup?: {
    address: string
    time: string
    dropTime: string
    driverId: string | null
    vehicle: string
    status: PickupStatus
    note: string
  } | null
}

/* ---------- Buy enquiries ---------- */

export type ManagementChoice = 'buy_only' | 'buy_maintenance'

export const MANAGEMENT_LABEL: Record<ManagementChoice, string> = {
  buy_only: 'Buy only',
  buy_maintenance: 'Buy + Maintenance',
}

export interface BuyEnquiryCare {
  nri?: boolean
  management?: ManagementChoice
  country?: string
  dialCode?: string
  phone?: string
  services?: NriServiceKey[]
  rmId?: string | null
  videoTour?: { date: string; time: string; platform: string; link: string; status: 'scheduled' | 'done' | 'cancelled' } | null
  contractId?: string | null
  history?: { id: string; text: string; at: string; by: string }[]
}

/* ---------- Sell journey (matches the app's Sell History screen) ---------- */

export type SellJourneyStatus = 'draft' | 'in_review' | 'offer_due' | 'offer_sent' | 'sold' | 'withdrawn'
export type SellReviewStep = 'submitted' | 'verification_call' | 'document_verification' | 'site_inspection'

export const SELL_JOURNEY: { key: Exclude<SellJourneyStatus, 'draft' | 'withdrawn'>; label: string }[] = [
  { key: 'in_review', label: 'In review' },
  { key: 'offer_due', label: 'Verified – offer due' },
  { key: 'offer_sent', label: 'Offer sent' },
  { key: 'sold', label: 'Sold to Builtglory' },
]

export const SELL_JOURNEY_LABEL: Record<SellJourneyStatus, string> = {
  draft: 'Draft',
  in_review: 'In review',
  offer_due: 'Verified – offer due',
  offer_sent: 'Offer sent',
  sold: 'Sold to Builtglory',
  withdrawn: 'Withdrawn / Rejected',
}

export const SELL_JOURNEY_TONE: Record<SellJourneyStatus, PillTone> = {
  draft: 'slate',
  in_review: 'blue',
  offer_due: 'amber',
  offer_sent: 'purple',
  sold: 'green',
  withdrawn: 'red',
}

export const SELL_REVIEW_STEPS: { key: SellReviewStep; label: string }[] = [
  { key: 'submitted', label: 'Submitted' },
  { key: 'verification_call', label: 'Verification call' },
  { key: 'document_verification', label: 'Document verification' },
  { key: 'site_inspection', label: 'Site inspection' },
]

export interface SellJourney {
  status: SellJourneyStatus
  reviewStep?: SellReviewStep
  verifiedAt?: string | null
  offerExpectedBy?: string | null
  offerAmount?: number | null
  offerSentAt?: string | null
  salePrice?: number | null
  saleDate?: string | null
  registrationNo?: string | null
  withdrawnReason?: string | null
}

/** Default sell-journey status from the backend's original sell request status. */
export function journeyFrom(care: SellCare | undefined, backendStatus: string): SellJourney {
  if (care?.journey) return care.journey
  switch (backendStatus) {
    case 'draft':
      return { status: 'draft' }
    case 'new':
      return { status: 'in_review', reviewStep: 'submitted' }
    case 'under_review':
      return { status: 'in_review', reviewStep: 'verification_call' }
    case 'changes_requested':
      return { status: 'in_review', reviewStep: 'document_verification' }
    case 'accepted':
    case 'approved':
      return { status: 'offer_due' }
    case 'sold':
      return { status: 'sold' }
    default:
      return { status: 'withdrawn' }
  }
}

export type SellPropertyType = 'apartment' | 'villa' | 'independent_house' | 'plot' | 'commercial'

export const SELL_PROPERTY_TYPES: { key: SellPropertyType; label: string }[] = [
  { key: 'apartment', label: 'Apartment' },
  { key: 'villa', label: 'Villa' },
  { key: 'independent_house', label: 'Independent House' },
  { key: 'plot', label: 'Plot' },
  { key: 'commercial', label: 'Commercial' },
]

export function sellPropertyTypeFrom(raw: string | undefined | null): SellPropertyType {
  const v = String(raw ?? '').toLowerCase()
  if (v.includes('villa')) return 'villa'
  if (v.includes('plot') || v.includes('land')) return 'plot'
  if (v.includes('commercial') || v.includes('office') || v.includes('shop')) return 'commercial'
  if (v.includes('apartment') || v.includes('flat')) return 'apartment'
  return 'independent_house'
}

export type SellStageKey = 'advisor_call' | 'doc_pickup' | 'site_inspection' | 'legal' | 'offer'

export interface SellCare {
  senior?: boolean
  priority?: 'normal' | 'high' | 'urgent'
  propertyType?: SellPropertyType
  journey?: SellJourney
  cardCallback?: { requestedAt: string; respondedAt: string | null } | null
  tracker?: { startAt: string; done: Partial<Record<SellStageKey, string>> }
  pickup?: {
    slotDate: string
    slotWindow: string
    address: string
    executiveId: string | null
    status: 'scheduled' | 'on_the_way' | 'collected' | 'missed'
    collected: string[]
  } | null
  photoVisit?: {
    photographerId: string | null
    scheduledAt: string
    status: 'scheduled' | 'done' | 'cancelled'
    uploaded: number
  } | null
}

export interface SellDraft {
  id: string
  sellerName: string
  phone: string
  userId: string | null
  propertyType: SellPropertyType
  city: string
  lastStep: string
  progress: number
  startedAt: string
  updatedAt: string
  followUps: { at: string; by: string; note: string }[]
}

export const DOCUMENT_TAXONOMY: { group: string; items: { key: string; label: string }[] }[] = [
  {
    group: 'Title',
    items: [
      { key: 'sale_deed', label: 'Sale deed' },
      { key: 'parent_documents', label: 'Parent documents (link deeds)' },
      { key: 'encumbrance', label: 'Encumbrance certificate (EC)' },
    ],
  },
  {
    group: 'Revenue & tax',
    items: [
      { key: 'patta_khata', label: 'Patta / Chitta / Khata' },
      { key: 'tax_receipts', label: 'Property tax receipts' },
      { key: 'eb_water', label: 'Electricity & water bills' },
    ],
  },
  {
    group: 'Approvals',
    items: [
      { key: 'approved_plan', label: 'Approved building plan' },
      { key: 'completion_cert', label: 'Completion / OC certificate' },
    ],
  },
  {
    group: 'Owner',
    items: [
      { key: 'id_proof', label: 'Owner ID (Aadhaar & PAN)' },
      { key: 'poa', label: 'Power of attorney (if any)' },
    ],
  },
  {
    group: 'Society',
    items: [{ key: 'society_noc', label: 'Society NOC & share certificate' }],
  },
]

/* ---------- Properties (catalog) ---------- */

export type ListingStatus = 'for_sale' | 'upcoming'

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  for_sale: 'For sale',
  upcoming: 'Upcoming launch',
}

export interface GalleryPhoto {
  id: string
  url: string
  name: string
  aiSample?: boolean
}

export interface PropertyGallery {
  cover: GalleryPhoto | null
  exterior: GalleryPhoto[]
  interior: GalleryPhoto[]
}

export interface PropertyCare {
  listingStatus?: ListingStatus
  verified?: boolean
  negotiable?: boolean
  seniorFriendly?: boolean
  accessNote?: string
  lister?: { name: string; type: 'owner' | 'builder' | 'developer' | 'agent'; phone: string; note: string }
  gallery?: PropertyGallery
}

export function aiSampleCount(g?: PropertyGallery | null) {
  if (!g) return 0
  return [g.cover, ...g.exterior, ...g.interior].filter((p) => p?.aiSample).length
}

export function listingStatusOf(care: PropertyCare | undefined, fallback: { isUpcoming?: boolean }): ListingStatus {
  if (care?.listingStatus) return care.listingStatus
  return fallback.isUpcoming ? 'upcoming' : 'for_sale'
}

/* ---------- Customers ---------- */

export interface UserCare {
  senior?: boolean
  nri?: boolean
  signupRole?: 'buyer' | 'seller' | 'nri'
  country?: string
  advisorId?: string | null
}

/* ---------- NRI Maintenance contracts ---------- */

export type NriServiceKey =
  | 'key_custody'
  | 'inspection'
  | 'cleaning'
  | 'pest_control'
  | 'repairs'
  | 'bills_dues'
  | 'tenant_rent'
  | 'document_custody'

export const NRI_SERVICES: { key: NriServiceKey; label: string; basis: string }[] = [
  { key: 'key_custody', label: 'Key custody', basis: 'Flat per month' },
  { key: 'inspection', label: 'Monthly inspection & owner report', basis: 'By property size' },
  { key: 'cleaning', label: 'Cleaning', basis: 'By property size' },
  { key: 'pest_control', label: 'Pest control', basis: 'By property size' },
  { key: 'repairs', label: 'Repairs (material at actual, owner approves first)', basis: 'Coordination fee' },
  { key: 'bills_dues', label: 'Bills & dues (electricity, water, tax, society)', basis: 'Flat per month' },
  { key: 'tenant_rent', label: 'Tenant search & rent collection', basis: 'Flat per month' },
  { key: 'document_custody', label: 'Document custody', basis: 'Flat per month' },
]

export const NRI_SERVICE_LABEL = Object.fromEntries(NRI_SERVICES.map((s) => [s.key, s.label])) as Record<
  NriServiceKey,
  string
>

export const NRI_SERVICE_SHORT: Record<NriServiceKey, string> = {
  key_custody: 'Keys',
  inspection: 'Inspection',
  cleaning: 'Cleaning',
  pest_control: 'Pest control',
  repairs: 'Repairs',
  bills_dues: 'Bills & dues',
  tenant_rent: 'Tenants',
  document_custody: 'Documents',
}

export type NriStatus = 'quote_pending' | 'quote_sent' | 'accepted' | 'keys_handed_over' | 'active' | 'paused' | 'ended'

export const NRI_FLOW: { key: NriStatus; label: string }[] = [
  { key: 'quote_pending', label: 'Quote pending' },
  { key: 'quote_sent', label: 'Quote sent' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'keys_handed_over', label: 'Keys handed over' },
  { key: 'active', label: 'Active' },
]

export const NRI_STATUS_LABEL: Record<NriStatus, string> = {
  quote_pending: 'Quote pending',
  quote_sent: 'Quote sent',
  accepted: 'Accepted',
  keys_handed_over: 'Keys handed over',
  active: 'Active',
  paused: 'Paused',
  ended: 'Ended',
}

export const NRI_STATUS_TONE: Record<NriStatus, PillTone> = {
  quote_pending: 'amber',
  quote_sent: 'blue',
  accepted: 'purple',
  keys_handed_over: 'teal',
  active: 'green',
  paused: 'slate',
  ended: 'red',
}

export type BillingCycle = 'monthly' | 'quarterly' | 'annual'

export const BILLING_CYCLE: Record<BillingCycle, { label: string; months: number; unit: string }> = {
  monthly: { label: 'Monthly', months: 1, unit: 'month' },
  quarterly: { label: 'Quarterly', months: 3, unit: 'quarter' },
  annual: { label: 'Annual', months: 12, unit: 'year' },
}

export interface NriQuoteLine {
  service: NriServiceKey
  amount: number
}

export interface NriQuote {
  lines: NriQuoteLine[]
  sizeSqft: number
  gstPct: number
  billingCycle: BillingCycle
  sentVia?: 'whatsapp' | 'email' | 'app'
  sentAt?: string
  acceptedAt?: string
  acceptedVia?: string
}

export function quoteTotals(q: Pick<NriQuote, 'lines' | 'gstPct' | 'billingCycle'> | null | undefined) {
  if (!q) return { monthly: 0, perCycle: 0, gst: 0, total: 0 }
  const monthly = q.lines.reduce((t, l) => t + (Number(l.amount) || 0), 0)
  const perCycle = monthly * BILLING_CYCLE[q.billingCycle].months
  const gst = Math.round((perCycle * q.gstPct) / 100)
  return { monthly, perCycle, gst, total: perCycle + gst }
}

/** Admin pricing guide for the quote builder. Monthly amounts in INR before GST. */
export function suggestNriQuote(services: NriServiceKey[], sizeSqft: number): NriQuoteLine[] {
  const band = sizeSqft <= 1200 ? 1 : sizeSqft <= 2400 ? 1.4 : 1.8
  const base: Record<NriServiceKey, [number, boolean]> = {
    key_custody: [500, false],
    inspection: [1500, true],
    cleaning: [1800, true],
    pest_control: [600, true],
    repairs: [500, false],
    bills_dues: [750, false],
    tenant_rent: [3000, false],
    document_custody: [500, false],
  }
  return services.map((service) => {
    const [amt, scaled] = base[service]
    return { service, amount: Math.round((scaled ? amt * band : amt) / 50) * 50 }
  })
}

export interface ConditionRoom {
  id: string
  room: string
  condition: 'good' | 'fair' | 'needs_repair'
  notes: string
  media: { id: string; kind: 'photo' | 'video'; url: string; name: string }[]
}

export interface NriKey {
  id: string
  date: string
  action: 'received' | 'issued' | 'returned'
  count: number
  location: string
  holder: string
  note?: string
}

export type ScheduleKind = 'inspection' | 'cleaning' | 'pest_control'

export const SCHEDULE_KIND_LABEL: Record<ScheduleKind, string> = {
  inspection: 'Inspection',
  cleaning: 'Cleaning',
  pest_control: 'Pest control',
}

export interface NriJob {
  id: string
  kind: ScheduleKind
  date: string
  recurrence: 'once' | 'monthly' | 'quarterly'
  assigneeId: string | null
  status: 'scheduled' | 'done' | 'missed'
  notes: string
}

export interface NriRepair {
  id: string
  title: string
  raisedAt: string
  assigneeId?: string | null
  materialCost: number
  labourNote: string
  status: 'awaiting_approval' | 'approved' | 'rejected' | 'in_progress' | 'done' | 'billed'
  approvedAt?: string
  billedAmount?: number
}

export interface NriBill {
  id: string
  kind: 'electricity' | 'water' | 'property_tax' | 'society'
  provider: string
  dueDate: string
  amount: number
  status: 'due' | 'paid'
  paidAt?: string
  receipt?: string
}

export interface NriDocument {
  id: string
  name: string
  category: string
  location: string
  receivedAt: string
  returnedAt?: string
}

export interface NriTenant {
  leads: { id: string; name: string; phone: string; budget: number; status: string }[]
  agreement: { tenant: string; rent: number; deposit: number; start: string; end: string; status: string } | null
  ledger: { id: string; month: string; due: number; paid: number; paidAt: string | null }[]
}

export interface NriOwnerReport {
  id: string
  month: string
  dueDate: string
  status: 'draft' | 'published'
  photos: string[]
  expenses: { id: string; label: string; amount: number }[]
  notes: string
  publishedAt?: string
}

export interface NriInvoice {
  id: string
  period: string
  amount: number
  gst: number
  dueDate: string
  status: 'due' | 'paid'
  paidAt: string | null
}

export interface NriPayment {
  id: string
  date: string
  amount: number
  method: string
  reference: string
  invoiceId?: string
}

export interface NriContract {
  id: string
  createdAt: string
  enquiryId: string | null
  ownerName: string
  ownerUserId: string | null
  country: string
  dialCode: string
  phone: string
  email: string
  property: { id: string | null; title: string; city: string; sizeSqft: number }
  services: NriServiceKey[]
  rmId: string | null
  coordinatorId: string | null
  status: NriStatus
  statusHistory: { status: NriStatus; at: string; by: string; note?: string }[]
  quote: NriQuote | null
  handover: { date: string; rooms: ConditionRoom[] } | null
  ops: {
    keys: NriKey[]
    schedule: NriJob[]
    repairs: NriRepair[]
    bills: NriBill[]
    tenant: NriTenant | null
    documents: NriDocument[]
    reports: NriOwnerReport[]
  }
  billing: { startDate?: string; invoices: NriInvoice[]; payments: NriPayment[] }
}

/* ---------- Home page content ---------- */

export interface HomeCategory {
  id: string
  slug: string
  label: string
  image: string
  order: number
  visible: boolean
  imageAndOrderOnly?: boolean
  isNew?: boolean
}

export interface HomeContent {
  hero: {
    videoName: string
    videoUrl: string
    posterUrl: string
    headline: string
    searchPlaceholder: string
    searchButton: string
    chips: { id: string; label: string }[]
  }
  cards: { key: 'buy' | 'sell' | 'nri'; image: string; title: string; text: string; button: string }[]
  footer: {
    popularLocalities: { id: string; label: string }[]
    links: { id: string; label: string; url: string }[]
  }
  updatedAt?: string
}

/* ---------- Offer banners (website & app) ---------- */

export type BannerPlacement = 'web_home' | 'app_home' | 'buy' | 'sell' | 'nri'
export type BannerAudience = 'all' | 'buyers' | 'sellers' | 'nri' | 'senior'
export type BannerLinkType = 'none' | 'category' | 'property' | 'screen' | 'url'
export type BannerPreset = 'sunset' | 'ocean' | 'lavender' | 'emerald' | 'midnight' | 'amber'
export type BannerStatus = 'live' | 'scheduled' | 'hidden' | 'expired'

export const BANNER_PLACEMENTS: { key: BannerPlacement; label: string; surface: 'web' | 'app' | 'both' }[] = [
  { key: 'web_home', label: 'Website home', surface: 'web' },
  { key: 'app_home', label: 'App home', surface: 'app' },
  { key: 'buy', label: 'Buy page', surface: 'both' },
  { key: 'sell', label: 'Sell page', surface: 'both' },
  { key: 'nri', label: 'NRI services', surface: 'both' },
]

export const BANNER_AUDIENCE_LABEL: Record<BannerAudience, string> = {
  all: 'Everyone',
  buyers: 'Buyers',
  sellers: 'Sellers',
  nri: 'NRI customers',
  senior: 'Senior citizens',
}

export const BANNER_SCREENS = ['Buy', 'Sell', 'NRI services', 'Senior assistance', 'Saved searches', 'Request a callback'] as const

export interface OfferBanner {
  id: string
  /** Internal name, only seen by admins */
  name: string
  /** Small label on the banner, e.g. "Festive offer" */
  tag: string
  title: string
  subtitle: string
  cta: string
  /** Uploaded image (data URL / CDN URL). Empty means the preset background is used. */
  image: string
  preset: BannerPreset
  textTone: 'light' | 'dark'
  link: { type: BannerLinkType; target: string }
  placements: BannerPlacement[]
  audience: BannerAudience
  startAt: string
  endAt: string | null
  enabled: boolean
  order: number
  terms: string
  stats: { impressions: number; clicks: number }
  createdAt?: string
  updatedAt?: string
}

export function bannerStatus(b: Pick<OfferBanner, 'enabled' | 'startAt' | 'endAt'>, today = new Date().toISOString().slice(0, 10)): BannerStatus {
  if (b.endAt && b.endAt < today) return 'expired'
  if (!b.enabled) return 'hidden'
  if (b.startAt > today) return 'scheduled'
  return 'live'
}

/* ---------- Saved searches & notifications ---------- */

export interface SavedSearch {
  id: string
  userId: string
  userName: string
  name: string
  filters: {
    location: string
    budgetMin: number
    budgetMax: number
    types: string[]
    bhk: string
    seniorFriendly: boolean
    status: 'any' | 'for_sale' | 'upcoming'
  }
  alerts: { enabled: boolean; frequency: 'instant' | 'daily' | 'weekly'; channels: string[] }
  newMatches: number
  lastAlertAt: string | null
  createdAt: string
}

export type NotificationEvent = 'enquiry_submitted' | 'maintenance_added' | 'quote_sent' | 'offer_sent' | 'sold'

export interface NotificationTemplate {
  event: NotificationEvent
  name: string
  audience: string
  active: boolean
  channels: { push: boolean; email: boolean; whatsapp: boolean }
  title: string
  body: string
  variables: string[]
  updatedAt: string
}

/* ---------- Settings, alerts, overview ---------- */

export interface CareSettings {
  sla: {
    seniorResponseMins: number
    enquiryResponseMins: number
    sellCallbackMins: number
    offerDueHours: number
    advisorCallHours: number
    docPickupHours: number
    inspectionDays: number
    legalDays: number
  }
  escalation: {
    managerId: string
    channels: string[]
    autoEscalate: boolean
    graceMins: number
  }
}

export interface CareFilters {
  budget: { min: number; max: number; maxLabel: string }
  trust: { key: string; label: string; enabled: boolean; isNew?: boolean }[]
}

export type CareAlertKind =
  | 'senior_callback'
  | 'enquiry_callback'
  | 'sell_callback'
  | 'offer_due'
  | 'doc_pickup'
  | 'site_inspection'
  | 'legal'

export interface CareAlert {
  id: string
  kind: CareAlertKind
  label: string
  title: string
  subtitle: string
  dueAt: string
  windowMs: number
  breached: boolean
  atRisk: boolean
  route: string
  owner?: string | null
  escalation: { at: string; to: string; toName: string | null; auto: boolean; note?: string } | null
}

export interface CareOverview {
  nriEnquiries: { count: number; buyMaintenance: number; sharePct: number }
  quotesPending: number
  activeContracts: number
  senior: { requests: number; pastResponse: number }
  sellByStatus: Partial<Record<SellJourneyStatus, number>>
  sellTotal: number
  avgDaysToSell: number | null
  soldCount: number
  breaches: number
  escalated: number
  managerName: string | null
}
