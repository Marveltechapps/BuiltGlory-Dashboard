import { useEffect, useState } from 'react'
import { Badge } from '@/components/base/badge'
import { Button } from '@/components/base/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/base/card'
import type { AdminPropertyPayload } from '@/api/adminProperties'
import {
  formatPrice,
  type Property,
  type PropertyCheckKey,
  type PropertyCheckStatus,
  type PropertyVerificationCheck,
} from '@/domain/properties'
import {
  VERIFICATION_CHECKS as CHECKS,
  allChecksPassed,
  isOfferLive,
  offerExpiryDay,
  offerExpiryFromDay,
  saveProperty,
} from '../propertyOfferVerification'

type PanelProps = {
  property: Property
  onSaved: (property: Property) => void
  notify: (message: string) => void
}

const inputCls = 'mt-1 h-9 w-full rounded-md border border-border bg-input px-3 text-sm'

const CHECK_LABEL: Record<PropertyCheckStatus, string> = {
  pending: 'Pending',
  passed: 'Passed',
  failed: 'Failed',
}

const CHECK_TONE: Record<PropertyCheckStatus, string> = {
  pending: 'bg-muted text-muted-foreground',
  passed: 'bg-green-100 text-green-800',
  failed: 'bg-red-100 text-red-800',
}

function formatDay(iso: string | null) {
  if (!iso) return null
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function PropertyOfferPanel({ property, onSaved, notify }: PanelProps) {
  const offer = property.offer ?? null
  const [editing, setEditing] = useState(false)
  const [label, setLabel] = useState('')
  const [price, setPrice] = useState('')
  const [expiryDay, setExpiryDay] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setLabel(offer?.label ?? '')
    setPrice(offer?.price != null ? String(offer.price) : '')
    setExpiryDay(offerExpiryDay(offer?.expiresAt ?? null))
  }, [offer?.label, offer?.price, offer?.expiresAt, editing])

  const live = isOfferLive(offer)
  const offerPrice = price.trim() ? Number(price.replace(/,/g, '')) : null
  const priceError =
    offerPrice != null && (!Number.isFinite(offerPrice) || offerPrice <= 0)
      ? 'Enter a valid offer price'
      : null
  const priceWarning =
    offerPrice != null && !priceError && offerPrice >= property.price
      ? `Offer price is not below the list price (${formatPrice(property.price)})`
      : null
  const today = new Date().toISOString().slice(0, 10)

  const save = async (payload: Partial<AdminPropertyPayload>, message: string) => {
    setSaving(true)
    try {
      onSaved(await saveProperty(property, payload))
      setEditing(false)
      notify(message)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Failed to save offer')
    } finally {
      setSaving(false)
    }
  }

  const submit = () => {
    const trimmed = label.trim()
    if (!trimmed) return notify('Offer label is required')
    if (priceError) return notify(priceError)
    if (expiryDay && expiryDay < today) return notify('Expiry date is in the past')
    void save(
      {
        offer: {
          label: trimmed,
          ...(offerPrice != null ? { price: offerPrice } : {}),
          expiresAt: offerExpiryFromDay(expiryDay),
        },
      },
      'Offer saved — shows on app and website',
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Listing Offer</CardTitle>
        <p className="text-xs text-muted-foreground">Ribbon and offer price on app and website cards</p>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {!editing && (
          <>
            {offer ? (
              <div className="rounded-lg border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">🏷️ {offer.label}</span>
                  <Badge className={live ? 'bg-green-100 text-green-800' : 'bg-muted text-muted-foreground'}>
                    {live ? 'Live' : 'Expired'}
                  </Badge>
                </div>
                {offer.price != null && (
                  <p className="mt-1">
                    <span className="font-semibold text-primary">{formatPrice(offer.price)}</span>{' '}
                    <span className="text-muted-foreground line-through">{formatPrice(property.price)}</span>
                  </p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  {offer.expiresAt ? `${live ? 'Ends' : 'Ended'} ${formatDay(offer.expiresAt)}` : 'No end date'}
                </p>
                {!live && <p className="mt-1 text-xs text-orange-700">Hidden from buyers until you extend or replace it</p>}
              </div>
            ) : (
              <p className="text-muted-foreground">No offer on this listing</p>
            )}
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
                {offer ? 'Edit offer' : '+ Add offer'}
              </Button>
              {offer && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={saving}
                  onClick={() => void save({ offer: null }, 'Offer removed')}
                >
                  Remove
                </Button>
              )}
            </div>
          </>
        )}
        {editing && (
          <div className="space-y-3">
            <label className="block text-xs font-medium">
              Offer label
              <input
                value={label}
                maxLength={80}
                placeholder="e.g. Festive price"
                onChange={(e) => setLabel(e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block text-xs font-medium">
              Offer price (optional)
              <input
                type="number"
                min={1}
                value={price}
                placeholder={String(property.price)}
                onChange={(e) => setPrice(e.target.value)}
                className={inputCls}
              />
            </label>
            {priceError && <p className="text-xs text-red-700">{priceError}</p>}
            {priceWarning && <p className="text-xs text-orange-700">{priceWarning}</p>}
            <label className="block text-xs font-medium">
              Ends on (optional)
              <input type="date" min={today} value={expiryDay} onChange={(e) => setExpiryDay(e.target.value)} className={inputCls} />
            </label>
            <div className="flex gap-2">
              <Button type="button" size="sm" disabled={saving} onClick={submit}>
                Save offer
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

type CheckDraft = Record<PropertyCheckKey, { status: PropertyCheckStatus; notes: string }>

const draftFrom = (property: Property): CheckDraft => {
  const pick = (check?: PropertyVerificationCheck) => ({ status: check?.status ?? 'pending', notes: check?.notes ?? '' })
  return {
    title: pick(property.verification?.title),
    legal: pick(property.verification?.legal),
    site: pick(property.verification?.site),
  }
}

export function PropertyVerificationPanel({ property, onSaved, notify }: PanelProps) {
  const [draft, setDraft] = useState<CheckDraft>(() => draftFrom(property))
  const [saving, setSaving] = useState(false)

  useEffect(() => setDraft(draftFrom(property)), [property])

  const verification = property.verification
  const isVerified = !!verification?.isVerified
  const stored = draftFrom(property)
  const changed = CHECKS.filter(
    ({ key }) => draft[key].status !== stored[key].status || draft[key].notes.trim() !== stored[key].notes.trim(),
  )

  const save = async (payload: AdminPropertyPayload['verification'], message: string) => {
    setSaving(true)
    try {
      onSaved(await saveProperty(property, { verification: payload }))
      notify(message)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Failed to save verification')
    } finally {
      setSaving(false)
    }
  }

  const saveChecks = () => {
    const payload: NonNullable<AdminPropertyPayload['verification']> = {}
    for (const { key } of changed) payload[key] = { status: draft[key].status, notes: draft[key].notes.trim() }
    const anyFailed = CHECKS.some(({ key }) => draft[key].status !== 'passed')
    if (isVerified && anyFailed) payload.isVerified = false
    void save(payload, payload.isVerified === false ? 'Checks saved — Verified badge removed' : 'Checks saved')
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Verification</CardTitle>
        <p className="text-xs text-muted-foreground">
          {isVerified
            ? `✅ Verified badge live${verification?.verifiedAt ? ` since ${formatDay(verification.verifiedAt)}` : ''}`
            : 'Verified badge shows on app and website once all checks pass'}
        </p>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {CHECKS.map(({ key, label, hint }) => (
          <div key={key} className="rounded-lg border border-border p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-medium">{label}</p>
                <p className="text-xs text-muted-foreground">{hint}</p>
              </div>
              <select
                aria-label={`${label} status`}
                value={draft[key].status}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, [key]: { ...d[key], status: e.target.value as PropertyCheckStatus } }))
                }
                className={`h-8 rounded-md border border-border px-2 text-xs ${CHECK_TONE[draft[key].status]}`}
              >
                {(Object.keys(CHECK_LABEL) as PropertyCheckStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {CHECK_LABEL[s]}
                  </option>
                ))}
              </select>
            </div>
            <input
              aria-label={`${label} notes`}
              value={draft[key].notes}
              maxLength={1000}
              placeholder="Notes (optional)"
              onChange={(e) => setDraft((d) => ({ ...d, [key]: { ...d[key], notes: e.target.value } }))}
              className={inputCls}
            />
            {verification?.[key].checkedAt && (
              <p className="mt-1 text-xs text-muted-foreground">Last updated {formatDay(verification[key].checkedAt)}</p>
            )}
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" disabled={saving || changed.length === 0} onClick={saveChecks}>
            Save checks
          </Button>
          {isVerified ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={saving}
              onClick={() => void save({ isVerified: false }, 'Verified badge removed')}
            >
              Remove badge
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={saving || changed.length > 0 || !allChecksPassed(property) || property.status === 'draft'}
              title={
                property.status === 'draft'
                  ? 'Publish first'
                  : changed.length > 0
                    ? 'Save checks first'
                    : !allChecksPassed(property)
                      ? 'All three checks must pass'
                      : undefined
              }
              onClick={() => void save({ isVerified: true }, "✅ Property verified — 'Verified' badge now shows on app and website")}
            >
              ✓ Mark as Verified
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
