import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calculator,
  CalendarCheck,
  Camera,
  Check,
  ClipboardCheck,
  FileText,
  History,
  KeyRound,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  ReceiptText,
  Smartphone,
  Upload,
  UserRound,
  Users,
  Video,
  Wrench,
  Zap,
} from 'lucide-react'
import {
  BILLING_CYCLE,
  NRI_FLOW,
  NRI_SERVICES,
  NRI_SERVICE_LABEL,
  NRI_STATUS_LABEL,
  NRI_STATUS_TONE,
  SCHEDULE_KIND_LABEL,
  STAFF_ROLE_LABEL,
  careApi,
  quoteTotals,
  suggestNriQuote,
  type BillingCycle,
  type ConditionRoom,
  type NriBill,
  type NriContract,
  type NriInvoice,
  type NriJob,
  type NriKey,
  type NriOwnerReport,
  type NriRepair,
  type NriServiceKey,
  type NriStatus,
  type ScheduleKind,
} from '@/api/adminCare'
import { readAdminSession } from '@/api/admin'
import { hasPermission } from '@/config/adminPermissions'
import { Button } from '@/components/base/button'
import { Card, CardContent } from '@/components/base/card'
import {
  CareCard,
  EmptyNote,
  Field,
  KV,
  Modal,
  Pill,
  Stepper,
  Tabs,
  duration,
  filesToDataUrls,
  fmtDate,
  fmtDateTime,
  fmtMonth,
  inr,
  inputClass,
  selectClass,
  textareaClass,
  todayIso,
  uid,
  useToast,
} from '@/components/care/CareUi'
import { useStaff } from '@/components/care/careStore'
import { cn } from '@/lib/utils'

type MainTab = 'overview' | 'quote' | 'handover' | 'operations' | 'reports' | 'billing'
type OpsArea = 'schedule' | 'repairs' | 'bills' | 'tenants' | 'documents'

const OPS_AREAS: { key: OpsArea; label: string; services: NriServiceKey[] }[] = [
  { key: 'schedule', label: 'Service schedule', services: ['inspection', 'cleaning', 'pest_control'] },
  { key: 'repairs', label: 'Repair tickets', services: ['repairs'] },
  { key: 'bills', label: 'Bills & dues', services: ['bills_dues'] },
  { key: 'tenants', label: 'Tenants', services: ['tenant_rent'] },
  { key: 'documents', label: 'Document custody', services: ['document_custody'] },
]

const BILL_KIND: Record<NriBill['kind'], string> = { electricity: 'Electricity', water: 'Water', property_tax: 'Property tax', society: 'Society dues' }

const REPAIR_STATUS: Record<NriRepair['status'], { label: string; tone: 'amber' | 'blue' | 'red' | 'green' | 'slate' | 'teal' }> = {
  awaiting_approval: { label: 'Awaiting owner approval', tone: 'amber' },
  approved: { label: 'Owner approved', tone: 'blue' },
  rejected: { label: 'Owner declined', tone: 'red' },
  in_progress: { label: 'Work in progress', tone: 'teal' },
  done: { label: 'Work done', tone: 'green' },
  billed: { label: 'Billed at actual', tone: 'slate' },
}

const CONDITION: Record<ConditionRoom['condition'], { label: string; tone: 'green' | 'amber' | 'red' }> = {
  good: { label: 'Good', tone: 'green' },
  fair: { label: 'Fair', tone: 'amber' },
  needs_repair: { label: 'Needs repair', tone: 'red' },
}

const digits = (s: string) => s.replace(/\D/g, '')
const flowIdx = (s: NriStatus) => NRI_FLOW.findIndex((x) => x.key === s)

type SaveFn = (patch: Partial<NriContract> & { statusNote?: string }, msg?: string) => Promise<NriContract>

export function NriContractDetailPage() {
  const { id = '' } = useParams<{ id: string }>()
  const [params, setParams] = useSearchParams()
  const [c, setC] = useState<NriContract | null>(null)
  const [error, setError] = useState('')
  const [toastNode, toast] = useToast()
  const staff = useStaff()
  const [endOpen, setEndOpen] = useState<null | 'paused' | 'ended'>(null)
  const [reason, setReason] = useState('')

  const tab = (params.get('tab') as MainTab) || 'overview'
  const setTab = (t: MainTab) =>
    setParams((p) => {
      const n = new URLSearchParams(p)
      n.set('tab', t)
      if (t !== 'operations') n.delete('area')
      return n
    }, { replace: true })

  useEffect(() => {
    careApi
      .contract(id)
      .then(setC)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load contract'))
  }, [id])

  const save: SaveFn = useCallback(
    async (patch, msg) => {
      const next = await careApi.saveContract(id, patch)
      setC(next)
      if (msg) toast(msg)
      return next
    },
    [id, toast],
  )

  if (error) {
    return (
      <div className="mx-auto max-w-[900px] py-10">
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center">
            <AlertCircle className="mb-4 size-12 text-destructive/70" />
            <h3 className="text-lg font-semibold">Contract not found</h3>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
            <Link to="/admin/nri/contracts" className="mt-4 text-sm font-medium text-primary hover:underline">
              ← Back to contracts
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }
  if (!c) {
    return (
      <div className="mx-auto max-w-[1400px] animate-pulse space-y-6">
        <div className="h-24 rounded-xl bg-card" />
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="h-96 rounded-xl bg-card" />
          <div className="h-96 rounded-xl bg-card" />
        </div>
      </div>
    )
  }

  const stopped = c.status === 'paused' || c.status === 'ended'
  const idx = flowIdx(c.status)
  const next = !stopped && idx >= 0 && idx < NRI_FLOW.length - 1 ? NRI_FLOW[idx + 1] : null
  const blocker =
    next?.key === 'quote_sent' && !c.quote?.sentAt
      ? 'Build and send the quote first'
      : next?.key === 'accepted' && !c.quote?.acceptedAt
        ? 'Mark the quote accepted first'
        : next?.key === 'keys_handed_over' && !c.handover?.date
          ? 'Record the key handover first'
          : null
  const lastFlow = [...c.statusHistory].reverse().find((h) => flowIdx(h.status) >= 0)?.status ?? 'quote_pending'
  const msg = `Hi ${c.ownerName.replace(/^Dr\.\s*/, '').split(' ')[0]}, this is Builtglory about your home maintenance (${c.id}).`

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 pb-24">
      {toastNode}
      <Link to="/admin/nri/contracts" className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-primary">
        <ArrowLeft className="size-4" /> Contracts
      </Link>

      <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{c.ownerName}</h1>
            <Pill tone={NRI_STATUS_TONE[c.status]}>{NRI_STATUS_LABEL[c.status]}</Pill>
            <Pill tone="blue">NRI · {c.country}</Pill>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {c.id} · {c.property.title} · created {fmtDate(c.createdAt)}
            {c.enquiryId && (
              <>
                {' · '}
                <Link to={`/admin/enquiries/buy/${c.enquiryId}`} className="text-primary hover:underline">
                  from buy enquiry
                </Link>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => window.open(`tel:${c.dialCode}${digits(c.phone)}`)}>
            <Phone className="size-4" /> Call
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.open(`https://wa.me/${digits(c.dialCode + c.phone)}?text=${encodeURIComponent(msg)}`, '_blank')}>
            <MessageCircle className="size-4" /> WhatsApp
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.open(`mailto:${c.email}?subject=${encodeURIComponent(`Builtglory home maintenance · ${c.id}`)}`)}>
            <Mail className="size-4" /> Email
          </Button>
        </div>
      </header>

      <Card>
        <CardContent className="space-y-4 p-5">
          <Stepper steps={NRI_FLOW} current={stopped ? lastFlow : c.status} terminal={stopped ? { label: NRI_STATUS_LABEL[c.status], tone: c.status === 'ended' ? 'red' : 'slate' } : null} />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-sm text-slate-600">
              {stopped
                ? `${NRI_STATUS_LABEL[c.status]}${c.statusHistory.at(-1)?.note ? ` — ${c.statusHistory.at(-1)?.note}` : ''}`
                : next
                  ? (blocker ?? `Next: ${next.label}`)
                  : 'Maintenance is running.'}
            </p>
            <div className="flex flex-wrap gap-2">
              {c.status === 'paused' && (
                <Button size="sm" onClick={() => void save({ status: 'active' }, 'Contract resumed')}>
                  Resume
                </Button>
              )}
              {!stopped && (
                <Button size="sm" variant="outline" onClick={() => setEndOpen('paused')}>
                  Pause
                </Button>
              )}
              {c.status !== 'ended' && (
                <Button size="sm" variant="outline" className="text-red-700" onClick={() => setEndOpen('ended')}>
                  End contract
                </Button>
              )}
              {next && (
                <Button
                  size="sm"
                  disabled={Boolean(blocker)}
                  onClick={() => {
                    const patch: Partial<NriContract> = { status: next.key }
                    if (next.key === 'keys_handed_over' && !c.billing.startDate) patch.billing = { ...c.billing, startDate: c.handover?.date ?? todayIso() }
                    void save(patch, `Moved to ${next.label}`)
                  }}
                >
                  Move to {next.label}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <Tabs<MainTab>
            label="Contract sections"
            value={tab}
            onChange={setTab}
            tabs={[
              { key: 'overview', label: 'Overview' },
              { key: 'quote', label: 'Quote' },
              { key: 'handover', label: 'Key handover' },
              { key: 'operations', label: 'Operations', count: c.ops.repairs.filter((r) => r.status === 'awaiting_approval').length || undefined, tone: 'red' },
              { key: 'reports', label: 'Owner reports', count: c.ops.reports.filter((r) => r.status !== 'published').length || undefined },
              { key: 'billing', label: 'Billing', count: c.billing.invoices.filter((i) => i.status !== 'paid').length || undefined, tone: 'red' },
            ]}
          />
          {tab === 'overview' && <OverviewTab c={c} save={save} />}
          {tab === 'quote' && <QuoteTab c={c} save={save} />}
          {tab === 'handover' && <HandoverTab c={c} save={save} />}
          {tab === 'operations' && (
            <OperationsTab
              c={c}
              save={save}
              area={(params.get('area') as OpsArea) || undefined}
              setArea={(a) =>
                setParams((p) => {
                  const n = new URLSearchParams(p)
                  n.set('tab', 'operations')
                  n.set('area', a)
                  return n
                }, { replace: true })
              }
            />
          )}
          {tab === 'reports' && <ReportsTab c={c} save={save} />}
          {tab === 'billing' && <BillingTab c={c} save={save} />}
        </div>

        <aside className="space-y-6">
          <CareCard icon={UserRound} tone="blue" title="Team">
            <Field label="Relationship Manager" htmlFor="c-rm">
              <select id="c-rm" className={selectClass} value={c.rmId ?? ''} onChange={(e) => void save({ rmId: e.target.value || null }, 'RM updated')}>
                <option value="">Not assigned</option>
                {staff
                  .filter((s) => s.role === 'nri_rm')
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Maintenance coordinator" htmlFor="c-mc">
              <select id="c-mc" className={selectClass} value={c.coordinatorId ?? ''} onChange={(e) => void save({ coordinatorId: e.target.value || null }, 'Coordinator updated')}>
                <option value="">Not assigned</option>
                {staff
                  .filter((s) => s.role === 'maintenance_coordinator')
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </Field>
          </CareCard>

          <CareCard icon={Users} tone="slate" title="NRI owner">
            <dl className="grid grid-cols-1 gap-3">
              <KV label="Country of residence">{c.country}</KV>
              <KV label="Phone">
                {c.dialCode} {c.phone}
              </KV>
              <KV label="Email">{c.email || '—'}</KV>
            </dl>
          </CareCard>

          <CareCard icon={History} tone="slate" title="Timeline">
            <ol className="relative space-y-4 border-l border-border pl-4">
              {[...c.statusHistory].reverse().map((h, i) => (
                <li key={`${h.status}-${i}`} className="relative">
                  <span className="absolute -left-[21px] top-1 size-2.5 rounded-full border-2 border-card bg-primary" aria-hidden="true" />
                  <p className="text-sm font-medium">{NRI_STATUS_LABEL[h.status] ?? h.status}</p>
                  <p className="text-xs text-slate-600">
                    {fmtDateTime(h.at)} · {h.by}
                  </p>
                  {h.note && <p className="text-xs text-slate-600">{h.note}</p>}
                </li>
              ))}
            </ol>
          </CareCard>
        </aside>
      </div>

      {endOpen && (
        <Modal
          title={endOpen === 'paused' ? 'Pause this contract?' : 'End this contract?'}
          onClose={() => setEndOpen(null)}
          footer={
            <>
              <Button variant="outline" onClick={() => setEndOpen(null)}>
                Cancel
              </Button>
              <Button
                variant={endOpen === 'ended' ? 'destructive' : 'default'}
                disabled={!reason.trim()}
                onClick={() => {
                  void save({ status: endOpen, statusNote: reason.trim() }, endOpen === 'paused' ? 'Contract paused' : 'Contract ended')
                  setEndOpen(null)
                  setReason('')
                }}
              >
                {endOpen === 'paused' ? 'Pause' : 'End contract'}
              </Button>
            </>
          }
        >
          <Field label="Reason" htmlFor="c-reason">
            <textarea id="c-reason" rows={3} className={textareaClass} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </Modal>
      )}
    </div>
  )
}

/* ---------------------------------- Overview --------------------------------- */

function OverviewTab({ c, save }: { c: NriContract; save: SaveFn }) {
  const chosen = new Set(c.services)
  return (
    <div className="space-y-6">
      <CareCard icon={ClipboardCheck} tone="blue" title="Services" subtitle={`${c.services.length} of ${NRI_SERVICES.length} chosen by the owner`}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {NRI_SERVICES.map((s) => {
            const on = chosen.has(s.key)
            return (
              <li key={s.key}>
                <label className={cn('flex h-full cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors', on ? 'border-primary/40 bg-blue-50/60' : 'border-border hover:bg-muted/50')}>
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 accent-blue-600"
                    checked={on}
                    onChange={(e) => {
                      const n = new Set(chosen)
                      if (e.target.checked) n.add(s.key)
                      else n.delete(s.key)
                      void save({ services: NRI_SERVICES.filter((x) => n.has(x.key)).map((x) => x.key) }, 'Services updated')
                    }}
                  />
                  <span className={cn(!on && 'text-slate-600')}>{s.label}</span>
                </label>
              </li>
            )
          })}
        </ul>
      </CareCard>
      <CareCard icon={Building2} tone="teal" title="Property">
        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <KV label="Property">
              {c.property.id ? (
                <Link to={`/admin/properties/${c.property.id}`} className="font-medium text-primary hover:underline">
                  {c.property.title}
                </Link>
              ) : (
                c.property.title
              )}
            </KV>
          </div>
          <KV label="City">{c.property.city || '—'}</KV>
          <KV label="Size">{c.property.sizeSqft.toLocaleString('en-IN')} sq ft</KV>
          <KV label="Billing starts">{c.billing.startDate ? fmtDate(c.billing.startDate) : 'On key handover'}</KV>
        </dl>
      </CareCard>
    </div>
  )
}

/* ---------------------------------- Quote ---------------------------------- */

function QuoteTab({ c, save }: { c: NriContract; save: SaveFn }) {
  const canQuote = hasPermission(readAdminSession(), 'nri.write')
  const [size, setSize] = useState(c.quote?.sizeSqft ?? c.property.sizeSqft)
  const [lines, setLines] = useState(() => c.quote?.lines ?? suggestNriQuote(c.services, c.property.sizeSqft))
  const [gstPct, setGstPct] = useState(c.quote?.gstPct ?? 18)
  const [cycle, setCycle] = useState<BillingCycle>(c.quote?.billingCycle ?? 'monthly')
  const [acceptVia, setAcceptVia] = useState('app')
  const t = quoteTotals({ lines, gstPct, billingCycle: cycle })
  const sent = Boolean(c.quote?.sentAt)
  const missing = c.services.filter((s) => !lines.some((l) => l.service === s))
  const quoteBody = { ...(c.quote ?? {}), lines, sizeSqft: size, gstPct, billingCycle: cycle }

  const send = async (via: 'app' | 'whatsapp' | 'email') => {
    const text = [
      `Hi ${c.ownerName.split(' ')[0]}, here is your Builtglory home maintenance quote (${c.id}):`,
      ...lines.map((l) => `• ${NRI_SERVICE_LABEL[l.service]}: ${inr(l.amount)}/month`),
      `Subtotal ${inr(t.perCycle)} per ${BILLING_CYCLE[cycle].unit} + GST ${gstPct}% ${inr(t.gst)} = ${inr(t.total)} per ${BILLING_CYCLE[cycle].unit}.`,
      'Billing starts from the day you hand over the keys.',
    ].join('\n')
    if (via === 'whatsapp') window.open(`https://wa.me/${digits(c.dialCode + c.phone)}?text=${encodeURIComponent(text)}`, '_blank')
    if (via === 'email') window.open(`mailto:${c.email}?subject=${encodeURIComponent(`Your maintenance quote · ${c.id}`)}&body=${encodeURIComponent(text)}`)
    await save(
      { quote: { ...quoteBody, sentVia: via, sentAt: new Date().toISOString() }, ...(c.status === 'quote_pending' ? { status: 'quote_sent' as NriStatus } : {}) },
      via === 'app' ? 'Quote sent to the owner’s app' : `Quote sent by ${via === 'whatsapp' ? 'WhatsApp' : 'email'}`,
    )
  }

  return (
    <div className="space-y-6">
      <CareCard
        icon={Calculator}
        tone="blue"
        title="Quote builder"
        subtitle="Charge per service from property size, plus GST and billing cycle"
        actions={c.quote?.sentAt ? <Pill tone="blue">Sent {fmtDateTime(c.quote.sentAt)}</Pill> : <Pill tone="amber">Not sent</Pill>}
      >
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Property size (sq ft)" htmlFor="q-size" className="w-40">
            <input id="q-size" type="number" min={100} className={inputClass} value={size} disabled={!canQuote} onChange={(e) => setSize(Number(e.target.value) || 0)} />
          </Field>
          <Field label="GST %" htmlFor="q-gst" className="w-24">
            <input id="q-gst" type="number" min={0} max={28} className={inputClass} value={gstPct} disabled={!canQuote} onChange={(e) => setGstPct(Number(e.target.value) || 0)} />
          </Field>
          <Field label="Billing cycle" htmlFor="q-cycle" className="w-36">
            <select id="q-cycle" className={selectClass} value={cycle} disabled={!canQuote} onChange={(e) => setCycle(e.target.value as BillingCycle)}>
              {(Object.keys(BILLING_CYCLE) as BillingCycle[]).map((k) => (
                <option key={k} value={k}>
                  {BILLING_CYCLE[k].label}
                </option>
              ))}
            </select>
          </Field>
          {canQuote && (
            <Button variant="outline" className="h-9" onClick={() => setLines(suggestNriQuote(c.services, size))}>
              Recalculate from size
            </Button>
          )}
          {canQuote && missing.length > 0 && (
            <Button variant="ghost" className="h-9 text-primary" onClick={() => setLines([...lines, ...suggestNriQuote(missing, size)])}>
              <Plus className="size-4" /> Add {missing.length} service{missing.length > 1 ? 's' : ''}
            </Button>
          )}
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-medium">Service</th>
                <th className="px-4 py-2.5 font-medium">Basis</th>
                <th className="w-44 px-4 py-2.5 text-right font-medium">Per month</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={l.service} className="border-t border-border">
                  <td className="px-4 py-2.5 font-medium">{NRI_SERVICE_LABEL[l.service]}</td>
                  <td className="px-4 py-2.5 text-slate-600">{NRI_SERVICES.find((s) => s.key === l.service)?.basis}</td>
                  <td className="px-4 py-2 text-right">
                    <div className="relative ml-auto w-36">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600">₹</span>
                      <input
                        aria-label={`${NRI_SERVICE_LABEL[l.service]} per month`}
                        type="number"
                        min={0}
                        step={50}
                        disabled={!canQuote}
                        className={cn(inputClass, 'pl-7 text-right')}
                        value={l.amount}
                        onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, amount: Number(e.target.value) || 0 } : x)))}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-border bg-muted/40 text-sm">
              <tr>
                <td className="px-4 py-2" colSpan={2}>
                  Per month
                </td>
                <td className="px-4 py-2 text-right">{inr(t.monthly)}</td>
              </tr>
              {BILLING_CYCLE[cycle].months > 1 && (
                <tr>
                  <td className="px-4 py-2" colSpan={2}>
                    Per {BILLING_CYCLE[cycle].unit} ({BILLING_CYCLE[cycle].months} months)
                  </td>
                  <td className="px-4 py-2 text-right">{inr(t.perCycle)}</td>
                </tr>
              )}
              <tr>
                <td className="px-4 py-2" colSpan={2}>
                  GST {gstPct}%
                </td>
                <td className="px-4 py-2 text-right">{inr(t.gst)}</td>
              </tr>
              <tr className="border-t border-border">
                <td className="px-4 py-3 font-semibold" colSpan={2}>
                  Total per {BILLING_CYCLE[cycle].unit}
                </td>
                <td className="px-4 py-3 text-right text-lg font-bold">{inr(t.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        {canQuote && (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => void save({ quote: quoteBody }, 'Quote saved')}>
              Save draft
            </Button>
            <Button variant="outline" onClick={() => void send('email')}>
              <Mail className="size-4" /> Email
            </Button>
            <Button variant="outline" onClick={() => void send('whatsapp')}>
              <MessageCircle className="size-4" /> WhatsApp
            </Button>
            <Button onClick={() => void send('app')}>
              <Smartphone className="size-4" /> {sent ? 'Resend' : 'Send'} to buyer’s app
            </Button>
          </div>
        )}
      </CareCard>

      <CareCard icon={Check} tone="green" title="Acceptance" actions={c.quote?.acceptedAt ? <Pill tone="green">Accepted {fmtDate(c.quote.acceptedAt)}</Pill> : undefined}>
        {c.quote?.acceptedAt ? (
          <dl className="grid gap-3 sm:grid-cols-2">
            <KV label="Accepted on">{fmtDateTime(c.quote.acceptedAt)}</KV>
            <KV label="Via">{({ app: 'Owner’s app', whatsapp: 'WhatsApp reply', email: 'Email reply', call: 'Phone call' } as Record<string, string>)[c.quote.acceptedVia ?? ''] ?? c.quote.acceptedVia ?? '—'}</KV>
          </dl>
        ) : !sent ? (
          <EmptyNote>Send the quote first.</EmptyNote>
        ) : (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <Field label="Accepted via" htmlFor="acc-via" className="w-48">
              <select id="acc-via" className={selectClass} value={acceptVia} onChange={(e) => setAcceptVia(e.target.value)}>
                <option value="app">Owner’s app</option>
                <option value="whatsapp">WhatsApp reply</option>
                <option value="email">Email reply</option>
                <option value="call">Phone call</option>
              </select>
            </Field>
            <Button onClick={() => void save({ quote: { ...quoteBody, ...c.quote, acceptedAt: new Date().toISOString(), acceptedVia: acceptVia }, status: 'accepted' }, 'Quote marked accepted')}>
              <Check className="size-4" /> Mark accepted
            </Button>
          </div>
        )}
      </CareCard>
    </div>
  )
}

/* ------------------------------- Key handover ------------------------------- */

const ROOM_PRESETS = ['Living room', 'Kitchen', 'Master bedroom', 'Bedroom 2', 'Bathrooms', 'Balcony', 'Utility', 'Entrance']

function HandoverTab({ c, save }: { c: NriContract; save: SaveFn }) {
  const h = c.handover ?? { date: '', rooms: [] }
  const fileRef = useRef<HTMLInputElement>(null)
  const [forRoom, setForRoom] = useState<string | null>(null)
  const [newRoom, setNewRoom] = useState('')
  const [key, setKey] = useState<Omit<NriKey, 'id'>>({ date: todayIso(), action: 'received', count: 2, location: 'BuiltGlory vault, OMR office', holder: '', note: '' })
  const setRooms = (rooms: ConditionRoom[], msg?: string) => void save({ handover: { ...h, date: h.date || todayIso(), rooms } }, msg)
  const keysIn = c.ops.keys.reduce((t, k) => t + (k.action === 'issued' ? -k.count : k.action === 'returned' || k.action === 'received' ? k.count : 0), 0)

  return (
    <div className="space-y-6">
      <input
        ref={fileRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="sr-only"
        aria-label="Choose photos or videos"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? [])
          if (!files.length || !forRoom) return
          const imgs = await filesToDataUrls(files.filter((f) => f.type.startsWith('image/')), 800)
          const vids = files.filter((f) => f.type.startsWith('video/')).map((f) => ({ id: uid('V'), kind: 'video' as const, url: '', name: f.name }))
          setRooms(
            h.rooms.map((r) => (r.id === forRoom ? { ...r, media: [...r.media, ...imgs.map((url, i) => ({ id: uid('M'), kind: 'photo' as const, url, name: files.filter((f) => f.type.startsWith('image/'))[i]?.name ?? 'photo.jpg' })), ...vids] } : r)),
            `${files.length} file(s) added`,
          )
          e.target.value = ''
        }}
      />
      <CareCard
        icon={KeyRound}
        tone="amber"
        title="Key handover"
        subtitle="Date and room-by-room condition report"
        actions={h.date ? <Pill tone="green">Handed over {fmtDate(h.date)}</Pill> : <Pill tone="amber">Not yet</Pill>}
      >
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Handover date" htmlFor="ho-date" className="w-44">
            <input id="ho-date" type="date" className={inputClass} value={h.date} onChange={(e) => void save({ handover: { ...h, date: e.target.value } }, 'Handover date saved')} />
          </Field>
          {h.rooms.length === 0 && (
            <Button variant="outline" className="h-9" onClick={() => setRooms(ROOM_PRESETS.slice(0, 6).map((r, i) => ({ id: uid('RM') + i, room: r, condition: 'good', notes: '', media: [] })), 'Rooms added')}>
              <Plus className="size-4" /> Add standard rooms
            </Button>
          )}
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {h.rooms.map((r) => (
            <div key={r.id} className="space-y-3 rounded-lg border border-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{r.room}</p>
                <select
                  aria-label={`${r.room} condition`}
                  className={cn(selectClass, 'w-40')}
                  value={r.condition}
                  onChange={(e) => setRooms(h.rooms.map((x) => (x.id === r.id ? { ...x, condition: e.target.value as ConditionRoom['condition'] } : x)))}
                >
                  {(Object.keys(CONDITION) as ConditionRoom['condition'][]).map((k) => (
                    <option key={k} value={k}>
                      {CONDITION[k].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {r.media.map((m) =>
                  m.kind === 'photo' && m.url ? (
                    <img key={m.id} src={m.url} alt={`${r.room} — ${m.name}`} className="aspect-square w-full rounded-md object-cover" />
                  ) : (
                    <div key={m.id} className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-md bg-slate-800 p-1 text-center text-[10px] text-white">
                      <Video className="size-5" aria-hidden="true" />
                      <span className="line-clamp-2 break-all">{m.name}</span>
                    </div>
                  ),
                )}
                <button
                  type="button"
                  onClick={() => {
                    setForRoom(r.id)
                    fileRef.current?.click()
                  }}
                  className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-border text-[11px] text-slate-600 hover:border-primary hover:text-primary"
                >
                  <Upload className="size-4" aria-hidden="true" /> Photo / video
                </button>
              </div>
              <label htmlFor={`rn-${r.id}`} className="sr-only">
                {r.room} notes
              </label>
              <input
                id={`rn-${r.id}`}
                className={inputClass}
                placeholder="Notes, e.g. scratches on wardrobe door"
                defaultValue={r.notes}
                onBlur={(e) => e.target.value !== r.notes && setRooms(h.rooms.map((x) => (x.id === r.id ? { ...x, notes: e.target.value } : x)))}
              />
            </div>
          ))}
        </div>
        {h.rooms.length > 0 && (
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Add a room" htmlFor="ho-room" className="w-56">
              <input id="ho-room" className={inputClass} list="room-presets" value={newRoom} onChange={(e) => setNewRoom(e.target.value)} />
            </Field>
            <datalist id="room-presets">
              {ROOM_PRESETS.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
            <Button
              variant="outline"
              className="h-9"
              disabled={!newRoom.trim()}
              onClick={() => {
                setRooms([...h.rooms, { id: uid('RM'), room: newRoom.trim(), condition: 'good', notes: '', media: [] }], 'Room added')
                setNewRoom('')
              }}
            >
              <Plus className="size-4" /> Add
            </Button>
          </div>
        )}
      </CareCard>

      <CareCard icon={KeyRound} tone="slate" title="Key custody log" subtitle={`${Math.max(0, keysIn)} key(s) currently with Builtglory`} bodyClassName="space-y-5">
        {c.ops.keys.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted text-left text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Movement</th>
                  <th className="px-4 py-2.5 text-center font-medium">Keys</th>
                  <th className="px-4 py-2.5 font-medium">Stored at</th>
                  <th className="px-4 py-2.5 font-medium">Held by</th>
                </tr>
              </thead>
              <tbody>
                {c.ops.keys.map((k) => (
                  <tr key={k.id} className="border-t border-border">
                    <td className="px-4 py-3">{fmtDate(k.date)}</td>
                    <td className="px-4 py-3">
                      <Pill tone={k.action === 'issued' ? 'amber' : 'green'}>{k.action === 'received' ? 'Received from owner' : k.action === 'issued' ? 'Issued' : 'Returned to vault'}</Pill>
                    </td>
                    <td className="px-4 py-3 text-center font-semibold">{k.count}</td>
                    <td className="px-4 py-3">{k.location}</td>
                    <td className="px-4 py-3">
                      {k.holder}
                      {k.note ? <span className="block text-xs text-slate-600">{k.note}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <fieldset className="space-y-3 rounded-lg border border-dashed border-border p-4">
          <legend className="px-1 text-sm font-medium">Log a key movement</legend>
          <div className="grid gap-3 sm:grid-cols-[150px_170px_90px_1fr]">
            <Field label="Date" htmlFor="k-date">
              <input id="k-date" type="date" className={inputClass} value={key.date} onChange={(e) => setKey({ ...key, date: e.target.value })} />
            </Field>
            <Field label="Movement" htmlFor="k-act">
              <select id="k-act" className={selectClass} value={key.action} onChange={(e) => setKey({ ...key, action: e.target.value as NriKey['action'] })}>
                <option value="received">Received from owner</option>
                <option value="issued">Issued</option>
                <option value="returned">Returned to vault</option>
              </select>
            </Field>
            <Field label="Keys" htmlFor="k-count">
              <input id="k-count" type="number" min={1} className={inputClass} value={key.count} onChange={(e) => setKey({ ...key, count: Number(e.target.value) || 1 })} />
            </Field>
            <Field label="Stored at" htmlFor="k-loc">
              <input id="k-loc" className={inputClass} value={key.location} onChange={(e) => setKey({ ...key, location: e.target.value })} />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Held by" htmlFor="k-holder">
              <input id="k-holder" className={inputClass} placeholder="Name and role" value={key.holder} onChange={(e) => setKey({ ...key, holder: e.target.value })} />
            </Field>
            <Field label="Note" htmlFor="k-note">
              <input id="k-note" className={inputClass} placeholder="e.g. Main door ×2" value={key.note} onChange={(e) => setKey({ ...key, note: e.target.value })} />
            </Field>
            <Button
              size="sm"
              className="h-9"
              disabled={!key.holder.trim()}
              onClick={() => {
                void save({ ops: { ...c.ops, keys: [...c.ops.keys, { id: uid('K'), ...key }] } }, 'Key log saved')
                setKey({ ...key, holder: '', note: '' })
              }}
            >
              <Plus className="size-4" /> Add
            </Button>
          </div>
        </fieldset>
      </CareCard>
    </div>
  )
}

/* -------------------------------- Operations -------------------------------- */

function OperationsTab({ c, save, area, setArea }: { c: NriContract; save: SaveFn; area?: OpsArea; setArea: (a: OpsArea) => void }) {
  const available = OPS_AREAS.filter((a) => a.services.some((s) => c.services.includes(s)))
  const current = available.find((a) => a.key === area) ?? available[0]
  const saveOps = (patch: Partial<NriContract['ops']>, msg?: string) => save({ ops: { ...c.ops, ...patch } }, msg)
  if (!current) return <EmptyNote>No running services chosen for this contract.</EmptyNote>
  const counts: Partial<Record<OpsArea, number>> = {
    schedule: c.ops.schedule.filter((j) => j.status === 'missed').length,
    repairs: c.ops.repairs.filter((r) => r.status === 'awaiting_approval').length,
    bills: c.ops.bills.filter((b) => b.status !== 'paid').length,
  }
  return (
    <div className="space-y-4">
      {flowIdx(c.status) < flowIdx('keys_handed_over') && !['paused', 'ended'].includes(c.status) && (
        <p className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-900">Work starts after the key handover. You can set things up now.</p>
      )}
      <Tabs<OpsArea>
        label="Operation areas"
        value={current.key}
        onChange={setArea}
        tabs={available.map((a) => ({ key: a.key, label: a.label, count: counts[a.key] || undefined, tone: 'red' as const }))}
      />
      {current.key === 'schedule' && <ScheduleArea c={c} saveOps={saveOps} />}
      {current.key === 'repairs' && <RepairsArea c={c} saveOps={saveOps} />}
      {current.key === 'bills' && <BillsArea c={c} saveOps={saveOps} />}
      {current.key === 'tenants' && <TenantArea c={c} saveOps={saveOps} />}
      {current.key === 'documents' && <DocumentsArea c={c} saveOps={saveOps} />}
    </div>
  )
}

type SaveOps = (patch: Partial<NriContract['ops']>, msg?: string) => Promise<NriContract>

export function ScheduleArea({ c, saveOps }: { c: NriContract; saveOps: SaveOps }) {
  const staff = useStaff(['technician', 'vendor', 'maintenance_coordinator'])
  const kinds = (Object.keys(SCHEDULE_KIND_LABEL) as ScheduleKind[]).filter((k) => c.services.includes(k))
  const [draft, setDraft] = useState<Omit<NriJob, 'id' | 'status' | 'notes'>>({ kind: kinds[0] ?? 'inspection', date: todayIso(), recurrence: 'monthly', assigneeId: null })
  const jobs = [...c.ops.schedule].sort((a, b) => a.date.localeCompare(b.date))
  const update = (id: string, patch: Partial<NriJob>, msg: string) => void saveOps({ schedule: c.ops.schedule.map((j) => (j.id === id ? { ...j, ...patch } : j)) }, msg)
  return (
    <CareCard icon={CalendarCheck} tone="teal" title="Service schedule" subtitle="Inspections, cleaning and pest control with a technician or vendor on each job" bodyClassName="space-y-5">
      {jobs.length === 0 ? (
        <EmptyNote>No jobs scheduled yet.</EmptyNote>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-medium">Job</th>
                <th className="px-4 py-2.5 font-medium">When</th>
                <th className="px-4 py-2.5 font-medium">Technician / vendor</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id} className={cn('border-t border-border', j.status === 'missed' && 'bg-red-50/60')}>
                  <td className="min-w-[170px] px-4 py-3 font-medium">
                    {SCHEDULE_KIND_LABEL[j.kind]}
                    {j.notes && <span className="block text-xs font-normal text-slate-600">{j.notes}</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {fmtDate(j.date)}
                    <span className="block text-xs capitalize text-slate-600">{j.recurrence}</span>
                  </td>
                  <td className="px-4 py-3">
                    <select aria-label={`${SCHEDULE_KIND_LABEL[j.kind]} assignee`} className={cn(selectClass, 'min-w-[210px]')} value={j.assigneeId ?? ''} onChange={(e) => update(j.id, { assigneeId: e.target.value || null }, 'Assignee updated')}>
                      <option value="">Unassigned</option>
                      {staff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                          {s.trade ? ` · ${s.trade}` : ` · ${STAFF_ROLE_LABEL[s.role]}`}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <Pill tone={j.status === 'done' ? 'green' : j.status === 'missed' ? 'red' : 'blue'}>{j.status === 'done' ? 'Done' : j.status === 'missed' ? 'Missed' : 'Scheduled'}</Pill>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {j.status !== 'done' && (
                      <Button size="sm" variant="outline" onClick={() => update(j.id, { status: 'done' }, 'Job marked done')}>
                        Done
                      </Button>
                    )}
                    {j.status === 'scheduled' && (
                      <Button size="sm" variant="ghost" className="ml-1" onClick={() => update(j.id, { status: 'missed' }, 'Job marked missed')}>
                        Missed
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <fieldset className="grid gap-3 rounded-lg border border-dashed border-border p-4 sm:grid-cols-[150px_150px_130px_1fr_auto] sm:items-end">
        <legend className="px-1 text-sm font-medium">Schedule a job</legend>
        <Field label="Job" htmlFor="j-kind">
          <select id="j-kind" className={selectClass} value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as ScheduleKind })}>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {SCHEDULE_KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Date" htmlFor="j-date">
          <input id="j-date" type="date" className={inputClass} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
        </Field>
        <Field label="Repeats" htmlFor="j-rec">
          <select id="j-rec" className={selectClass} value={draft.recurrence} onChange={(e) => setDraft({ ...draft, recurrence: e.target.value as NriJob['recurrence'] })}>
            <option value="once">Once</option>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
          </select>
        </Field>
        <Field label="Technician / vendor" htmlFor="j-who">
          <select id="j-who" className={selectClass} value={draft.assigneeId ?? ''} onChange={(e) => setDraft({ ...draft, assigneeId: e.target.value || null })}>
            <option value="">Unassigned</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.trade ? ` · ${s.trade}` : ''}
              </option>
            ))}
          </select>
        </Field>
        <Button size="sm" className="h-9" disabled={!kinds.length} onClick={() => void saveOps({ schedule: [...c.ops.schedule, { id: uid('J'), ...draft, status: 'scheduled', notes: '' }] }, 'Job scheduled')}>
          <Plus className="size-4" /> Add
        </Button>
      </fieldset>
    </CareCard>
  )
}

function RepairsArea({ c, saveOps }: { c: NriContract; saveOps: SaveOps }) {
  const repairs = c.ops.repairs
  const team = useStaff(['technician', 'vendor'])
  const [draft, setDraft] = useState({ title: '', materialCost: 0, labourNote: '', assigneeId: '' })
  const update = (id: string, patch: Partial<NriRepair>, msg: string) => void saveOps({ repairs: repairs.map((r) => (r.id === id ? { ...r, ...patch } : r)) }, msg)
  return (
    <div className="space-y-4">
      <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Material costs go to the owner for approval. Work starts only after the owner says yes, and material is billed at actual cost.</p>
      {repairs.length === 0 && <EmptyNote>No repair tickets yet.</EmptyNote>}
      {repairs.map((r) => {
        const st = REPAIR_STATUS[r.status]
        return (
          <Card key={r.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-700">
                  <Wrench className="size-[18px]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-medium">{r.title}</p>
                  <p className="text-xs text-slate-600">
                    Raised {fmtDate(r.raisedAt)} · {team.find((t) => t.id === r.assigneeId)?.name ?? 'Unassigned'}
                  </p>
                </div>
              </div>
              <Pill tone={st.tone}>{st.label}</Pill>
            </div>
            <dl className="mt-3 grid gap-3 sm:grid-cols-3">
              <KV label="Material cost (actual)">{inr(r.materialCost)}</KV>
              <KV label="Work">{r.labourNote || '—'}</KV>
              <KV label="Billed">{r.billedAmount !== undefined ? inr(r.billedAmount) : '—'}</KV>
            </dl>
            <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-border pt-3">
              {r.status === 'awaiting_approval' && (
                <>
                  <Button size="sm" variant="outline" className="text-red-700" onClick={() => update(r.id, { status: 'rejected' }, 'Owner declined')}>
                    Owner said no
                  </Button>
                  <Button size="sm" onClick={() => update(r.id, { status: 'approved', approvedAt: new Date().toISOString() }, 'Owner approval recorded')}>
                    <Check className="size-4" /> Owner approved
                  </Button>
                </>
              )}
              {r.status === 'approved' && (
                <Button size="sm" onClick={() => update(r.id, { status: 'in_progress' }, 'Work started')}>
                  Start work
                </Button>
              )}
              {r.status === 'in_progress' && (
                <Button size="sm" onClick={() => update(r.id, { status: 'done' }, 'Work done')}>
                  Mark done
                </Button>
              )}
              {r.status === 'done' && (
                <Button size="sm" onClick={() => update(r.id, { status: 'billed', billedAmount: r.materialCost }, 'Billed at actual cost')}>
                  Bill {inr(r.materialCost)} at actual
                </Button>
              )}
            </div>
          </Card>
        )
      })}
      <CareCard icon={Plus} tone="slate" title="New repair ticket">
        <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
          <Field label="Issue" htmlFor="w-title">
            <input id="w-title" className={inputClass} placeholder="e.g. Bathroom tap leaking" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </Field>
          <Field label="Technician / vendor" htmlFor="w-assign">
            <select id="w-assign" className={selectClass} value={draft.assigneeId} onChange={(e) => setDraft({ ...draft, assigneeId: e.target.value })}>
              <option value="">Unassigned</option>
              {team.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.trade ? ` · ${t.trade}` : ''}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
          <Field label="Material cost (₹)" htmlFor="w-cost">
            <input id="w-cost" type="number" min={0} className={inputClass} value={draft.materialCost || ''} onChange={(e) => setDraft({ ...draft, materialCost: Number(e.target.value) || 0 })} />
          </Field>
          <Field label="Work needed" htmlFor="w-note">
            <input id="w-note" className={inputClass} value={draft.labourNote} onChange={(e) => setDraft({ ...draft, labourNote: e.target.value })} />
          </Field>
        </div>
        <div className="flex justify-end">
          <Button
            size="sm"
            disabled={!draft.title.trim()}
            onClick={() => {
              void saveOps(
                { repairs: [...repairs, { id: uid('W'), title: draft.title.trim(), raisedAt: new Date().toISOString(), assigneeId: draft.assigneeId || null, materialCost: draft.materialCost, labourNote: draft.labourNote, status: 'awaiting_approval' }] },
                'Sent to owner for approval',
              )
              setDraft({ title: '', materialCost: 0, labourNote: '', assigneeId: '' })
            }}
          >
            Send cost for owner approval
          </Button>
        </div>
      </CareCard>
    </div>
  )
}

function BillsArea({ c, saveOps }: { c: NriContract; saveOps: SaveOps }) {
  const bills = c.ops.bills
  const [paying, setPaying] = useState<NriBill | null>(null)
  const [receipt, setReceipt] = useState('')
  const [draft, setDraft] = useState({ kind: 'electricity' as NriBill['kind'], provider: '', dueDate: todayIso(), amount: 0 })
  const sorted = [...bills].sort((a, b) => Number(a.status === 'paid') - Number(b.status === 'paid') || a.dueDate.localeCompare(b.dueDate))
  return (
    <CareCard icon={Zap} tone="amber" title="Bills & dues" subtitle="Electricity, water, property tax and society dues" bodyClassName="space-y-5">
      {sorted.length === 0 ? (
        <EmptyNote>No bills yet.</EmptyNote>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[680px] text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-medium">Bill</th>
                <th className="px-4 py-2.5 font-medium">Provider</th>
                <th className="px-4 py-2.5 font-medium">Due date</th>
                <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Receipt</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((b) => {
                const overdue = b.status !== 'paid' && b.dueDate < todayIso()
                return (
                  <tr key={b.id} className="border-t border-border">
                    <td className="px-4 py-3 font-medium">{BILL_KIND[b.kind]}</td>
                    <td className="px-4 py-3">{b.provider}</td>
                    <td className="px-4 py-3">{fmtDate(b.dueDate)}</td>
                    <td className="px-4 py-3 text-right">{inr(b.amount)}</td>
                    <td className="px-4 py-3">
                      <Pill tone={b.status === 'paid' ? 'green' : overdue ? 'red' : 'amber'}>{b.status === 'paid' ? `Paid ${fmtDate(b.paidAt)}` : overdue ? 'Overdue' : 'Due'}</Pill>
                    </td>
                    <td className="px-4 py-3">
                      {b.status === 'paid' ? (
                        <span className="text-slate-700">{b.receipt ?? '—'}</span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setReceipt('')
                            setPaying(b)
                          }}
                        >
                          Mark paid
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <fieldset className="grid gap-3 rounded-lg border border-dashed border-border p-4 sm:grid-cols-[150px_1fr_150px_120px_auto] sm:items-end">
        <legend className="px-1 text-sm font-medium">Add a bill</legend>
        <Field label="Type" htmlFor="b-kind">
          <select id="b-kind" className={selectClass} value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as NriBill['kind'] })}>
            {(Object.keys(BILL_KIND) as NriBill['kind'][]).map((k) => (
              <option key={k} value={k}>
                {BILL_KIND[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Provider" htmlFor="b-prov">
          <input id="b-prov" className={inputClass} value={draft.provider} onChange={(e) => setDraft({ ...draft, provider: e.target.value })} />
        </Field>
        <Field label="Due date" htmlFor="b-due">
          <input id="b-due" type="date" className={inputClass} value={draft.dueDate} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} />
        </Field>
        <Field label="Amount (₹)" htmlFor="b-amt">
          <input id="b-amt" type="number" min={0} className={inputClass} value={draft.amount || ''} onChange={(e) => setDraft({ ...draft, amount: Number(e.target.value) || 0 })} />
        </Field>
        <Button
          size="sm"
          className="h-9"
          disabled={!draft.provider.trim() || !draft.amount}
          onClick={() => {
            void saveOps({ bills: [...bills, { id: uid('B'), ...draft, status: 'due' }] }, 'Bill added')
            setDraft({ ...draft, provider: '', amount: 0 })
          }}
        >
          <Plus className="size-4" /> Add
        </Button>
      </fieldset>
      {paying && (
        <Modal
          title={`Mark ${BILL_KIND[paying.kind].toLowerCase()} bill paid`}
          onClose={() => setPaying(null)}
          footer={
            <>
              <Button variant="outline" onClick={() => setPaying(null)}>
                Cancel
              </Button>
              <Button
                disabled={!receipt.trim()}
                onClick={() => {
                  void saveOps({ bills: bills.map((b) => (b.id === paying.id ? { ...b, status: 'paid', paidAt: new Date().toISOString(), receipt: receipt.trim() } : b)) }, 'Bill marked paid')
                  setPaying(null)
                }}
              >
                Save
              </Button>
            </>
          }
        >
          <p className="text-sm">
            {paying.provider} · {inr(paying.amount)} · due {fmtDate(paying.dueDate)}
          </p>
          <Field label="Receipt number" htmlFor="b-rcpt">
            <input id="b-rcpt" className={inputClass} value={receipt} onChange={(e) => setReceipt(e.target.value)} />
          </Field>
        </Modal>
      )}
    </CareCard>
  )
}

function TenantArea({ c, saveOps }: { c: NriContract; saveOps: SaveOps }) {
  const t = c.ops.tenant ?? { leads: [], agreement: null, ledger: [] }
  const [lead, setLead] = useState({ name: '', phone: '', budget: 0 })
  const setTenant = (patch: Partial<typeof t>, msg?: string) => saveOps({ tenant: { ...t, ...patch } }, msg)
  const thisMonth = new Date().toISOString().slice(0, 7)
  return (
    <div className="space-y-6">
      <CareCard icon={Users} tone="blue" title="Tenant search" bodyClassName="space-y-4">
        {t.leads.length > 0 && (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {t.leads.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">{l.name}</p>
                  <p className="text-xs text-slate-600">
                    {l.phone} · budget {inr(l.budget)}
                  </p>
                </div>
                <select aria-label={`${l.name} status`} className={cn(selectClass, 'w-40')} value={l.status} onChange={(e) => void setTenant({ leads: t.leads.map((x) => (x.id === l.id ? { ...x, status: e.target.value } : x)) })}>
                  <option value="new">New</option>
                  <option value="visit_done">Visit done</option>
                  <option value="shortlisted">Shortlisted</option>
                  <option value="dropped">Dropped</option>
                </select>
              </li>
            ))}
          </ul>
        )}
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_140px_auto] sm:items-end">
          <Field label="Name" htmlFor="tl-n">
            <input id="tl-n" className={inputClass} value={lead.name} onChange={(e) => setLead({ ...lead, name: e.target.value })} />
          </Field>
          <Field label="Phone" htmlFor="tl-p">
            <input id="tl-p" className={inputClass} value={lead.phone} onChange={(e) => setLead({ ...lead, phone: e.target.value })} />
          </Field>
          <Field label="Budget (₹/mo)" htmlFor="tl-b">
            <input id="tl-b" type="number" className={inputClass} value={lead.budget || ''} onChange={(e) => setLead({ ...lead, budget: Number(e.target.value) || 0 })} />
          </Field>
          <Button
            size="sm"
            className="h-9"
            disabled={!lead.name.trim()}
            onClick={() => {
              void setTenant({ leads: [...t.leads, { id: uid('T'), ...lead, status: 'new' }] }, 'Lead added')
              setLead({ name: '', phone: '', budget: 0 })
            }}
          >
            <Plus className="size-4" /> Add lead
          </Button>
        </div>
      </CareCard>
      <div className="grid gap-6 xl:grid-cols-2">
        <CareCard icon={FileText} tone="purple" title="Rental agreement" actions={t.agreement ? <Pill tone="green">{t.agreement.status}</Pill> : undefined}>
          {t.agreement ? (
            <dl className="grid grid-cols-2 gap-3">
              <KV label="Tenant">{t.agreement.tenant}</KV>
              <KV label="Monthly rent">{inr(t.agreement.rent)}</KV>
              <KV label="Deposit">{inr(t.agreement.deposit)}</KV>
              <KV label="Term">
                {fmtDate(t.agreement.start)} – {fmtDate(t.agreement.end)}
              </KV>
            </dl>
          ) : (
            <EmptyNote
              action={
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!t.leads.length}
                  onClick={() => {
                    const pick = t.leads.find((l) => l.status === 'shortlisted') ?? t.leads[0]
                    if (pick) void setTenant({ agreement: { tenant: pick.name, rent: pick.budget, deposit: pick.budget * 6, start: todayIso(), end: todayIso().replace(/^(\d{4})/, (y) => String(Number(y) + 1)), status: 'active' } }, 'Agreement created')
                  }}
                >
                  Create from shortlisted lead
                </Button>
              }
            >
              No agreement yet.
            </EmptyNote>
          )}
        </CareCard>
        <CareCard
          icon={ReceiptText}
          tone="green"
          title="Rent collection"
          actions={
            t.agreement && !t.ledger.some((l) => l.month === thisMonth) ? (
              <Button size="sm" variant="outline" onClick={() => void setTenant({ ledger: [...t.ledger, { id: uid('L'), month: thisMonth, due: t.agreement!.rent, paid: 0, paidAt: null }] })}>
                <Plus className="size-4" /> {fmtMonth(thisMonth)}
              </Button>
            ) : undefined
          }
          bodyClassName="p-0"
        >
          {t.ledger.length === 0 ? (
            <div className="p-5">
              <EmptyNote>No rent entries yet.</EmptyNote>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-muted text-left text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Month</th>
                  <th className="px-5 py-2.5 text-right font-medium">Due</th>
                  <th className="px-5 py-2.5 text-right font-medium">Received</th>
                  <th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {[...t.ledger].reverse().map((l) => (
                  <tr key={l.id} className="border-t border-border">
                    <td className="px-5 py-3">{fmtMonth(l.month)}</td>
                    <td className="px-5 py-3 text-right">{inr(l.due)}</td>
                    <td className="px-5 py-3 text-right">{l.paid ? inr(l.paid) : '—'}</td>
                    <td className="px-5 py-3 text-right">
                      {l.paid >= l.due ? (
                        <Pill tone="green">Collected</Pill>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => void setTenant({ ledger: t.ledger.map((x) => (x.id === l.id ? { ...x, paid: x.due, paidAt: new Date().toISOString() } : x)) }, 'Rent recorded')}>
                          Record rent
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CareCard>
      </div>
    </div>
  )
}

function DocumentsArea({ c, saveOps }: { c: NriContract; saveOps: SaveOps }) {
  const docs = c.ops.documents
  const [draft, setDraft] = useState({ name: '', category: 'title', location: `Vault · File ${c.id}` })
  return (
    <CareCard icon={FileText} tone="blue" title="Document custody register" bodyClassName="space-y-5">
      {docs.length === 0 ? (
        <EmptyNote>No documents held yet.</EmptyNote>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-medium">Document</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Location</th>
                <th className="px-4 py-2.5 font-medium">Received</th>
                <th className="px-4 py-2.5 font-medium">Returned</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id} className="border-t border-border">
                  <td className="px-4 py-3 font-medium">{d.name}</td>
                  <td className="px-4 py-3 capitalize">{d.category}</td>
                  <td className="px-4 py-3">{d.location}</td>
                  <td className="px-4 py-3">{fmtDate(d.receivedAt)}</td>
                  <td className="px-4 py-3">
                    {d.returnedAt ? (
                      fmtDate(d.returnedAt)
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => void saveOps({ documents: docs.map((x) => (x.id === d.id ? { ...x, returnedAt: todayIso() } : x)) }, 'Marked returned')}>
                        Mark returned
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <fieldset className="grid gap-3 rounded-lg border border-dashed border-border p-4 sm:grid-cols-[1fr_140px_1fr_auto] sm:items-end">
        <legend className="px-1 text-sm font-medium">Add document</legend>
        <Field label="Document" htmlFor="d-name">
          <input id="d-name" className={inputClass} placeholder="e.g. Sale deed (original)" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </Field>
        <Field label="Type" htmlFor="d-cat">
          <select id="d-cat" className={selectClass} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
            <option value="title">Title</option>
            <option value="tax">Tax</option>
            <option value="approvals">Approvals</option>
            <option value="owner">Owner ID</option>
            <option value="society">Society</option>
          </select>
        </Field>
        <Field label="Location" htmlFor="d-loc">
          <input id="d-loc" className={inputClass} value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} />
        </Field>
        <Button
          size="sm"
          className="h-9"
          disabled={!draft.name.trim()}
          onClick={() => {
            void saveOps({ documents: [...docs, { id: uid('D'), ...draft, receivedAt: todayIso() }] }, 'Document added')
            setDraft({ ...draft, name: '' })
          }}
        >
          <Plus className="size-4" /> Add
        </Button>
      </fieldset>
    </CareCard>
  )
}

/* ------------------------------- Owner reports ------------------------------- */

function ReportsTab({ c, save }: { c: NriContract; save: SaveFn }) {
  const reports = c.ops.reports
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploadFor, setUploadFor] = useState<string | null>(null)
  const [exp, setExp] = useState<Record<string, { label: string; amount: number }>>({})
  const sorted = useMemo(() => [...reports].sort((a, b) => b.month.localeCompare(a.month)), [reports])
  const update = (id: string, patch: Partial<NriOwnerReport>, msg?: string) => void save({ ops: { ...c.ops, reports: reports.map((r) => (r.id === id ? { ...r, ...patch } : r)) } }, msg)
  const nextMonth = (() => {
    const latest = sorted[0]?.month ?? new Date().toISOString().slice(0, 7)
    const d = new Date(`${latest}-01T00:00:00`)
    d.setMonth(d.getMonth() + 1)
    return d.toISOString().slice(0, 7)
  })()

  return (
    <div className="space-y-4">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        aria-label="Choose report photos"
        onChange={async (e) => {
          if (!e.target.files?.length || !uploadFor) return
          const urls = await filesToDataUrls(e.target.files, 640)
          const r = reports.find((x) => x.id === uploadFor)
          if (r) update(r.id, { photos: [...r.photos, ...urls] }, `${urls.length} photo(s) added`)
          e.target.value = ''
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">Photos, expenses and notes, published to the owner’s app each month.</p>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void save({ ops: { ...c.ops, reports: [...reports, { id: uid('R'), month: nextMonth, dueDate: `${nextMonth}-05`, status: 'draft', photos: [], expenses: [], notes: '' }] } }, 'Report created')}
        >
          <Plus className="size-4" /> {fmtMonth(nextMonth)} report
        </Button>
      </div>
      {sorted.length === 0 && <EmptyNote>No reports yet.</EmptyNote>}
      {sorted.map((r) => {
        const published = r.status === 'published'
        const left = new Date(`${r.dueDate}T23:59:00`).getTime() - Date.now()
        const total = r.expenses.reduce((t, x) => t + x.amount, 0)
        const d = exp[r.id] ?? { label: '', amount: 0 }
        return (
          <CareCard
            key={r.id}
            icon={Camera}
            tone={published ? 'green' : left < 0 ? 'red' : 'teal'}
            title={`${fmtMonth(r.month)} owner report`}
            subtitle={published ? `Published to the owner’s app ${fmtDateTime(r.publishedAt)}` : `Due ${fmtDate(r.dueDate)}`}
            actions={published ? <Pill tone="green">Published</Pill> : <Pill tone={left < 0 ? 'red' : 'amber'}>{left < 0 ? `Overdue ${duration(left)}` : `Due in ${duration(left)}`}</Pill>}
          >
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {r.photos.map((p, i) => (
                <img key={i} src={p} alt={`${fmtMonth(r.month)} photo ${i + 1}`} className="aspect-square w-full rounded-lg object-cover" />
              ))}
              {!published && (
                <button
                  type="button"
                  onClick={() => {
                    setUploadFor(r.id)
                    fileRef.current?.click()
                  }}
                  className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-border text-xs text-slate-600 hover:border-primary hover:text-primary"
                >
                  <Upload className="size-5" aria-hidden="true" /> Photos
                </button>
              )}
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-600">Expenses · {inr(total)}</p>
                {r.expenses.length > 0 && (
                  <ul className="divide-y divide-border rounded-lg border border-border text-sm">
                    {r.expenses.map((x) => (
                      <li key={x.id} className="flex items-center justify-between gap-2 px-3 py-2">
                        <span>{x.label}</span>
                        <span className="flex items-center gap-2">
                          {inr(x.amount)}
                          {!published && (
                            <button type="button" aria-label={`Remove ${x.label}`} className="text-xs text-red-700 hover:underline" onClick={() => update(r.id, { expenses: r.expenses.filter((y) => y.id !== x.id) })}>
                              Remove
                            </button>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {!published && (
                  <div className="flex gap-2">
                    <label htmlFor={`ex-l-${r.id}`} className="sr-only">
                      Expense
                    </label>
                    <input id={`ex-l-${r.id}`} className={inputClass} placeholder="Expense" value={d.label} onChange={(e) => setExp({ ...exp, [r.id]: { ...d, label: e.target.value } })} />
                    <label htmlFor={`ex-a-${r.id}`} className="sr-only">
                      Amount
                    </label>
                    <input id={`ex-a-${r.id}`} type="number" min={0} className={cn(inputClass, 'w-28')} placeholder="₹" value={d.amount || ''} onChange={(e) => setExp({ ...exp, [r.id]: { ...d, amount: Number(e.target.value) || 0 } })} />
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9"
                      disabled={!d.label.trim() || !d.amount}
                      onClick={() => {
                        update(r.id, { expenses: [...r.expenses, { id: uid('E'), label: d.label.trim(), amount: d.amount }] })
                        setExp({ ...exp, [r.id]: { label: '', amount: 0 } })
                      }}
                    >
                      Add
                    </Button>
                  </div>
                )}
              </div>
              <Field label="Notes for the owner" htmlFor={`rn-${r.id}`}>
                <textarea id={`rn-${r.id}`} rows={4} disabled={published} className={textareaClass} defaultValue={r.notes} onBlur={(e) => e.target.value !== r.notes && update(r.id, { notes: e.target.value })} />
              </Field>
            </div>
            {!published && (
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={r.photos.length === 0}
                  title={r.photos.length === 0 ? 'Add photos first' : undefined}
                  onClick={() => update(r.id, { status: 'published', publishedAt: new Date().toISOString() }, 'Published to the owner’s app')}
                >
                  Publish to owner’s app
                </Button>
              </div>
            )}
          </CareCard>
        )
      })}
    </div>
  )
}

/* ---------------------------------- Billing --------------------------------- */

function BillingTab({ c, save }: { c: NriContract; save: SaveFn }) {
  const [payFor, setPayFor] = useState<NriInvoice | null>(null)
  const [pay, setPay] = useState({ date: todayIso(), reference: '', method: 'NRE account transfer' })
  const t = quoteTotals(c.quote)
  const cycle = c.quote?.billingCycle ?? 'monthly'
  const outstanding = c.billing.invoices.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.amount + i.gst, 0)
  const period = new Date().toISOString().slice(0, 7)
  const hasThis = c.billing.invoices.some((i) => i.period === period)
  const started = Boolean(c.billing.startDate)

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Billing starts', value: started ? fmtDate(c.billing.startDate) : 'On key handover', sub: 'Key handover date' },
          { label: `Per ${BILLING_CYCLE[cycle].unit}`, value: c.quote ? inr(t.total) : '—', sub: c.quote ? `${inr(t.perCycle)} + GST ${c.quote.gstPct}%` : 'No quote yet' },
          { label: 'Outstanding', value: inr(outstanding), sub: `${c.billing.invoices.filter((i) => i.status !== 'paid').length} unpaid invoice(s)`, alert: outstanding > 0 },
          { label: 'Collected', value: inr(c.billing.payments.reduce((s, p) => s + p.amount, 0)), sub: `${c.billing.payments.length} payment(s)` },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <p className="text-xs font-medium text-slate-600">{s.label}</p>
            <p className={cn('mt-1 text-xl font-bold', s.alert && 'text-red-700')}>{s.value}</p>
            <p className="mt-1 text-xs text-slate-600">{s.sub}</p>
          </Card>
        ))}
      </div>
      <CareCard
        icon={ReceiptText}
        tone="blue"
        title="Maintenance invoices"
        subtitle={`${BILLING_CYCLE[cycle].label} billing from the key handover date`}
        actions={
          <Button
            size="sm"
            disabled={!started || hasThis || !c.quote}
            title={!started ? 'Billing starts after key handover' : hasThis ? 'This period is already invoiced' : undefined}
            onClick={() => {
              const inv: NriInvoice = { id: `INV-${period.replace('-', '')}-${Math.floor(Math.random() * 90 + 10)}`, period, amount: t.perCycle, gst: t.gst, dueDate: `${period}-10`, status: 'due', paidAt: null }
              void save({ billing: { ...c.billing, invoices: [...c.billing.invoices, inv] } }, `Invoice raised for ${fmtMonth(period)}`)
            }}
          >
            <Plus className="size-4" /> Invoice {fmtMonth(period)}
          </Button>
        }
        bodyClassName="p-0"
      >
        {c.billing.invoices.length === 0 ? (
          <div className="p-5">
            <EmptyNote>{started ? 'No invoices yet.' : 'Invoices start once the keys are handed over.'}</EmptyNote>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted text-left text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Invoice</th>
                  <th className="px-5 py-2.5 font-medium">Period from</th>
                  <th className="px-5 py-2.5 text-right font-medium">Amount</th>
                  <th className="px-5 py-2.5 text-right font-medium">GST</th>
                  <th className="px-5 py-2.5 text-right font-medium">Total</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {[...c.billing.invoices].reverse().map((inv) => {
                  const overdue = inv.status !== 'paid' && inv.dueDate < todayIso()
                  return (
                    <tr key={inv.id} className="border-t border-border">
                      <td className="px-5 py-3 font-medium">{inv.id}</td>
                      <td className="px-5 py-3">{fmtMonth(inv.period)}</td>
                      <td className="px-5 py-3 text-right">{inr(inv.amount)}</td>
                      <td className="px-5 py-3 text-right">{inr(inv.gst)}</td>
                      <td className="px-5 py-3 text-right font-medium">{inr(inv.amount + inv.gst)}</td>
                      <td className="px-5 py-3">
                        <Pill tone={inv.status === 'paid' ? 'green' : overdue ? 'red' : 'amber'}>{inv.status === 'paid' ? `Paid ${fmtDate(inv.paidAt)}` : overdue ? 'Overdue' : 'Due'}</Pill>
                      </td>
                      <td className="px-5 py-3 text-right">
                        {inv.status !== 'paid' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPay({ date: todayIso(), reference: '', method: 'NRE account transfer' })
                              setPayFor(inv)
                            }}
                          >
                            Record payment
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </CareCard>
      <CareCard icon={ReceiptText} tone="green" title="Payments" bodyClassName="p-0">
        {c.billing.payments.length === 0 ? (
          <div className="p-5">
            <EmptyNote>No payments yet.</EmptyNote>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-muted text-left text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Date</th>
                  <th className="px-5 py-2.5 text-right font-medium">Amount</th>
                  <th className="px-5 py-2.5 font-medium">Method</th>
                  <th className="px-5 py-2.5 font-medium">Reference</th>
                  <th className="px-5 py-2.5 font-medium">Invoice</th>
                </tr>
              </thead>
              <tbody>
                {[...c.billing.payments].reverse().map((p) => (
                  <tr key={p.id} className="border-t border-border">
                    <td className="px-5 py-3">{fmtDate(p.date)}</td>
                    <td className="px-5 py-3 text-right font-medium">{inr(p.amount)}</td>
                    <td className="px-5 py-3">{p.method}</td>
                    <td className="px-5 py-3">{p.reference}</td>
                    <td className="px-5 py-3 text-slate-600">{p.invoiceId ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CareCard>
      {payFor && (
        <Modal
          title={`Record payment · ${payFor.id}`}
          onClose={() => setPayFor(null)}
          footer={
            <>
              <Button variant="outline" onClick={() => setPayFor(null)}>
                Cancel
              </Button>
              <Button
                disabled={!pay.reference.trim()}
                onClick={() => {
                  void save(
                    {
                      billing: {
                        ...c.billing,
                        invoices: c.billing.invoices.map((i) => (i.id === payFor.id ? { ...i, status: 'paid', paidAt: pay.date } : i)),
                        payments: [...c.billing.payments, { id: uid('PMT'), date: pay.date, amount: payFor.amount + payFor.gst, method: pay.method, reference: pay.reference.trim(), invoiceId: payFor.id }],
                      },
                    },
                    'Payment recorded',
                  )
                  setPayFor(null)
                }}
              >
                Save payment
              </Button>
            </>
          }
        >
          <p className="text-sm">
            Total <span className="font-semibold">{inr(payFor.amount + payFor.gst)}</span> (incl. GST) for {fmtMonth(payFor.period)}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Payment date" htmlFor="pay-date">
              <input id="pay-date" type="date" className={inputClass} value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} />
            </Field>
            <Field label="Method" htmlFor="pay-m">
              <select id="pay-m" className={selectClass} value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>
                <option>NRE account transfer</option>
                <option>NRO account transfer</option>
                <option>International card</option>
                <option>UPI</option>
              </select>
            </Field>
          </div>
          <Field label="Bank reference / UTR" htmlFor="pay-ref">
            <input id="pay-ref" className={inputClass} value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} />
          </Field>
        </Modal>
      )}
    </div>
  )
}
