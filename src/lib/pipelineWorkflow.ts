import type { AcquisitionStage } from '@/api/adminAcquisitions'
import type { SalesStage } from '@/api/adminSales'

export const ACQUISITION_TRANSITIONS: Record<AcquisitionStage, AcquisitionStage[]> = {
  pending_review: ['site_inspection', 'rejected', 'on_hold'],
  site_inspection: ['valuation', 'rejected', 'on_hold'],
  valuation: ['negotiation', 'rejected', 'on_hold'],
  negotiation: ['token_to_seller', 'rejected', 'on_hold'],
  token_to_seller: ['documentation', 'on_hold'],
  documentation: ['seller_payout', 'on_hold'],
  seller_payout: ['acquired', 'on_hold'],
  on_hold: [
    'pending_review',
    'site_inspection',
    'valuation',
    'negotiation',
    'token_to_seller',
    'documentation',
    'seller_payout',
    'rejected',
  ],
  acquired: [],
  rejected: ['pending_review'],
}

export const SALES_TRANSITIONS: Record<SalesStage, SalesStage[]> = {
  active_leads: ['site_visits', 'lost'],
  site_visits: ['negotiation', 'lost'],
  negotiation: ['token_payment', 'lost'],
  token_payment: ['full_payment', 'stage_payment'],
  full_payment: ['documentation'],
  stage_payment: ['interior_design', 'documentation'],
  interior_design: ['documentation'],
  documentation: ['closed'],
  lost: ['re_engagement'],
  re_engagement: ['active_leads'],
  closed: [],
}

export function canTransitionAcquisition(from: AcquisitionStage, to: AcquisitionStage) {
  return from === to || (ACQUISITION_TRANSITIONS[from] ?? []).includes(to)
}

export function canTransitionSales(from: SalesStage, to: SalesStage) {
  return from === to || (SALES_TRANSITIONS[from] ?? []).includes(to)
}

export function requiredText(value: unknown, label = 'This field') {
  const text = String(value ?? '').trim()
  if (!text) return `${label} is required`
  return null
}

export function requiredPositiveAmount(value: unknown, label = 'Amount') {
  if (value === null || value === undefined || String(value).trim() === '') {
    return `${label} is required`
  }
  const amount = Number(String(value).replace(/,/g, ''))
  if (!Number.isFinite(amount)) return `${label} must be a valid number`
  if (amount <= 0) return `${label} must be greater than 0`
  if (amount > 1e12) return `${label} is too large`
  return null
}

export function parsePositiveAmount(value: unknown): number | null {
  const amount = Number(String(value ?? '').replace(/,/g, ''))
  return Number.isFinite(amount) && amount > 0 ? amount : null
}

export function previousAcquisitionStage(
  history: Array<Record<string, unknown>> | undefined,
  fallback: AcquisitionStage = 'pending_review',
): AcquisitionStage {
  if (!Array.isArray(history) || history.length === 0) return fallback
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const from = String(history[index]?.from || '')
    if (from && from !== 'on_hold' && from !== 'rejected' && from !== 'acquired') {
      return from as AcquisitionStage
    }
  }
  return fallback
}
