import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, BadgeIndianRupee, Check, Globe2, History, Video } from 'lucide-react'
import {
  MANAGEMENT_LABEL,
  NRI_SERVICES,
  NRI_STATUS_LABEL,
  NRI_STATUS_TONE,
  SELL_JOURNEY,
  SELL_JOURNEY_LABEL,
  SELL_JOURNEY_TONE,
  SELL_REVIEW_STEPS,
  careApi,
  journeyFrom,
  type BuyEnquiryCare,
  type ManagementChoice,
  type NriContract,
  type NriServiceKey,
  type SellCare,
  type SellJourney,
  type SellJourneyStatus,
  type SellReviewStep,
  type UserCare,
} from '@/api/adminCare'
import { readAdminSession } from '@/api/admin'
import { Button } from '@/components/base/button'
import { cn } from '@/lib/utils'
import {
  CareCard,
  Field,
  KV,
  Modal,
  Pill,
  Segmented,
  Stepper,
  Switch,
  duration,
  fmtDate,
  fmtDateTime,
  inr,
  inputClass,
  selectClass,
  textareaClass,
  todayIso,
  uid,
  useToast,
} from './CareUi'
import { useCareRecord, useCareSettings, useNow, useStaff } from './careStore'

export const COUNTRIES: { name: string; dial: string }[] = [
  { name: 'United Arab Emirates', dial: '+971' },
  { name: 'United States', dial: '+1' },
  { name: 'United Kingdom', dial: '+44' },
  { name: 'Canada', dial: '+1' },
  { name: 'Australia', dial: '+61' },
  { name: 'Singapore', dial: '+65' },
  { name: 'Saudi Arabia', dial: '+966' },
  { name: 'Qatar', dial: '+974' },
  { name: 'Kuwait', dial: '+965' },
  { name: 'Oman', dial: '+968' },
  { name: 'Germany', dial: '+49' },
  { name: 'New Zealand', dial: '+64' },
]

/* -------------------------------------------------------------------------- */
/* Buy enquiries › NRI, management choice, RM, video tour, maintenance quote   */
/* -------------------------------------------------------------------------- */

export function BuyEnquiryNriPanel({
  enquiryId,
  buyerId,
  buyerName,
  buyerEmail,
  propertyId,
  propertyTitle,
  propertyLocation,
}: {
  enquiryId: string
  buyerId?: string
  buyerName: string
  buyerEmail?: string
  propertyId?: string
  propertyTitle: string
  propertyLocation?: string
}) {
  const { record: care, save, ready } = useCareRecord<BuyEnquiryCare>('buyEnquiries', enquiryId)
  const { save: saveUser } = useCareRecord<UserCare>('users', buyerId)
  const rms = useStaff('nri_rm')
  const navigate = useNavigate()
  const [contract, setContract] = useState<NriContract | null>(null)
  const [toastNode, toast] = useToast()
  const author = readAdminSession()?.admin.name ?? 'Admin'

  useEffect(() => {
    if (!care.contractId) {
      setContract(null)
      return
    }
    careApi.contract(care.contractId).then(setContract).catch(() => setContract(null))
  }, [care.contractId])

  if (!ready) return null
  const nri = Boolean(care.nri)
  const management: ManagementChoice = care.management ?? 'buy_only'
  const services = care.services ?? []
  const history = care.history ?? []
  const log = (text: string) => [{ id: uid('H'), text, at: new Date().toISOString(), by: author }, ...history]
  const tour = care.videoTour

  const setManagement = (m: ManagementChoice) => {
    if (m === management) return
    void save({ management: m, history: log(m === 'buy_maintenance' ? 'Switched to Buy + Maintenance' : 'Switched to Buy only') })
  }

  const createQuote = async () => {
    const c = await careApi.createContract({
      enquiryId,
      ownerName: buyerName,
      ownerUserId: buyerId ?? null,
      country: care.country ?? '',
      dialCode: care.dialCode ?? '',
      phone: care.phone ?? '',
      email: buyerEmail ?? '',
      property: { id: propertyId ?? null, title: propertyTitle, city: propertyLocation ?? '', sizeSqft: 1400 },
      services,
      rmId: care.rmId ?? null,
    })
    await save({ contractId: c.id, history: log(`Maintenance contract ${c.id} created — quote pending`) })
    navigate(`/admin/nri/contracts/${c.id}?tab=quote`)
  }

  return (
    <CareCard
      icon={Globe2}
      tone="blue"
      title={
        <span className="flex flex-wrap items-center gap-2">
          NRI & maintenance
          {nri && <Pill tone="blue">NRI{care.country ? ` · ${care.country}` : ''}</Pill>}
        </span>
      }
      subtitle="Buyers see only Builtglory. No owner or seller details are shared."
    >
      {toastNode}
      <Switch
        id={`nri-${enquiryId}`}
        checked={nri}
        onChange={(v) => {
          void save({ nri: v, management: care.management ?? 'buy_only' })
          if (v) void saveUser({ nri: true, country: care.country })
        }}
        label="NRI buyer"
        description="Needs a Relationship Manager before anything else."
      />

      {nri && (
        <>
          {!care.rmId && (
            <p className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" /> Assign a Relationship Manager — required for NRI enquiries.
            </p>
          )}
          <div className="grid gap-3 @md:grid-cols-2">
            <Field label="Relationship Manager" htmlFor={`rm-${enquiryId}`}>
              <select
                id={`rm-${enquiryId}`}
                className={selectClass}
                aria-invalid={!care.rmId}
                value={care.rmId ?? ''}
                onChange={(e) => {
                  const rmId = e.target.value || null
                  void save({ rmId, history: log(rmId ? `Relationship Manager assigned: ${rms.find((r) => r.id === rmId)?.name}` : 'Relationship Manager removed') })
                  void saveUser({ advisorId: rmId, nri: true })
                }}
              >
                <option value="">Assign RM</option>
                {rms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Country of residence" htmlFor={`ctry-${enquiryId}`}>
              <select
                id={`ctry-${enquiryId}`}
                className={selectClass}
                value={care.country ?? ''}
                onChange={(e) => {
                  const c = COUNTRIES.find((x) => x.name === e.target.value)
                  void save({ country: e.target.value, dialCode: c?.dial ?? care.dialCode })
                  void saveUser({ country: e.target.value, nri: true })
                }}
              >
                <option value="">Select country</option>
                {COUNTRIES.map((c) => (
                  <option key={c.name}>{c.name}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-[96px_1fr] gap-3">
            <Field label="Dial code" htmlFor={`dial-${enquiryId}`}>
              <input id={`dial-${enquiryId}`} className={inputClass} value={care.dialCode ?? ''} onChange={(e) => void save({ dialCode: e.target.value })} />
            </Field>
            <Field label="Phone" htmlFor={`ph-${enquiryId}`}>
              <input id={`ph-${enquiryId}`} className={inputClass} value={care.phone ?? ''} onChange={(e) => void save({ phone: e.target.value })} />
            </Field>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-600">Management choice</p>
            <Segmented<ManagementChoice>
              label="Management choice"
              value={management}
              onChange={setManagement}
              options={[
                { key: 'buy_only', label: MANAGEMENT_LABEL.buy_only },
                { key: 'buy_maintenance', label: MANAGEMENT_LABEL.buy_maintenance },
              ]}
            />
          </div>

          {management === 'buy_maintenance' && (
            <fieldset className="space-y-2">
              <legend className="mb-1 text-xs font-medium text-slate-600">Selected services · {services.length}</legend>
              <div className="grid gap-1.5 @md:grid-cols-2">
                {NRI_SERVICES.map((s) => (
                  <label key={s.key} className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 accent-blue-600"
                      checked={services.includes(s.key)}
                      onChange={(e) => {
                        const next = new Set<NriServiceKey>(services)
                        if (e.target.checked) next.add(s.key)
                        else next.delete(s.key)
                        void save({ services: NRI_SERVICES.filter((x) => next.has(x.key)).map((x) => x.key) })
                      }}
                    />
                    {s.label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="space-y-3 rounded-lg border border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Video className="size-4 text-teal-700" aria-hidden="true" /> NRI video tour
              </p>
              {tour && <Pill tone={tour.status === 'done' ? 'green' : tour.status === 'cancelled' ? 'red' : 'blue'}>{tour.status === 'scheduled' ? `Scheduled ${fmtDate(tour.date)} · ${tour.time}` : tour.status === 'done' ? 'Done' : 'Cancelled'}</Pill>}
            </div>
            <div className="grid gap-3 @md:grid-cols-3">
              <Field label="Date" htmlFor={`vt-d-${enquiryId}`}>
                <input id={`vt-d-${enquiryId}`} type="date" className={inputClass} value={tour?.date ?? ''} onChange={(e) => void save({ videoTour: { date: e.target.value, time: tour?.time ?? '18:00', platform: tour?.platform ?? 'Google Meet', link: tour?.link ?? '', status: 'scheduled' } })} />
              </Field>
              <Field label="Time (IST)" htmlFor={`vt-t-${enquiryId}`}>
                <input id={`vt-t-${enquiryId}`} type="time" className={inputClass} value={tour?.time ?? ''} onChange={(e) => void save({ videoTour: { date: tour?.date ?? todayIso(), time: e.target.value, platform: tour?.platform ?? 'Google Meet', link: tour?.link ?? '', status: tour?.status ?? 'scheduled' } })} />
              </Field>
              <Field label="Status" htmlFor={`vt-s-${enquiryId}`}>
                <select id={`vt-s-${enquiryId}`} className={selectClass} disabled={!tour} value={tour?.status ?? 'scheduled'} onChange={(e) => tour && void save({ videoTour: { ...tour, status: e.target.value as 'scheduled' | 'done' | 'cancelled' } })}>
                  <option value="scheduled">Scheduled</option>
                  <option value="done">Done</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </Field>
            </div>
            <Field label="Meeting link" htmlFor={`vt-l-${enquiryId}`}>
              <input id={`vt-l-${enquiryId}`} className={inputClass} placeholder="https://meet.google.com/…" value={tour?.link ?? ''} onChange={(e) => void save({ videoTour: { date: tour?.date ?? todayIso(), time: tour?.time ?? '18:00', platform: tour?.platform ?? 'Google Meet', link: e.target.value, status: tour?.status ?? 'scheduled' } })} />
            </Field>
          </div>

          {management === 'buy_maintenance' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/60 px-4 py-3">
              <div className="min-w-0 text-sm">
                <p className="flex items-center gap-2 font-medium">
                  <BadgeIndianRupee className="size-4 text-blue-700" aria-hidden="true" /> Maintenance quote
                </p>
                {contract ? (
                  <p className="mt-0.5 text-slate-600">
                    {contract.id} · <Pill tone={NRI_STATUS_TONE[contract.status]}>{NRI_STATUS_LABEL[contract.status]}</Pill>
                  </p>
                ) : (
                  <p className="mt-0.5 text-slate-600">{care.rmId ? 'Create a quote from the selected services.' : 'Assign an RM first.'}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {contract ? (
                  <>
                    {contract.status === 'quote_sent' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const c = await careApi.saveContract(contract.id, { status: 'accepted', quote: { ...contract.quote!, acceptedAt: new Date().toISOString(), acceptedVia: 'call' } })
                          setContract(c)
                          void save({ history: log('Maintenance quote accepted') })
                          toast('Quote marked accepted')
                        }}
                      >
                        <Check className="size-4" /> Mark accepted
                      </Button>
                    )}
                    <Button size="sm" onClick={() => navigate(`/admin/nri/contracts/${contract.id}?tab=quote`)}>
                      {contract.status === 'quote_pending' ? 'Build & send quote' : 'Open contract'}
                    </Button>
                  </>
                ) : (
                  <Button size="sm" disabled={!care.rmId || services.length === 0} onClick={() => void createQuote()}>
                    Create quote
                  </Button>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {history.length > 0 && (
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <History className="size-3.5" aria-hidden="true" /> History
          </p>
          <ol className="relative space-y-3 border-l border-border pl-4">
            {history.map((h) => (
              <li key={h.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-card bg-primary" aria-hidden="true" />
                <p className={cn('text-sm', h.text.startsWith('Switched to Buy + Maintenance') && 'font-semibold text-blue-800')}>{h.text}</p>
                <p className="text-xs text-slate-600">
                  {h.by} · {fmtDateTime(h.at)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </CareCard>
  )
}

/* -------------------------------------------------------------------------- */
/* Sell requests › journey that matches the app's Sell History screen          */
/* -------------------------------------------------------------------------- */

export function SellJourneyPanel({
  requestId,
  backendStatus,
  submittedAt,
  askingPrice,
}: {
  requestId: string
  backendStatus: string
  submittedAt: string
  askingPrice?: number
}) {
  const { record: care, save, ready } = useCareRecord<SellCare>('sellRequests', requestId)
  const { settings } = useCareSettings()
  const now = useNow(30_000)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [reason, setReason] = useState('')
  if (!ready) return null
  const j = journeyFrom(care, backendStatus)
  const set = (patch: Partial<SellJourney>) => void save({ journey: { ...j, ...patch } })
  const offerWindow = (settings?.sla.offerDueHours ?? 48) * 3_600_000
  const dueAt = j.verifiedAt ? new Date(j.verifiedAt).getTime() + offerWindow : null
  const daysToSell = j.status === 'sold' && j.saleDate ? Math.max(1, Math.round((new Date(j.saleDate).getTime() - new Date(submittedAt).getTime()) / 86_400_000)) : null

  const moveTo = (status: SellJourneyStatus) => {
    const patch: Partial<SellJourney> = { status }
    if (status === 'offer_due' && !j.verifiedAt) {
      const v = new Date().toISOString()
      patch.verifiedAt = v
      patch.offerExpectedBy = new Date(Date.now() + offerWindow).toISOString()
    }
    if (status === 'offer_sent' && !j.offerSentAt) patch.offerSentAt = new Date().toISOString()
    if (status === 'sold' && !j.saleDate) patch.saleDate = todayIso()
    set(patch)
  }

  const idx = SELL_JOURNEY.findIndex((s) => s.key === j.status)
  const next = idx >= 0 && idx < SELL_JOURNEY.length - 1 ? SELL_JOURNEY[idx + 1] : null
  const reviewIdx = SELL_REVIEW_STEPS.findIndex((s) => s.key === (j.reviewStep ?? 'submitted'))
  const canNext =
    next?.key === 'offer_due'
      ? reviewIdx === SELL_REVIEW_STEPS.length - 1
      : next?.key === 'offer_sent'
        ? Boolean(j.offerAmount)
        : next?.key === 'sold'
          ? Boolean(j.salePrice && j.registrationNo)
          : true

  return (
    <CareCard
      icon={BadgeIndianRupee}
      tone="blue"
      title={
        <span className="flex flex-wrap items-center gap-2">
          Sell status <Pill tone={SELL_JOURNEY_TONE[j.status]}>{SELL_JOURNEY_LABEL[j.status]}</Pill>
        </span>
      }
      subtitle="What the seller sees on the Sell History screen"
      actions={
        j.status === 'offer_due' && dueAt ? (
          <Pill tone={dueAt - now <= 0 ? 'red' : dueAt - now < 12 * 3_600_000 ? 'amber' : 'green'}>
            {dueAt - now <= 0 ? `Offer overdue by ${duration(now - dueAt)}` : `Offer due in ${duration(dueAt - now)}`}
          </Pill>
        ) : undefined
      }
      bodyClassName="space-y-5"
    >
      {j.status === 'draft' ? (
        <p className="rounded-lg bg-muted px-4 py-3 text-sm">The seller started this request but has not submitted it yet. Follow up from Sell Requests › Drafts.</p>
      ) : j.status === 'withdrawn' ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-900">
          <span>Withdrawn / Rejected{j.withdrawnReason ? ` — ${j.withdrawnReason}` : ''}</span>
          <Button size="sm" variant="outline" onClick={() => set({ status: 'in_review', reviewStep: 'submitted', withdrawnReason: null })}>
            Reopen
          </Button>
        </div>
      ) : (
        <>
          <div className="rounded-lg bg-muted/50 px-2 py-3">
            <Stepper steps={SELL_JOURNEY} current={j.status as (typeof SELL_JOURNEY)[number]['key']} />
          </div>

          {j.status === 'in_review' && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-600">In review — current step</p>
              <div role="radiogroup" aria-label="Review step" className="grid grid-cols-2 gap-2 @lg:grid-cols-4">
                {SELL_REVIEW_STEPS.map((s, i) => (
                  <button
                    key={s.key}
                    type="button"
                    role="radio"
                    aria-checked={j.reviewStep === s.key || (!j.reviewStep && i === 0)}
                    onClick={() => set({ reviewStep: s.key as SellReviewStep })}
                    className={cn(
                      'flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm transition-colors',
                      i === reviewIdx ? 'border-primary bg-blue-50 font-medium text-primary' : 'border-border hover:bg-muted',
                    )}
                  >
                    <span className={cn('flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold', i <= reviewIdx ? 'bg-primary text-white' : 'bg-slate-200 text-slate-600')} aria-hidden="true">
                      {i < reviewIdx ? <Check className="size-3" /> : i + 1}
                    </span>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-3 @md:grid-cols-3">
            <Field label="Offer expected by" htmlFor={`oe-${requestId}`}>
              <input id={`oe-${requestId}`} type="date" className={inputClass} value={(j.offerExpectedBy ?? '').slice(0, 10)} onChange={(e) => set({ offerExpectedBy: e.target.value })} />
            </Field>
            <Field label="Offer amount (₹)" htmlFor={`oa-${requestId}`} hint={askingPrice ? `Asking ${inr(askingPrice)}` : undefined}>
              <input id={`oa-${requestId}`} type="number" min={0} className={inputClass} value={j.offerAmount ?? ''} onChange={(e) => set({ offerAmount: e.target.value ? Number(e.target.value) : null })} />
            </Field>
            <Field label="Offer sent on" htmlFor={`os-${requestId}`}>
              <input id={`os-${requestId}`} type="date" className={inputClass} value={(j.offerSentAt ?? '').slice(0, 10)} onChange={(e) => set({ offerSentAt: e.target.value || null })} />
            </Field>
          </div>

          {(j.status === 'offer_sent' || j.status === 'sold') && (
            <div className="space-y-3 rounded-lg border border-border p-4">
              <p className="text-sm font-medium">Sale record</p>
              <div className="grid gap-3 @md:grid-cols-3">
                <Field label="Sale price (₹)" htmlFor={`sp-${requestId}`}>
                  <input id={`sp-${requestId}`} type="number" min={0} className={inputClass} value={j.salePrice ?? ''} onChange={(e) => set({ salePrice: e.target.value ? Number(e.target.value) : null })} />
                </Field>
                <Field label="Sale date" htmlFor={`sd-${requestId}`}>
                  <input id={`sd-${requestId}`} type="date" className={inputClass} value={j.saleDate ?? ''} onChange={(e) => set({ saleDate: e.target.value || null })} />
                </Field>
                <Field label="Registration number" htmlFor={`rg-${requestId}`}>
                  <input id={`rg-${requestId}`} className={inputClass} value={j.registrationNo ?? ''} onChange={(e) => set({ registrationNo: e.target.value })} />
                </Field>
              </div>
              <dl className="grid gap-3 @md:grid-cols-3">
                <KV label="Buyer">Builtglory (always)</KV>
                <KV label="Days to sell">{daysToSell ?? '—'}</KV>
                <KV label="Submitted">{fmtDate(submittedAt)}</KV>
              </dl>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <Button size="sm" variant="outline" className="text-red-700" onClick={() => setWithdrawOpen(true)}>
              Withdraw / Reject
            </Button>
            {next && (
              <Button size="sm" disabled={!canNext} onClick={() => moveTo(next.key)} title={!canNext ? 'Complete the current step first' : undefined}>
                Move to {next.label}
              </Button>
            )}
          </div>
          {next && !canNext && (
            <p className="text-right text-xs text-slate-600">
              {next.key === 'offer_due' ? 'Finish the site inspection step first.' : next.key === 'offer_sent' ? 'Enter the offer amount first.' : 'Enter the sale price and registration number first.'}
            </p>
          )}
        </>
      )}

      {withdrawOpen && (
        <Modal
          title="Withdraw or reject this request?"
          onClose={() => setWithdrawOpen(false)}
          footer={
            <>
              <Button variant="outline" onClick={() => setWithdrawOpen(false)}>
                Keep
              </Button>
              <Button
                variant="destructive"
                disabled={!reason.trim()}
                onClick={() => {
                  set({ status: 'withdrawn', withdrawnReason: reason.trim() })
                  setWithdrawOpen(false)
                }}
              >
                Confirm
              </Button>
            </>
          }
        >
          <Field label="Reason (shown in Sell History)" htmlFor={`wr-${requestId}`}>
            <textarea id={`wr-${requestId}`} rows={3} className={textareaClass} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </Modal>
      )}
    </CareCard>
  )
}

export function ContractLink({ id }: { id: string }) {
  return (
    <Link to={`/admin/nri/contracts/${id}`} className="font-medium text-primary hover:underline">
      {id}
    </Link>
  )
}
