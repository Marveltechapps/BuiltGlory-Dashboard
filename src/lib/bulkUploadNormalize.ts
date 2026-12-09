import { normalizePropertyTypeKey, type PropertyType } from '@/domain/properties'

/** Human-readable Excel headers → canonical bulk-upload keys. */
const HEADER_ALIASES: Record<string, string> = {
  title: 'title',
  'property title': 'title',
  name: 'title',
  'property name': 'title',
  'project name': 'title',
  'listing title': 'title',
  'listing name': 'title',
  // Bare "Property" / "# Property" is the row-index column in Master Sheet v4 — not the title.
  property: 'id',
  '# property': 'id',
  'unit name': 'title',
  headline: 'title',
  type: 'type',
  'property type': 'type',
  'prop type': 'type',
  typology: 'type',
  'asset type': 'type',
  segment: 'type',
  category: 'category',
  'property category': 'category',
  city: 'city',
  town: 'city',
  'city name': 'city',
  'city town': 'city',
  locality: 'locality',
  location: 'locality',
  'location area': 'locality',
  'location / area': 'locality',
  'area locality': 'locality',
  'locality area': 'locality',
  'area name': 'locality',
  neighbourhood: 'locality',
  neighborhood: 'locality',
  suburb: 'locality',
  'micro market': 'locality',
  micromarket: 'locality',
  village: 'locality',
  'revenue village': 'locality',
  pincode: 'pincode',
  pin: 'pincode',
  'pin code': 'pincode',
  'pin code no': 'pincode',
  postal: 'pincode',
  'postal code': 'pincode',
  postalcode: 'pincode',
  zip: 'pincode',
  'zip code': 'pincode',
  zipcode: 'pincode',
  price: 'price',
  'sale price': 'price',
  'selling price': 'price',
  'expected price': 'price',
  'asking price': 'price',
  'offer price': 'price',
  'list price': 'price',
  amount: 'price',
  rate: 'price',
  budget: 'price',
  'total price': 'price',
  'total value': 'price',
  'property value': 'price',
  'price inr': 'price',
  description: 'description',
  'property description': 'description',
  'about property': 'description',
  about: 'description',
  details: 'description',
  remarks: 'description',
  status: 'status',
  'listing status': 'status',
  source: 'source',
  address: 'address',
  'address line 1': 'address',
  'address line1': 'address',
  'full address': 'address',
  'street address': 'address',
  line1: 'address',
  line2: 'line2',
  'address line 2': 'line2',
  'address line2': 'line2',
  state: 'state',
  landmark: 'landmark',
  latitude: 'latitude',
  lat: 'latitude',
  longitude: 'longitude',
  lng: 'longitude',
  long: 'longitude',
  referenceid: 'referenceId',
  'reference id': 'referenceId',
  'reference id.': 'referenceId',
  refid: 'referenceId',
  'ref id': 'referenceId',
  propertyid: 'propertyId',
  'property id': 'propertyId',
  'prop id': 'propertyId',
  'listing id': 'propertyId',
  id: 'id',
  's no': 'id',
  'sl no': 'id',
  'sl no.': 'id',
  'serial no': 'id',
  'serial number': 'id',
  sno: 'id',
  isnegotiable: 'isNegotiable',
  negotiable: 'isNegotiable',
  isfeatured: 'isFeatured',
  featured: 'isFeatured',
  isupcoming: 'isUpcoming',
  upcoming: 'isUpcoming',
  isvisibleonapp: 'isVisibleOnApp',
  'visible on app': 'isVisibleOnApp',
  visible: 'isVisibleOnApp',
  launchdate: 'launchDate',
  'launch date': 'launchDate',
  possessiondate: 'possessionDate',
  'possession date': 'possessionDate',
  amenities: 'amenities',
  highlights: 'highlights',
  photos: 'photos',
  photo: 'photos',
  'photo urls': 'photos',
  'photo url': 'photos',
  image: 'photos',
  images: 'photos',
  'image url': 'photos',
  'image urls': 'photos',
  img: 'photos',
  imgs: 'photos',
  picture: 'photos',
  pictures: 'photos',
  gallery: 'photos',
  coverphoto: 'coverPhoto',
  'cover photo': 'coverPhoto',
  'cover photo url': 'coverPhoto',
  'cover image': 'coverPhoto',
  'cover image url': 'coverPhoto',
  coverimage: 'coverPhoto',
  thumbnail: 'coverPhoto',
  'thumbnail url': 'coverPhoto',
  coverphotofile: 'coverPhotoFile',
  'cover photo file': 'coverPhotoFile',
  exteriorphotofiles: 'exteriorPhotoFiles',
  'exterior photo files': 'exteriorPhotoFiles',
  interiorphotofiles: 'interiorPhotoFiles',
  'interior photo files': 'interiorPhotoFiles',
  videourl: 'videoUrl',
  'video url': 'videoUrl',
  video: 'videoUrl',
  droneimageurl: 'droneImageUrl',
  'drone image url': 'droneImageUrl',
  dronevideourl: 'droneVideoUrl',
  'drone video url': 'droneVideoUrl',
  tour3durl: 'tour3dUrl',
  '3d tour url': 'tour3dUrl',
  floorplanurl: 'floorPlanUrl',
  'floor plan url': 'floorPlanUrl',
  layoutimageurl: 'floorPlanUrl',
  'layout image url': 'floorPlanUrl',
  'layout image': 'floorPlanUrl',
  'site plan url': 'floorPlanUrl',
  'site plan image url': 'floorPlanUrl',
}

/** Always required for a filled Master Sheet row. */
export const BULK_ALWAYS_REQUIRED = ['title', 'type'] as const
/** Required only when that column exists in the uploaded sheet (blank Price/Pincode cells are allowed). */
export const BULK_CONDITIONAL_REQUIRED = ['city', 'locality'] as const
const REQUIRED_HEADER_KEYS = new Set([
  ...BULK_ALWAYS_REQUIRED,
  ...BULK_CONDITIONAL_REQUIRED,
  'pincode',
  'price',
])

/** Strip Excel noise: BOM, required asterisks, newlines, trailing colons. */
export function cleanHeaderLabel(header: unknown) {
  return String(header ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/[\n\r\t]+/g, ' ')
    .replace(/\*+/g, ' ')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/[:：]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function headerLookupKey(header: string) {
  return cleanHeaderLabel(header)
    .toLowerCase()
    .replace(/[_./|#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function numberedMediaHeader(header: string) {
  const lookup = headerLookupKey(header)
  // Master Sheet v4: "Image 1 URL", "Photo 2", "Img_3 URL", etc.
  const match = lookup.match(/^(photos?|images?|imgs?|pics?|pictures?)\s*(\d+)(?:\s*urls?)?$/)
  if (match) return 'photos'
  if (/^(photos?|images?|imgs?|pics?|pictures?)\d+(urls?)?$/i.test(lookup.replace(/\s+/g, ''))) return 'photos'
  return ''
}

/** Map an Excel header (any casing/spacing/label) to a canonical row key. */
export function normalizeBulkHeader(header: unknown): string {
  const raw = cleanHeaderLabel(header)
  if (!raw) return ''
  const aliased = HEADER_ALIASES[headerLookupKey(raw)]
  if (aliased) return aliased
  const numbered = numberedMediaHeader(raw)
  if (numbered) return numbered
  if (/^[a-z][a-zA-Z0-9]*$/.test(raw)) return raw
  // Title Case / snake → camelCase
  const camel = raw
    .replace(/[^a-zA-Z0-9]+(.)?/g, (_, c: string | undefined) => (c ? c.toUpperCase() : ''))
    .replace(/^./, (c) => c.toLowerCase())
  return HEADER_ALIASES[headerLookupKey(camel)] || numberedMediaHeader(camel) || camel
}

export function bulkCellText(value: unknown) {
  if (value == null) return ''
  if (typeof value === 'number' && Number.isFinite(value)) {
    // Avoid scientific notation / trailing .0 for pincodes and whole prices.
    return Number.isInteger(value) ? String(value) : String(value)
  }
  return String(value).trim()
}

/** Parse sheet prices that may include ₹, commas, Cr / Lakh suffixes. */
export function parseBulkPrice(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value > 0 ? value : undefined
  const raw = bulkCellText(value)
  if (!raw) return undefined
  const s = raw.replace(/₹/gi, '').replace(/,/g, '').replace(/\s+/g, '').toLowerCase()
  const cr = s.match(/^(-?[\d.]+)(cr|crore)s?$/)
  if (cr) {
    const n = Number(cr[1])
    return Number.isFinite(n) && n > 0 ? n * 10_000_000 : undefined
  }
  const lac = s.match(/^(-?[\d.]+)(lakh|lac|lacs|l)s?$/)
  if (lac) {
    const n = Number(lac[1])
    return Number.isFinite(n) && n > 0 ? n * 100_000 : undefined
  }
  const k = s.match(/^(-?[\d.]+)k$/)
  if (k) {
    const n = Number(k[1])
    return Number.isFinite(n) && n > 0 ? n * 1_000 : undefined
  }
  const n = Number(s)
  return Number.isFinite(n) && n > 0 ? n : undefined
}

/** Coerce Excel numeric / formatted pincodes to a 6-digit string when possible. */
export function parseBulkPincode(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(Math.round(value))
  }
  const raw = bulkCellText(value).replace(/\D/g, '')
  return raw
}

export function normalizeBulkUploadType(value: unknown): PropertyType | '' {
  const raw = bulkCellText(value)
  if (!raw) return ''
  return normalizePropertyTypeKey(raw) ?? ''
}

function mergePhotoValues(...values: unknown[]) {
  const parts: string[] = []
  for (const value of values) {
    for (const item of bulkCellText(value).split(/[,;|/]/).map((s) => s.trim()).filter(Boolean)) {
      if (!parts.includes(item)) parts.push(item)
    }
  }
  return parts.join(', ')
}

/** Score a candidate header row: required fields weigh more. */
export function scoreHeaderRow(cells: unknown[]): number {
  const seen = new Set<string>()
  let score = 0
  for (const cell of cells) {
    const key = normalizeBulkHeader(cell)
    if (!key || seen.has(key)) continue
    seen.add(key)
    if (REQUIRED_HEADER_KEYS.has(key)) score += 10
    else if (HEADER_ALIASES[headerLookupKey(String(cell ?? ''))] || numberedMediaHeader(String(cell ?? ''))) score += 2
  }
  return score
}

/** Pick the best header row in the first chunk of a sheet grid (skips title/banner rows). */
export function detectHeaderRowIndex(grid: unknown[][], maxScan = 20): number {
  let bestIndex = 0
  let bestScore = -1
  const limit = Math.min(grid.length, maxScan)
  for (let i = 0; i < limit; i++) {
    const score = scoreHeaderRow(grid[i] ?? [])
    if (score > bestScore) {
      bestScore = score
      bestIndex = i
    }
  }
  // Need at least title+price or 3 required fields worth of signal.
  return bestScore >= 20 ? bestIndex : 0
}

/** Convert a raw sheet grid into row objects using detected headers. */
export function gridToObjectRows(grid: unknown[][]): Record<string, string>[] {
  if (!grid.length) return []
  const headerIndex = detectHeaderRowIndex(grid)
  const headerCells = grid[headerIndex] ?? []
  // Skip instruction / legend sheets that do not look like property tables.
  if (scoreHeaderRow(headerCells) < 20) return []
  const headers = headerCells.map((h, j) => cleanHeaderLabel(h) || `Column ${j + 1}`)
  return grid
    .slice(headerIndex + 1)
    .filter((r) => (r ?? []).some((v) => bulkCellText(v) !== ''))
    .map((r) => Object.fromEntries(headers.map((h, j) => [h, bulkCellText(r?.[j])])))
}

/** Canonical keys present as columns in a raw sheet row (before value checks). */
export function presentBulkHeaderKeys(row: Record<string, unknown>): Set<string> {
  const keys = new Set<string>()
  for (const key of Object.keys(row || {})) {
    const canonical = normalizeBulkHeader(key)
    if (canonical) keys.add(canonical)
  }
  if (keys.has('locationArea')) keys.add('locality')
  return keys
}

/** True when the row is a real listing, not an empty Master Sheet placeholder. */
export function isFilledBulkRow(row: Record<string, unknown>): boolean {
  const title = bulkCellText(row.title)
  // Template sheets pre-fill row numbers; those must not count as titles.
  if (!title || /^\d+$/.test(title) || title.length < 2) return false

  const ref = bulkCellText(row.referenceId || row.propertyId || row.id)
  if (/^BG[-_]/i.test(ref)) return true
  if (ref && !/^\d+$/.test(ref) && /[A-Za-z]/.test(ref) && ref.length >= 3) return true

  return Boolean(
    bulkCellText(row.city) ||
      bulkCellText(row.locality) ||
      bulkCellText(row.locationArea) ||
      bulkCellText(row.pincode) ||
      bulkCellText(row.description) ||
      parseBulkPrice(row.price) != null,
  )
}

/** Remap a workbook row's keys to canonical bulk fields and coerce core values. */
export function normalizeBulkRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const harvestedPhotos: unknown[] = []
  for (const [key, value] of Object.entries(row)) {
    const canonical = normalizeBulkHeader(key)
    if (!canonical) continue
    if (canonical === 'photos') {
      harvestedPhotos.push(value)
      continue
    }
    // Prefer the first non-empty value when duplicates collapse (e.g. Type + type).
    if (out[canonical] != null && bulkCellText(out[canonical]) !== '' && bulkCellText(value) === '') continue
    out[canonical] = value
  }

  if (harvestedPhotos.length) {
    out.photos = mergePhotoValues(out.photos, ...harvestedPhotos)
  }

  // Master Sheet v4 uses "Location / Area" (may also arrive as locationArea before alias sync).
  if (!bulkCellText(out.locality) && bulkCellText(out.locationArea)) {
    out.locality = out.locationArea
  }

  // Common master-sheet shape: one "Location" cell with "Locality, City".
  if (!bulkCellText(out.city) && bulkCellText(out.locality).includes(',')) {
    const parts = bulkCellText(out.locality).split(',').map((p) => p.trim()).filter(Boolean)
    if (parts.length >= 2) {
      out.locality = parts[0]
      out.city = parts[parts.length - 1]
    }
  }

  if (out.type == null || bulkCellText(out.type) === '') {
    const fromCategory = normalizeBulkUploadType(out.category)
    if (fromCategory) out.type = fromCategory
  } else {
    const typed = normalizeBulkUploadType(out.type)
    if (typed) out.type = typed
  }

  if (out.price != null && bulkCellText(out.price) !== '') {
    const price = parseBulkPrice(out.price)
    if (price != null) out.price = price
  }

  if (out.pincode != null && bulkCellText(out.pincode) !== '') {
    out.pincode = parseBulkPincode(out.pincode)
  }

  return out
}

/** Validate a filled row using only columns that exist in the Master Sheet. */
export function validateNormalizedBulkRow(
  row: Record<string, unknown>,
  presentKeys?: Set<string> | string[],
): string[] {
  const errors: string[] = []
  const present = presentKeys
    ? presentKeys instanceof Set
      ? presentKeys
      : new Set(presentKeys)
    : presentBulkHeaderKeys(row)

  for (const field of BULK_ALWAYS_REQUIRED) {
    if (!bulkCellText(row[field])) errors.push(`${field} is required`)
  }
  for (const field of BULK_CONDITIONAL_REQUIRED) {
    if (!present.has(field)) continue
    if (!bulkCellText(row[field])) errors.push(`${field} is required`)
  }
  if (bulkCellText(row.type) && !normalizeBulkUploadType(row.type)) {
    errors.push('property type is not supported')
  }
  const pin = parseBulkPincode(row.pincode)
  if (bulkCellText(row.pincode)) {
    if (/^\d{6}$/.test(pin)) {
      row.pincode = pin
    } else if (pin.length >= 5 && pin.length <= 7) {
      errors.push('pincode must contain 6 digits')
    } else {
      row.pincode = ''
    }
  }
  if (bulkCellText(row.price) && parseBulkPrice(row.price) == null) {
    errors.push('price must be positive')
  }
  return errors
}
