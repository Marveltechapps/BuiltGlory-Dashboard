import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowUpRight, Car, ChevronDown, ChevronUp, Video } from 'lucide-react'
import {
  CALLBACK_SOURCE_LABEL,
  MANAGEMENT_LABEL,
  SELL_JOURNEY_LABEL,
  SELL_JOURNEY_TONE,
  SELL_PROPERTY_TYPES,
  SELL_REVIEW_STEPS,
  VISIT_TYPE_LABEL,
  careApi,
  isSeniorSource,
  journeyFrom,
  sellPropertyTypeFrom,
  type BuyEnquiryCare,
  type CallbackCare,
  type CareAlert,
  type SellCare,
  type SellDraft,
  type VisitCare,
} from '@/api/adminCare'
import { readAdminSession } from '@/api/admin'
import { Button } from '@/components/base/button'
import { cn } from '@/lib/utils'
import { EmptyNote, Pill, SlaChip, duration, durationShort, fmtDate, timeAgo } from './CareUi'
import { useCareAlerts, useCareRecord, useCareSettings, useNow, useStaff } from './careStore'

export function CallbackCareChips({ callbackId }: { callbackId: string }) {
  const { record: care } = useCareRecord<CallbackCare>('callbacks', callbackId)
  const { settings } = useCareSettings()
  if (!care.source) return null
  const senior = isSeniorSource(care.source)
  const mins = senior ? (settings?.sla.seniorResponseMins ?? 30) : (settings?.sla.enquiryResponseMins ?? 60)
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1">
      <Pill tone={senior ? 'purple' : care.source === 'nri_enquiry' ? 'blue' : 'teal'}>{CALLBACK_SOURCE_LABEL[care.source]}</Pill>
      <SlaChip compact startAt={care.slaStartAt} windowMs={mins * 60_000} doneAt={care.respondedAt} />
    </span>
  )
}

export function VisitCareChips({ visitId }: { visitId: string }) {
  const { record, ready } = useCareRecord<VisitCare>('visits', visitId)
  const staff = useStaff()
  if (!ready) return null
  const type = record.type ?? 'site_visit'
  const advisor = staff.find((s) => s.id === record.advisorId)
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1">
      {type !== 'site_visit' && (
        <Pill tone={type === 'nri_video_tour' ? 'blue' : 'teal'} icon={type === 'nri_video_tour' ? Video : Car}>
          {VISIT_TYPE_LABEL[type]}
          {type === 'senior_pickup' && record.pickup?.time ? ` ${record.pickup.time}` : ''}
        </Pill>
      )}
      {advisor ? (
        <span className="text-xs text-slate-600">Advisor: {advisor.name}</span>
      ) : (
        <Pill tone="red" icon={AlertTriangle}>
          No advisor
        </Pill>
      )}
    </span>
  )
}

export function BuyEnquiryChips({ enquiryId }: { enquiryId: string }) {
  const { record } = useCareRecord<BuyEnquiryCare>('buyEnquiries', enquiryId)
  if (!record.nri) return null
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1">
      <Pill tone="blue">NRI{record.country ? ` · ${record.country}` : ''}</Pill>
      {record.management === 'buy_maintenance' && <Pill tone="purple">{MANAGEMENT_LABEL.buy_maintenance}</Pill>}
      {!record.rmId && (
        <Pill tone="red" icon={AlertTriangle}>
          No RM
        </Pill>
      )}
    </span>
  )
}

export function SellCareChips({ requestId }: { requestId: string }) {
  const { record: care } = useCareRecord<SellCare>('sellRequests', requestId)
  if (!care.senior) return null
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1">
      <Pill tone="purple">Senior · Assisted</Pill>
      {care.priority && care.priority !== 'normal' && <Pill tone={care.priority === 'urgent' ? 'red' : 'amber'}>{care.priority === 'urgent' ? 'Urgent' : 'High'}</Pill>}
    </span>
  )
}

export function SellTypeCell({ requestId, fallback }: { requestId: string; fallback: string }) {
  const { record: care } = useCareRecord<SellCare>('sellRequests', requestId)
  const key = care.propertyType ?? sellPropertyTypeFrom(fallback)
  return <span className="text-sm">{SELL_PROPERTY_TYPES.find((t) => t.key === key)?.label ?? '—'}</span>
}

export function SellJourneyCell({ requestId, backendStatus }: { requestId: string; backendStatus: string }) {
  const { record: care } = useCareRecord<SellCare>('sellRequests', requestId)
  const { settings } = useCareSettings()
  const now = useNow(30_000)
  const j = journeyFrom(care, backendStatus)
  const due = j.status === 'offer_due' && j.verifiedAt ? new Date(j.verifiedAt).getTime() + (settings?.sla.offerDueHours ?? 48) * 3_600_000 : null
  return (
    <div className="flex flex-col items-start gap-1">
      <Pill tone={SELL_JOURNEY_TONE[j.status]}>{SELL_JOURNEY_LABEL[j.status]}</Pill>
      {j.status === 'in_review' && <span className="text-xs text-slate-600">{SELL_REVIEW_STEPS.find((s) => s.key === (j.reviewStep ?? 'submitted'))?.label}</span>}
      {due && (
        <span className={cn('text-xs font-medium', due - now <= 0 ? 'text-red-700' : due - now < 12 * 3_600_000 ? 'text-amber-700' : 'text-slate-600')}>
          {due - now <= 0 ? `Overdue ${durationShort(now - due)}` : `${durationShort(due - now)} left of 48h`}
        </span>
      )}
    </div>
  )
}

/** Sell requests started in the app but not submitted. */
export function SellDraftsTable() {
  const [rows, setRows] = useState<SellDraft[] | null>(null)
  const author = readAdminSession()?.admin.name ?? 'Admin'
  useEffect(() => {
    careApi.drafts().then(setRows).catch(() => setRows([]))
  }, [])
  if (!rows) return <div className="h-40 animate-pulse rounded-xl bg-card" />
  if (rows.length === 0) return <EmptyNote>No drafts right now.</EmptyNote>
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="w-full min-w-[860px] text-sm">
        <thead className="bg-muted">
          <tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-600">
            <th className="px-4 py-3">Seller</th>
            <th className="px-4 py-3">Property</th>
            <th className="px-4 py-3">Stopped at</th>
            <th className="px-4 py-3">Progress</th>
            <th className="px-4 py-3">Last activity</th>
            <th className="px-4 py-3">Follow-up</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => {
            const last = d.followUps[0]
            return (
              <tr key={d.id} className="border-t border-border">
                <td className="px-4 py-3">
                  <p className="font-medium">{d.sellerName}</p>
                  <p className="text-xs text-slate-600">
                    {d.phone} · {d.id}
                  </p>
                </td>
                <td className="px-4 py-3">
                  {SELL_PROPERTY_TYPES.find((t) => t.key === d.propertyType)?.label} · {d.city}
                </td>
                <td className="px-4 py-3">{d.lastStep}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-24 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${d.progress}%` }} />
                    </div>
                    <span className="text-xs text-slate-600">{d.progress}%</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-700">{timeAgo(d.updatedAt)}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-col items-start gap-1">
                    {last && <span className="text-xs text-slate-600">{fmtDate(last.at)} · {last.note}</span>}
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => window.open(`https://wa.me/${d.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${d.sellerName.split(' ')[0]}, you started selling your property on Builtglory. Need any help finishing it?`)}`, '_blank')}>
                        WhatsApp
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          const next = await careApi.saveDraft(d.id, { followUps: [{ at: new Date().toISOString(), by: author, note: 'Followed up by phone' }, ...d.followUps] })
                          setRows((r) => (r ?? []).map((x) => (x.id === d.id ? next : x)))
                        }}
                      >
                        Log follow-up
                      </Button>
                    </div>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** Red/amber strip listing live SLA breaches for one or more alert kinds. */
export function CareAlertBanner({ kinds, title }: { kinds: CareAlert['kind'][]; title: string }) {
  const alerts = useCareAlerts(kinds)
  const now = useNow(30_000)
  const [open, setOpen] = useState(false)
  const breached = alerts.filter((a) => a.breached)
  const risk = alerts.filter((a) => a.atRisk)
  if (breached.length === 0 && risk.length === 0) return null
  const list = [...breached, ...risk]
  const shown = open ? list : list.slice(0, 3)
  return (
    <div className={cn('rounded-lg border px-4 py-3', breached.length ? 'border-red-200 bg-red-50 text-red-900' : 'border-amber-200 bg-amber-50 text-amber-900')} role="status">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium">
          <AlertTriangle className="size-4" aria-hidden="true" />
          {title}: {breached.length > 0 && `${breached.length} overdue`}
          {breached.length > 0 && risk.length > 0 && ' · '}
          {risk.length > 0 && `${risk.length} due soon`}
        </p>
        <Link to="/admin/settings/sla" className="text-xs font-medium underline underline-offset-2">
          SLA & escalation
        </Link>
      </div>
      <ul className="mt-2 space-y-1.5">
        {shown.map((a) => {
          const left = new Date(a.dueAt).getTime() - now
          return (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-white/70 px-3 py-2 text-sm">
              <Link to={a.route} className="min-w-0 flex-1 truncate font-medium text-foreground hover:underline">
                {a.title}
              </Link>
              <span className="flex flex-wrap items-center gap-2">
                <Pill tone={a.breached ? 'red' : 'amber'}>{a.breached ? `Overdue ${duration(left)}` : `${duration(left)} left`}</Pill>
                {a.escalation?.toName && (
                  <span className="inline-flex items-center gap-1 text-xs text-slate-700">
                    <ArrowUpRight className="size-3" aria-hidden="true" /> {a.escalation.toName}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {list.length > 3 && (
        <button type="button" className="mt-2 inline-flex items-center gap-1 text-xs font-medium underline" onClick={() => setOpen((o) => !o)}>
          {open ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
          {open ? 'Show less' : `Show ${list.length - 3} more`}
        </button>
      )}
    </div>
  )
}
