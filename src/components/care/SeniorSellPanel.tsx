import { useRef, useState } from 'react'
import { AlertTriangle, Camera, Check, HeartHandshake, PhoneCall, Plus, Upload } from 'lucide-react'
import {
  DOCUMENT_TAXONOMY,
  SELL_PROPERTY_TYPES,
  careApi,
  sellPropertyTypeFrom,
  type CareSettings,
  type SellCare,
  type SellStageKey,
  type UserCare,
} from '@/api/adminCare'
import { Button } from '@/components/base/button'
import { cn } from '@/lib/utils'
import {
  CareCard,
  Field,
  Pill,
  SlaChip,
  Switch,
  Tabs,
  duration,
  filesToDataUrls,
  fmtDate,
  fmtDateTime,
  inputClass,
  selectClass,
  todayIso,
  useToast,
} from './CareUi'
import { useCareRecord, useCareSettings, useNow, useStaff } from './careStore'

const H = 3_600_000
const D = 86_400_000

export interface SellStageRow {
  key: SellStageKey
  label: string
  target: string
  due: number | null
  doneAt: string | null
  state: 'done' | 'late' | 'due_soon' | 'on_track' | 'waiting'
}

export function computeSellStages(care: SellCare, sla: CareSettings['sla'] | undefined, now: number): SellStageRow[] {
  const s = sla ?? { advisorCallHours: 24, docPickupHours: 24, inspectionDays: 2, legalDays: 3 }
  const start = care.tracker?.startAt ? new Date(care.tracker.startAt).getTime() : now
  const done = care.tracker?.done ?? {}
  const t = (k: SellStageKey) => (done[k] ? new Date(done[k] as string).getTime() : null)
  const dueAdvisor = start + (s.advisorCallHours ?? 24) * H
  const duePickup = start + (s.docPickupHours ?? 24) * H
  const dueInspection = (t('doc_pickup') ?? duePickup) + (s.inspectionDays ?? 2) * D
  const dueLegal = (t('site_inspection') ?? dueInspection) + (s.legalDays ?? 3) * D
  const rows: Omit<SellStageRow, 'state'>[] = [
    { key: 'advisor_call', label: 'Advisor call', target: `Within ${s.advisorCallHours ?? 24} hours`, due: dueAdvisor, doneAt: done.advisor_call ?? null },
    { key: 'doc_pickup', label: 'Document pickup', target: `Within ${s.docPickupHours ?? 24} hours`, due: duePickup, doneAt: done.doc_pickup ?? null },
    { key: 'site_inspection', label: 'Site inspection', target: `1–${s.inspectionDays ?? 2} days after pickup`, due: dueInspection, doneAt: done.site_inspection ?? null },
    { key: 'legal', label: 'Legal verification', target: `2–${s.legalDays ?? 3} days after inspection`, due: dueLegal, doneAt: done.legal ?? null },
    { key: 'offer', label: 'Offer', target: 'After legal verification', due: null, doneAt: done.offer ?? null },
  ]
  return rows.map((r, i) => {
    if (r.doneAt) return { ...r, state: 'done' }
    const prereq = i >= 2 ? rows[i - 1]!.doneAt : true
    if (!prereq) return { ...r, state: 'waiting' }
    if (r.due === null) return { ...r, state: 'on_track' }
    const left = r.due - now
    return { ...r, state: left <= 0 ? 'late' : left < 6 * H ? 'due_soon' : 'on_track' }
  })
}

type PanelTab = 'tracker' | 'pickup' | 'photos'

export function SeniorSellPanel({
  requestId,
  sellerId,
  sellerName,
  propertyType,
  address,
  onPhotosAdded,
}: {
  requestId: string
  sellerId?: string
  sellerName: string
  propertyType?: string
  address?: string
  onPhotosAdded?: (urls: string[]) => void
}) {
  const { record: care, save, ready } = useCareRecord<SellCare>('sellRequests', requestId)
  const { save: saveUser } = useCareRecord<UserCare>('users', sellerId)
  const { settings } = useCareSettings()
  const executives = useStaff('field_executive')
  const now = useNow(30_000)
  const [tab, setTab] = useState<PanelTab>('tracker')
  const [toastNode, toast] = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  if (!ready) return null

  const type = care.propertyType ?? sellPropertyTypeFrom(propertyType)
  const stages = computeSellStages(care, settings?.sla, now)
  const late = stages.filter((s) => s.state === 'late')
  const callbackWindow = (settings?.sla.sellCallbackMins ?? 30) * 60_000

  const markStage = (key: SellStageKey, doneFlag: boolean) => {
    const doneMap = { ...(care.tracker?.done ?? {}) }
    if (doneFlag) doneMap[key] = new Date().toISOString()
    else delete doneMap[key]
    void save({ tracker: { startAt: care.tracker?.startAt ?? new Date().toISOString(), done: doneMap } })
  }

  const pickup = care.pickup ?? null
  const setPickup = (patch: Partial<NonNullable<SellCare['pickup']>>) =>
    void save({
      pickup: {
        slotDate: todayIso(),
        slotWindow: '10:00 – 12:00',
        address: address ?? '',
        executiveId: executives[0]?.id ?? null,
        status: 'scheduled',
        collected: [],
        ...(pickup ?? {}),
        ...patch,
      },
    })
  const totalDocs = DOCUMENT_TAXONOMY.reduce((t, g) => t + g.items.length, 0)
  const collected = new Set(pickup?.collected ?? [])

  const visit = care.photoVisit ?? null
  const setVisit = (patch: Partial<NonNullable<SellCare['photoVisit']>>) =>
    void save({
      photoVisit: {
        photographerId: executives[0]?.id ?? null,
        scheduledAt: new Date(Date.now() + D).toISOString().slice(0, 16),
        status: 'scheduled',
        uploaded: 0,
        ...(visit ?? {}),
        ...patch,
      },
    })

  return (
    <CareCard
      icon={HeartHandshake}
      tone="purple"
      title={
        <span className="flex flex-wrap items-center gap-2">
          Senior Citizen assisted
          {care.senior && care.priority && care.priority !== 'normal' && (
            <Pill tone={care.priority === 'urgent' ? 'red' : 'amber'}>{care.priority === 'urgent' ? 'Urgent' : 'High'} priority</Pill>
          )}
        </span>
      }
      subtitle={care.senior ? 'In the senior priority queue on Sell Requests' : 'Turn on to add this seller to the priority queue'}
      actions={
        late.length > 0 ? (
          <Pill tone="red" icon={AlertTriangle}>
            {late.length} stage{late.length > 1 ? 's' : ''} late
          </Pill>
        ) : undefined
      }
      bodyClassName="space-y-5"
    >
      {toastNode}
      <div className="grid gap-4 @md:grid-cols-2 @md:items-end">
        <div className="rounded-lg border border-border px-4 py-3">
        <Switch
          id={`sr-senior-${requestId}`}
          checked={Boolean(care.senior)}
          onChange={(senior) => {
            void save({
              senior,
              priority: care.priority ?? 'high',
              tracker: care.tracker ?? { startAt: new Date().toISOString(), done: {} },
            })
            if (senior) void saveUser({ senior: true })
          }}
          label="Senior Citizen assisted"
          description="Adds the stage tracker with SLA alerts."
        />
        </div>
        {care.senior && (
          <Field label="Priority" htmlFor={`sr-pr-${requestId}`}>
            <select
              id={`sr-pr-${requestId}`}
              className={selectClass}
              value={care.priority ?? 'high'}
              onChange={(e) => void save({ priority: e.target.value as SellCare['priority'] })}
            >
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="normal">Normal</option>
            </select>
          </Field>
        )}
      </div>

      <div className="grid gap-4 @md:grid-cols-2">
        <Field label="Property type" htmlFor={`sr-type-${requestId}`} hint="Replaces Sub-Type on the Sell Requests list.">
          <select
            id={`sr-type-${requestId}`}
            className={selectClass}
            value={type}
            onChange={(e) => void save({ propertyType: e.target.value as SellCare['propertyType'] })}
          >
            {SELL_PROPERTY_TYPES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-600">Callback from Property Details card</p>
          {care.cardCallback ? (
            <div className="flex min-h-9 flex-wrap items-center gap-2">
              <SlaChip startAt={care.cardCallback.requestedAt} windowMs={callbackWindow} doneAt={care.cardCallback.respondedAt} />
              {!care.cardCallback.respondedAt && (
                <Button
                  size="sm"
                  onClick={() => void save({ cardCallback: { ...care.cardCallback!, respondedAt: new Date().toISOString() } })}
                >
                  <PhoneCall className="size-3.5" /> Mark called
                </Button>
              )}
              <span className="text-xs text-slate-600">Requested {fmtDateTime(care.cardCallback.requestedAt)}</span>
            </div>
          ) : (
            <Button
              size="sm"
              variant="outline"
              className="h-9"
              onClick={() => void save({ cardCallback: { requestedAt: new Date().toISOString(), respondedAt: null } })}
            >
              <Plus className="size-4" /> Log callback request
            </Button>
          )}
        </div>
      </div>

      {care.senior && (
        <>
          <Tabs<PanelTab>
            label="Senior seller workflow"
            value={tab}
            onChange={setTab}
            tabs={[
              { key: 'tracker', label: 'Stage tracker', count: late.length, tone: 'red' },
              { key: 'pickup', label: 'Document pickup', count: pickup ? collected.size : undefined },
              { key: 'photos', label: 'Photo visit' },
            ]}
          />

          {tab === 'tracker' && (
            <ol className="divide-y divide-border rounded-lg border border-border">
              {stages.map((s, i) => (
                <li key={s.key} className={cn('grid grid-cols-[28px_1fr_auto] items-center gap-3 px-4 py-3', s.state === 'late' && 'bg-red-50')}>
                  <span
                    className={cn(
                      'flex size-7 items-center justify-center rounded-full text-xs font-semibold',
                      s.state === 'done' && 'bg-green-600 text-white',
                      s.state === 'late' && 'bg-red-600 text-white',
                      s.state === 'due_soon' && 'bg-amber-500 text-white',
                      s.state === 'on_track' && 'bg-blue-600 text-white',
                      s.state === 'waiting' && 'bg-slate-200 text-slate-600',
                    )}
                  >
                    {s.state === 'done' ? <Check className="size-3.5" aria-hidden="true" /> : i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{s.label}</p>
                    <p className="text-xs text-slate-600">
                      {s.target}
                      {s.due && !s.doneAt && s.state !== 'waiting' ? ` · due ${fmtDateTime(new Date(s.due).toISOString())}` : ''}
                      {s.doneAt ? ` · done ${fmtDateTime(s.doneAt)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {s.state === 'late' && s.due && <Pill tone="red">Late {duration(now - s.due)}</Pill>}
                    {s.state === 'due_soon' && s.due && <Pill tone="amber">{duration(s.due - now)} left</Pill>}
                    {s.state === 'on_track' && s.due && <Pill tone="blue">{duration(s.due - now)} left</Pill>}
                    {s.state === 'waiting' && <Pill>Waiting</Pill>}
                    {s.state === 'done' ? (
                      <Button size="sm" variant="ghost" onClick={() => markStage(s.key, false)}>
                        Undo
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" disabled={s.state === 'waiting'} onClick={() => markStage(s.key, true)}>
                        Mark done
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}

          {tab === 'pickup' && (
            <div className="space-y-4">
              {!pickup ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border px-4 py-3 text-sm">
                  <span>Book a doorstep document pickup for {sellerName}.</span>
                  <Button size="sm" onClick={() => setPickup({})}>
                    <Plus className="size-4" /> Book pickup
                  </Button>
                </div>
              ) : (
                <>
                  <div className="grid gap-3 @md:grid-cols-3">
                    <Field label="Slot date" htmlFor={`pu-d-${requestId}`}>
                      <input id={`pu-d-${requestId}`} type="date" className={inputClass} value={pickup.slotDate} onChange={(e) => setPickup({ slotDate: e.target.value })} />
                    </Field>
                    <Field label="Time window" htmlFor={`pu-w-${requestId}`}>
                      <select id={`pu-w-${requestId}`} className={selectClass} value={pickup.slotWindow} onChange={(e) => setPickup({ slotWindow: e.target.value })}>
                        {['08:00 – 10:00', '10:00 – 12:00', '12:00 – 14:00', '14:00 – 16:00', '16:00 – 18:00'].map((w) => (
                          <option key={w}>{w}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Field executive" htmlFor={`pu-e-${requestId}`}>
                      <select id={`pu-e-${requestId}`} className={selectClass} value={pickup.executiveId ?? ''} onChange={(e) => setPickup({ executiveId: e.target.value || null })}>
                        <option value="">Unassigned</option>
                        {executives.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <div className="grid gap-3 @md:grid-cols-[1fr_180px]">
                    <Field label="Pickup address" htmlFor={`pu-a-${requestId}`}>
                      <input id={`pu-a-${requestId}`} className={inputClass} value={pickup.address} onChange={(e) => setPickup({ address: e.target.value })} />
                    </Field>
                    <Field label="Status" htmlFor={`pu-s-${requestId}`}>
                      <select
                        id={`pu-s-${requestId}`}
                        className={selectClass}
                        value={pickup.status}
                        onChange={(e) => {
                          const status = e.target.value as NonNullable<SellCare['pickup']>['status']
                          setPickup({ status })
                          if (status === 'collected' && !care.tracker?.done?.doc_pickup) markStage('doc_pickup', true)
                        }}
                      >
                        <option value="scheduled">Scheduled</option>
                        <option value="on_the_way">On the way</option>
                        <option value="collected">Collected</option>
                        <option value="missed">Missed</option>
                      </select>
                    </Field>
                  </div>
                  <div className="rounded-lg border border-border">
                    <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                      <p className="text-sm font-medium">Documents collected</p>
                      <Pill tone={collected.size === totalDocs ? 'green' : 'slate'}>
                        {collected.size} of {totalDocs}
                      </Pill>
                    </div>
                    <div className="grid gap-x-6 gap-y-4 p-4 @md:grid-cols-2">
                      {DOCUMENT_TAXONOMY.map((g) => (
                        <fieldset key={g.group} className="space-y-1.5">
                          <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">{g.group}</legend>
                          {g.items.map((d) => (
                            <label key={d.key} className="flex cursor-pointer items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                className="size-4 accent-[var(--color-primary)]"
                                checked={collected.has(d.key)}
                                onChange={(e) => {
                                  const next = new Set(collected)
                                  if (e.target.checked) next.add(d.key)
                                  else next.delete(d.key)
                                  setPickup({ collected: [...next] })
                                }}
                              />
                              {d.label}
                            </label>
                          ))}
                        </fieldset>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'photos' && (
            <div className="space-y-4">
              {!visit ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border px-4 py-3 text-sm">
                  <span>Schedule a photographer to shoot the home for the listing.</span>
                  <Button size="sm" onClick={() => setVisit({})}>
                    <Camera className="size-4" /> Schedule home visit
                  </Button>
                </div>
              ) : (
                <>
                  <div className="grid gap-3 @md:grid-cols-3">
                    <Field label="Photographer" htmlFor={`pv-p-${requestId}`}>
                      <select id={`pv-p-${requestId}`} className={selectClass} value={visit.photographerId ?? ''} onChange={(e) => setVisit({ photographerId: e.target.value || null })}>
                        <option value="">Unassigned</option>
                        {executives.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Schedule" htmlFor={`pv-t-${requestId}`}>
                      <input
                        id={`pv-t-${requestId}`}
                        type="datetime-local"
                        className={inputClass}
                        value={visit.scheduledAt.slice(0, 16)}
                        onChange={(e) => setVisit({ scheduledAt: e.target.value })}
                      />
                    </Field>
                    <Field label="Status" htmlFor={`pv-s-${requestId}`}>
                      <select
                        id={`pv-s-${requestId}`}
                        className={selectClass}
                        value={visit.status}
                        onChange={(e) => setVisit({ status: e.target.value as NonNullable<SellCare['photoVisit']>['status'] })}
                      >
                        <option value="scheduled">Scheduled</option>
                        <option value="done">Done</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </Field>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/60 px-4 py-3">
                    <div className="text-sm">
                      <p className="font-medium">Upload photos to the listing</p>
                      <p className="text-xs text-slate-600">
                        {visit.uploaded ? `${visit.uploaded} uploaded from this visit · ` : ''}Photos are added straight to this request's listing.
                      </p>
                    </div>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      aria-label="Choose photos"
                      onChange={async (e) => {
                        const files = e.target.files
                        if (!files?.length) return
                        setUploading(true)
                        try {
                          const urls = await filesToDataUrls(files)
                          await careApi.addSellRequestPhotos(requestId, urls)
                          setVisit({ uploaded: (visit.uploaded ?? 0) + urls.length, status: 'done' })
                          onPhotosAdded?.(urls)
                          toast(`${urls.length} photo${urls.length > 1 ? 's' : ''} added to the listing`)
                        } catch {
                          toast('Could not upload photos')
                        } finally {
                          setUploading(false)
                          if (fileRef.current) fileRef.current.value = ''
                        }
                      }}
                    />
                    <Button size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                      <Upload className="size-4" /> {uploading ? 'Uploading…' : 'Upload photos'}
                    </Button>
                  </div>
                  <p className="text-xs text-slate-600">Visit on {fmtDate(visit.scheduledAt)}</p>
                </>
              )}
            </div>
          )}
        </>
      )}
    </CareCard>
  )
}
