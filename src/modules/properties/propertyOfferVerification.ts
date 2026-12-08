import { readAdminSession } from '@/api/admin'
import { updateAdminProperty, type AdminPropertyPayload } from '@/api/adminProperties'
import type { Property, PropertyCheckKey } from '@/domain/properties'

export const VERIFICATION_CHECKS: { key: PropertyCheckKey; label: string; hint: string }[] = [
  { key: 'title', label: 'Title check', hint: 'Ownership chain, encumbrance certificate' },
  { key: 'legal', label: 'Legal check', hint: 'Approvals, RERA, litigation search' },
  { key: 'site', label: 'Site check', hint: 'Physical inspection matches the listing' },
]

/** Offers end at the close of the chosen day in India, which is where buyers see the countdown. */
export function offerExpiryFromDay(day: string) {
  return day ? `${day}T23:59:59+05:30` : null
}

export function offerExpiryDay(iso: string | null) {
  if (!iso) return ''
  return new Date(new Date(iso).getTime() + 5.5 * 3600000).toISOString().slice(0, 10)
}

export function isOfferLive(offer: Property['offer'], now = Date.now()) {
  return !!offer?.label && (!offer.expiresAt || new Date(offer.expiresAt).getTime() > now)
}

export function allChecksPassed(property: Pick<Property, 'verification'>) {
  return VERIFICATION_CHECKS.every(({ key }) => property.verification?.[key].status === 'passed')
}

export async function saveProperty(property: Property, payload: Partial<AdminPropertyPayload>) {
  const session = readAdminSession()
  if (!session?.accessToken) throw new Error('Login required to update property')
  return updateAdminProperty(session.accessToken, property.id, payload)
}
