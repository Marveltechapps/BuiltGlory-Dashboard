import { useState } from 'react'
import { AlertTriangle, Car, FileCheck2, PhoneCall, Plus, Video } from 'lucide-react'
import {
  CALLBACK_OUTCOMES,
  CALLBACK_SOURCES,
  CALLBACK_SOURCE_LABEL,
  PICKUP_STATUS_LABELS,
  STAFF_ROLE_LABEL,
  TASK_STATUS_LABELS,
  VISIT_TYPES,
  isSeniorSource,
  type CallbackCare,
  type CallbackCareSource,
  type CallbackOutcome,
  type CareVisitType,
  type PickupStatus,
  type StaffRole,
  type TaskStatus,
  type UserCare,
  type VisitCare,
} from '@/api/adminCare'
import { readAdminSession } from '@/api/admin'
import { Button } from '@/components/base/button'
import {
  CareCard,
  Field,
  Pill,
  Segmented,
  SlaChip,
  fmtDateTime,
  inputClass,
  selectClass,
  textareaClass,
  todayIso,
  uid,
} from './CareUi'
import { useCareRecord, useCareSettings, useStaff } from './careStore'

const SOURCE_STAFF: Record<CallbackCareSource, StaffRole[]> = {
  senior_buying: ['senior_advisor', 'advisor'],
  senior_selling: ['senior_advisor', 'advisor'],
  property_advisor: ['advisor', 'senior_advisor'],
  nri_enquiry: ['nri_rm'],
}

/* -------------------------------------------------------------------------- */
/* Callbacks › source, response SLA, advisor / RM, outcome log                */
/* -------------------------------------------------------------------------- */

export function CallbackHandlingPanel({
  callbackId,
  userId,
  callerName,
  createdAt,
}: {
  callbackId: string
  userId?: string
  callerName: string
  createdAt?: string
}) {
  const { record: care, save, ready } = useCareRecord<CallbackCare>('callbacks', callbackId)
  const { save: saveUser } = useCareRecord<UserCare>('users', userId)
  const staff = useStaff()
  const executives = useStaff('field_executive')
  const { settings } = useCareSettings()
  const [outcome, setOutcome] = useState<CallbackOutcome>('connected')
  const [note, setNote] = useState('')

  if (!ready) return null

  if (!care.source) {
    return (
      <CareCard icon={PhoneCall} tone="purple" title="Callback source" subtitle="Tag the source to start its response timer.">
        <Field label="Source" htmlFor={`src-${callbackId}`}>
          <select
            id={`src-${callbackId}`}
            className={selectClass}
            value=""
            onChange={(e) => {
              const source = e.target.value as CallbackCareSource
              if (!source) return
              void save({ source, slaStartAt: createdAt ?? new Date().toISOString(), respondedAt: null, outcomes: [] })
              if (isSeniorSource(source)) void saveUser({ senior: true })
            }}
          >
            <option value="">Choose a source…</option>
            {CALLBACK_SOURCES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
      </CareCard>
    )
  }

  const senior = isSeniorSource(care.source)
  const windowMins = senior ? (settings?.sla.seniorResponseMins ?? 30) : (settings?.sla.enquiryResponseMins ?? 60)
  const roles = SOURCE_STAFF[care.source]
  const options = staff.filter((s) => roles.includes(s.role))
  const author = readAdminSession()?.admin.name ?? 'Admin'
  const ownerLabel = care.source === 'nri_enquiry' ? 'Relationship Manager' : 'Builtglory advisor'
  const windowText = windowMins >= 60 ? `${windowMins / 60} hour${windowMins > 60 ? 's' : ''}` : `${windowMins} minutes`

  return (
    <CareCard
      icon={PhoneCall}
      tone={senior ? 'purple' : 'blue'}
      title={CALLBACK_SOURCE_LABEL[care.source]}
      subtitle={`Respond within ${windowText} · requested ${fmtDateTime(care.slaStartAt)}`}
      actions={<SlaChip startAt={care.slaStartAt} windowMs={windowMins * 60_000} doneAt={care.respondedAt} />}
    >
      <Field label="Source" htmlFor={`src-${callbackId}`}>
        <select id={`src-${callbackId}`} className={selectClass} value={care.source} onChange={(e) => void save({ source: e.target.value as CallbackCareSource })}>
          {CALLBACK_SOURCES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      </Field>

      <Field
        label={`Assigned ${ownerLabel}`}
        htmlFor={`adv-${callbackId}`}
        hint={senior || care.source === 'nri_enquiry' ? `Also saved on ${callerName}'s profile.` : undefined}
      >
        <select
          id={`adv-${callbackId}`}
          className={selectClass}
          value={care.advisorId ?? ''}
          onChange={(e) => {
            const advisorId = e.target.value || null
            void save({ advisorId })
            if (senior) void saveUser({ advisorId, senior: true })
            if (care.source === 'nri_enquiry') void saveUser({ advisorId, nri: true })
          }}
        >
          <option value="">Not assigned</option>
          {options.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} · {STAFF_ROLE_LABEL[a.role]}
            </option>
          ))}
        </select>
      </Field>

      <div className="space-y-2 rounded-lg border border-border p-3">
        <p className="text-xs font-medium text-slate-600">Log outcome</p>
        <div className="grid gap-2 @md:grid-cols-[170px_1fr]">
          <label htmlFor={`oc-${callbackId}`} className="sr-only">
            Outcome
          </label>
          <select id={`oc-${callbackId}`} className={selectClass} value={outcome} onChange={(e) => setOutcome(e.target.value as CallbackOutcome)}>
            {CALLBACK_OUTCOMES.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
          <label htmlFor={`on-${callbackId}`} className="sr-only">
            Note
          </label>
          <input id={`on-${callbackId}`} className={inputClass} placeholder="What happened on the call?" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="flex justify-end">
          <Button
            size="sm"
            onClick={() => {
              const at = new Date().toISOString()
              void save({
                outcomes: [{ id: uid('O'), outcome, note: note.trim(), at, by: author }, ...(care.outcomes ?? [])],
                ...(care.respondedAt ? {} : { respondedAt: at }),
              })
              setNote('')
            }}
          >
            Log outcome
          </Button>
        </div>
        {(care.outcomes ?? []).length > 0 && (
          <ul className="max-h-48 space-y-2 overflow-y-auto pt-1">
            {(care.outcomes ?? []).map((o) => {
              const meta = CALLBACK_OUTCOMES.find((x) => x.key === o.outcome)
              return (
                <li key={o.id} className="rounded-lg bg-muted/60 px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Pill tone={meta?.tone ?? 'slate'}>{meta?.label ?? o.outcome}</Pill>
                    <span className="text-xs text-slate-600">
                      {o.by} · {fmtDateTime(o.at)}
                    </span>
                  </div>
                  {o.note && <p className="mt-1">{o.note}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {care.source === 'senior_buying' && (
        <DocHelpTask task={care.docHelp ?? null} executives={executives} onChange={(docHelp) => void save({ docHelp })} idPrefix={callbackId} />
      )}
    </CareCard>
  )
}

function DocHelpTask({
  task,
  executives,
  onChange,
  idPrefix,
}: {
  task: CallbackCare['docHelp'] | null
  executives: { id: string; name: string }[]
  onChange: (t: NonNullable<CallbackCare['docHelp']> | null) => void
  idPrefix: string
}) {
  if (!task) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border px-4 py-3">
        <span className="flex items-center gap-2 text-sm">
          <FileCheck2 className="size-4 shrink-0 text-teal-700" aria-hidden="true" /> Doorstep document help
        </span>
        <Button size="sm" variant="outline" onClick={() => onChange({ assigneeId: executives[0]?.id ?? null, date: todayIso(), status: 'scheduled', address: '' })}>
          <Plus className="size-4" /> Create task
        </Button>
      </div>
    )
  }
  return (
    <div className="space-y-3 rounded-lg border border-border p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium">
          <FileCheck2 className="size-4 shrink-0 text-teal-700" aria-hidden="true" /> Doorstep document help
        </p>
        <Pill tone={task.status === 'done' ? 'green' : task.status === 'not_started' ? 'slate' : 'blue'}>{TASK_STATUS_LABELS[task.status]}</Pill>
      </div>
      <div className="grid gap-3 @md:grid-cols-3">
        <Field label="Assignee" htmlFor={`dh-a-${idPrefix}`}>
          <select id={`dh-a-${idPrefix}`} className={selectClass} value={task.assigneeId ?? ''} onChange={(e) => onChange({ ...task, assigneeId: e.target.value || null })}>
            <option value="">Unassigned</option>
            {executives.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Date" htmlFor={`dh-d-${idPrefix}`}>
          <input id={`dh-d-${idPrefix}`} type="date" className={inputClass} value={task.date} onChange={(e) => onChange({ ...task, date: e.target.value })} />
        </Field>
        <Field label="Status" htmlFor={`dh-s-${idPrefix}`}>
          <select id={`dh-s-${idPrefix}`} className={selectClass} value={task.status} onChange={(e) => onChange({ ...task, status: e.target.value as TaskStatus })}>
            {(Object.keys(TASK_STATUS_LABELS) as TaskStatus[]).map((k) => (
              <option key={k} value={k}>
                {TASK_STATUS_LABELS[k]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Address" htmlFor={`dh-ad-${idPrefix}`}>
        <input id={`dh-ad-${idPrefix}`} className={inputClass} value={task.address} onChange={(e) => onChange({ ...task, address: e.target.value })} />
      </Field>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Visits › type, Builtglory advisor (required), video tour, pickup & drop     */
/* -------------------------------------------------------------------------- */

const EMPTY_PICKUP = { address: '', time: '', dropTime: '', driverId: null as string | null, vehicle: '', status: 'pending' as PickupStatus, note: '' }

export function VisitManagePanel({ visitId, virtualLink }: { visitId: string; virtualLink?: string | null }) {
  const { record, save, ready } = useCareRecord<VisitCare>('visits', visitId)
  const advisors = useStaff(['advisor', 'senior_advisor', 'nri_rm'])
  const drivers = useStaff('driver')
  if (!ready) return null
  const type: CareVisitType = record.type ?? 'site_visit'
  const p = record.pickup ?? EMPTY_PICKUP
  const setPickup = (patch: Partial<typeof p>) => void save({ pickup: { ...p, ...patch } })
  const tour = record.videoTour ?? { platform: 'Google Meet', link: virtualLink ?? '' }

  return (
    <CareCard
      icon={type === 'nri_video_tour' ? Video : Car}
      tone="teal"
      title="Visit setup"
      subtitle="Buyers deal only with Builtglory. Seller details are never shown."
    >
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-slate-600">Visit type</p>
        <Segmented<CareVisitType>
          label="Visit type"
          size="sm"
          value={type}
          onChange={(t) => void save({ type: t, ...(t === 'senior_pickup' && !record.pickup ? { pickup: EMPTY_PICKUP } : {}) })}
          options={VISIT_TYPES.map((v) => ({ key: v.key, label: v.label }))}
        />
      </div>

      <Field label="Builtglory advisor (required)" htmlFor={`va-${visitId}`}>
        <select
          id={`va-${visitId}`}
          className={selectClass}
          aria-invalid={!record.advisorId}
          value={record.advisorId ?? ''}
          onChange={(e) => void save({ advisorId: e.target.value || null })}
        >
          <option value="">Assign an advisor</option>
          {advisors.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} · {STAFF_ROLE_LABEL[a.role]}
            </option>
          ))}
        </select>
      </Field>
      {!record.advisorId && (
        <p className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" /> Every visit needs a Builtglory advisor.
        </p>
      )}

      {type === 'nri_video_tour' && (
        <div className="grid gap-3 @md:grid-cols-[150px_1fr]">
          <Field label="Platform" htmlFor={`vt-p-${visitId}`}>
            <select id={`vt-p-${visitId}`} className={selectClass} value={tour.platform} onChange={(e) => void save({ videoTour: { ...tour, platform: e.target.value } })}>
              {['Google Meet', 'Zoom', 'WhatsApp video', 'Microsoft Teams'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
          <Field label="Tour link" htmlFor={`vt-l-${visitId}`}>
            <input id={`vt-l-${visitId}`} className={inputClass} placeholder="https://" value={tour.link} onChange={(e) => void save({ videoTour: { ...tour, link: e.target.value } })} />
          </Field>
        </div>
      )}

      {type === 'senior_pickup' && (
        <div className="space-y-3 rounded-lg border border-border p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">Pickup & drop</p>
            <Pill tone={p.driverId ? 'green' : 'amber'}>{PICKUP_STATUS_LABELS[p.status]}</Pill>
          </div>
          <Field label="Pickup address" htmlFor={`pk-ad-${visitId}`}>
            <textarea id={`pk-ad-${visitId}`} rows={2} className={textareaClass} value={p.address} onChange={(e) => setPickup({ address: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Pickup time" htmlFor={`pk-t-${visitId}`}>
              <input id={`pk-t-${visitId}`} type="time" className={inputClass} value={p.time} onChange={(e) => setPickup({ time: e.target.value })} />
            </Field>
            <Field label="Drop-back time" htmlFor={`pk-dt-${visitId}`}>
              <input id={`pk-dt-${visitId}`} type="time" className={inputClass} value={p.dropTime} onChange={(e) => setPickup({ dropTime: e.target.value })} />
            </Field>
          </div>
          <div className="grid gap-3 @sm:grid-cols-2">
            <Field label="Driver" htmlFor={`pk-d-${visitId}`}>
              <select
                id={`pk-d-${visitId}`}
                className={selectClass}
                value={p.driverId ?? ''}
                onChange={(e) => {
                  const d = drivers.find((x) => x.id === e.target.value)
                  setPickup({ driverId: d?.id ?? null, vehicle: d?.vehicle ?? p.vehicle, status: d ? (p.status === 'pending' ? 'assigned' : p.status) : 'pending' })
                }}
              >
                <option value="">Assign driver</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Trip status" htmlFor={`pk-s-${visitId}`}>
              <select id={`pk-s-${visitId}`} className={selectClass} value={p.status} onChange={(e) => setPickup({ status: e.target.value as PickupStatus })}>
                {(Object.keys(PICKUP_STATUS_LABELS) as PickupStatus[]).map((k) => (
                  <option key={k} value={k}>
                    {PICKUP_STATUS_LABELS[k]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Vehicle" htmlFor={`pk-v-${visitId}`}>
            <input id={`pk-v-${visitId}`} className={inputClass} value={p.vehicle} placeholder="Model · registration number" onChange={(e) => setPickup({ vehicle: e.target.value })} />
          </Field>
          <Field label="Note for driver" htmlFor={`pk-n-${visitId}`}>
            <input id={`pk-n-${visitId}`} className={inputClass} value={p.note} placeholder="e.g. Wheelchair in boot" onChange={(e) => setPickup({ note: e.target.value })} />
          </Field>
        </div>
      )}
    </CareCard>
  )
}
