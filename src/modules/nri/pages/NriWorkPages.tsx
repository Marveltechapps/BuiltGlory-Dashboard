import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { SCHEDULE_KIND_LABEL, careApi, type NriContract, type NriJob } from '@/api/adminCare'
import { readAdminSession } from '@/api/admin'
import { Badge } from '@/components/base/badge'
import { Button } from '@/components/base/button'
import { Card } from '@/components/base/card'
import { EmptyNote, Pill, Tabs, durationShort, fmtDate, fmtMonth, inr, inrShort, todayIso, useToast } from '@/components/care/CareUi'
import { useStaff } from '@/components/care/careStore'
import { cn } from '@/lib/utils'

function useContracts() {
  const [rows, setRows] = useState<NriContract[] | null>(null)
  const reload = () => careApi.contracts().then((d) => setRows(d ?? [])).catch(() => setRows([]))
  useEffect(() => {
    void reload()
  }, [])
  return [rows, setRows, reload] as const
}

function Table({ head, children, min = 760 }: { head: ReactNode[]; children: ReactNode; min?: number }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="w-full border-collapse text-sm" style={{ minWidth: min }}>
        <thead className="bg-muted">
          <tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-600">
            {head.map((h, i) => (
              <th key={i} className="px-4 py-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

function OwnerCell({ c, limited }: { c: NriContract; limited?: boolean }) {
  return (
    <td className="px-4 py-3">
      {limited ? (
        <p className="font-medium">{c.property.title}</p>
      ) : (
        <Link to={`/admin/nri/contracts/${c.id}`} className="font-medium text-primary hover:underline">
          {c.property.title}
        </Link>
      )}
      <p className="text-xs text-slate-600">
        {c.id} · {c.property.city}
        {!limited && ` · ${c.ownerName}`}
      </p>
    </td>
  )
}

function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: string; tone?: 'red' }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-slate-600">{label}</p>
      <p className={cn('mt-1 text-2xl font-bold', tone === 'red' && 'text-red-700')}>{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-600">{sub}</p>}
    </Card>
  )
}

const due = (d: string) => {
  const left = new Date(`${d}T23:59:00`).getTime() - Date.now()
  return <Pill tone={left < 0 ? 'red' : left < 3 * 86_400_000 ? 'amber' : 'slate'}>{left < 0 ? `Overdue ${durationShort(left)}` : `In ${durationShort(left)}`}</Pill>
}

type Area = 'schedule' | 'repairs' | 'bills' | 'reports' | 'keys'

/* ------------------------------- Operations ------------------------------- */

export function NriOperationsPage() {
  const [rows, setRows] = useContracts()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const staff = useStaff()
  const [toastNode, toast] = useToast()
  const session = readAdminSession()
  const limited = session?.admin.role === 'technician_vendor'
  const area = limited ? ((params.get('area') as Area) === 'repairs' ? 'repairs' : 'schedule') : (params.get('area') as Area) || 'schedule'
  const today = todayIso()
  const live = useMemo(() => (rows ?? []).filter((c) => ['keys_handed_over', 'active'].includes(c.status)), [rows])

  const jobs = live.flatMap((c) => c.ops.schedule.filter((j) => j.status !== 'done').map((x) => ({ c, x }))).sort((a, b) => a.x.date.localeCompare(b.x.date))
  const repairs = live.flatMap((c) => c.ops.repairs.filter((x) => !['billed', 'rejected'].includes(x.status)).map((x) => ({ c, x })))
  const bills = live.flatMap((c) => c.ops.bills.filter((x) => x.status !== 'paid').map((x) => ({ c, x }))).sort((a, b) => a.x.dueDate.localeCompare(b.x.dueDate))
  const reports = live.flatMap((c) => c.ops.reports.filter((x) => x.status !== 'published').map((x) => ({ c, x }))).sort((a, b) => a.x.dueDate.localeCompare(b.x.dueDate))
  const keys = live.map((c) => ({ c, n: c.ops.keys.reduce((t, k) => t + (k.action === 'issued' ? -k.count : k.count), 0), last: c.ops.keys.at(-1) })).filter((k) => k.last)

  const go = (c: NriContract, tab: string, a?: string) => navigate(`/admin/nri/contracts/${c.id}?tab=${tab}${a ? `&area=${a}` : ''}`)
  const markJob = async (c: NriContract, j: NriJob, status: NriJob['status']) => {
    const next = await careApi.saveContract(c.id, { ops: { ...c.ops, schedule: c.ops.schedule.map((x) => (x.id === j.id ? { ...x, status } : x)) } })
    setRows((r) => (r ?? []).map((x) => (x.id === c.id ? next : x)))
    toast(status === 'done' ? 'Job marked done' : 'Job marked missed')
  }

  const tabs = [
    { key: 'schedule' as Area, label: 'Service schedule', count: jobs.filter((j) => j.x.status === 'missed' || j.x.date < today).length, tone: 'red' as const },
    { key: 'repairs' as Area, label: 'Repair tickets', count: repairs.filter((r) => r.x.status === 'awaiting_approval').length, tone: 'red' as const },
    ...(limited
      ? []
      : [
          { key: 'bills' as Area, label: 'Bills & dues', count: bills.length },
          { key: 'reports' as Area, label: 'Owner reports', count: reports.length, tone: 'red' as const },
          { key: 'keys' as Area, label: 'Key custody', count: keys.length },
        ]),
  ]

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      {toastNode}
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-semibold tracking-tight">{limited ? 'My jobs' : 'Maintenance operations'}</h2>
        <Badge className="bg-muted text-muted-foreground">{live.length} homes</Badge>
      </div>
      {limited && <p className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-900">Technician / vendor access: jobs and repair tickets only. Owner details are hidden.</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Jobs coming up" value={jobs.length} sub={`${jobs.filter((j) => j.x.status === 'missed').length} missed`} tone={jobs.some((j) => j.x.status === 'missed') ? 'red' : undefined} />
        <Stat label="Repairs open" value={repairs.length} sub={`${repairs.filter((r) => r.x.status === 'awaiting_approval').length} waiting for owner approval`} />
        {!limited && <Stat label="Bills to pay" value={bills.length} sub={`${inrShort(bills.reduce((t, b) => t + b.x.amount, 0))} due`} />}
        {!limited && <Stat label="Owner reports to publish" value={reports.length} sub={`${reports.filter((r) => r.x.dueDate < today).length} overdue`} tone={reports.some((r) => r.x.dueDate < today) ? 'red' : undefined} />}
      </div>

      <Tabs<Area> label="Operation areas" value={area} onChange={(a) => setParams({ area: a }, { replace: true })} tabs={tabs} />

      {rows === null && <div className="h-40 animate-pulse rounded-xl bg-card" />}

      {rows && area === 'schedule' &&
        (jobs.length === 0 ? (
          <EmptyNote>No jobs scheduled.</EmptyNote>
        ) : (
          <Table head={['Property', 'Job', 'Date', 'When', 'Technician / vendor', 'Status', '']}>
            {jobs.map(({ c, x }) => (
              <tr key={c.id + x.id} className={cn('border-t border-border', x.status === 'missed' && 'bg-red-50/60')}>
                <OwnerCell c={c} limited={limited} />
                <td className="px-4 py-3 font-medium">{SCHEDULE_KIND_LABEL[x.kind]}</td>
                <td className="whitespace-nowrap px-4 py-3">{fmtDate(x.date)}</td>
                <td className="px-4 py-3">{due(x.date)}</td>
                <td className="px-4 py-3">{staff.find((s) => s.id === x.assigneeId)?.name ?? <span className="text-red-700">Unassigned</span>}</td>
                <td className="px-4 py-3">
                  <Pill tone={x.status === 'missed' ? 'red' : 'blue'}>{x.status === 'missed' ? 'Missed' : 'Scheduled'}</Pill>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <Button size="sm" variant="outline" onClick={() => void markJob(c, x, 'done')}>
                    Done
                  </Button>
                  {x.status === 'scheduled' && (
                    <Button size="sm" variant="ghost" className="ml-1" onClick={() => void markJob(c, x, 'missed')}>
                      Missed
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        ))}

      {rows && area === 'repairs' &&
        (repairs.length === 0 ? (
          <EmptyNote>No open repair tickets.</EmptyNote>
        ) : (
          <Table head={['Property', 'Ticket', 'Material (actual)', 'Assigned', 'Status', '']}>
            {repairs.map(({ c, x }) => (
              <tr key={c.id + x.id} className="border-t border-border">
                <OwnerCell c={c} limited={limited} />
                <td className="px-4 py-3 font-medium">{x.title}</td>
                <td className="px-4 py-3">{inr(x.materialCost)}</td>
                <td className="px-4 py-3">{staff.find((s) => s.id === x.assigneeId)?.name ?? '—'}</td>
                <td className="px-4 py-3">
                  <Pill tone={x.status === 'awaiting_approval' ? 'amber' : 'blue'}>{x.status === 'awaiting_approval' ? 'Waiting for owner approval — do not start' : x.status === 'approved' ? 'Approved — start work' : x.status === 'in_progress' ? 'In progress' : 'Work done'}</Pill>
                </td>
                <td className="px-4 py-3 text-right">
                  {!limited && (
                    <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={() => go(c, 'operations', 'repairs')}>
                      Open →
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        ))}

      {rows && area === 'bills' &&
        (bills.length === 0 ? (
          <EmptyNote>No bills due.</EmptyNote>
        ) : (
          <Table head={['Property', 'Bill', 'Provider', 'Due', 'Amount', '']}>
            {bills.map(({ c, x }) => (
              <tr key={c.id + x.id} className="border-t border-border">
                <OwnerCell c={c} />
                <td className="px-4 py-3 capitalize">{x.kind.replace('_', ' ')}</td>
                <td className="px-4 py-3">{x.provider}</td>
                <td className="px-4 py-3">
                  <span className="mr-2">{fmtDate(x.dueDate)}</span>
                  {due(x.dueDate)}
                </td>
                <td className="px-4 py-3">{inr(x.amount)}</td>
                <td className="px-4 py-3 text-right">
                  <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={() => go(c, 'operations', 'bills')}>
                    Pay →
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        ))}

      {rows && area === 'reports' &&
        (reports.length === 0 ? (
          <EmptyNote>All owner reports are published.</EmptyNote>
        ) : (
          <Table head={['Property', 'Month', 'Due', 'When', 'Photos', 'Expenses', '']}>
            {reports.map(({ c, x }) => (
              <tr key={c.id + x.id} className="border-t border-border">
                <OwnerCell c={c} />
                <td className="px-4 py-3">{fmtMonth(x.month)}</td>
                <td className="px-4 py-3">{fmtDate(x.dueDate)}</td>
                <td className="px-4 py-3">{due(x.dueDate)}</td>
                <td className="px-4 py-3">{x.photos.length}</td>
                <td className="px-4 py-3">{inr(x.expenses.reduce((t, e) => t + e.amount, 0))}</td>
                <td className="px-4 py-3 text-right">
                  <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={() => go(c, 'reports')}>
                    Open →
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        ))}

      {rows && area === 'keys' &&
        (keys.length === 0 ? (
          <EmptyNote>No keys in custody.</EmptyNote>
        ) : (
          <Table head={['Property', 'Keys with Builtglory', 'Last movement', 'Stored at', 'Held by']}>
            {keys.map(({ c, n, last }) => (
              <tr key={c.id} className="border-t border-border">
                <OwnerCell c={c} />
                <td className="px-4 py-3 font-semibold">{Math.max(0, n)}</td>
                <td className="px-4 py-3">
                  {fmtDate(last!.date)} · <span className="capitalize">{last!.action}</span>
                </td>
                <td className="px-4 py-3">{last!.location}</td>
                <td className="px-4 py-3">{last!.holder}</td>
              </tr>
            ))}
          </Table>
        ))}
    </div>
  )
}

/* --------------------------------- Billing --------------------------------- */

export function NriBillingPage() {
  const [rows] = useContracts()
  const [filter, setFilter] = useState<'outstanding' | 'paid' | 'all'>('outstanding')
  const today = todayIso()
  const invoices = (rows ?? []).flatMap((c) => c.billing.invoices.map((i) => ({ c, i }))).sort((a, b) => b.i.period.localeCompare(a.i.period))
  const payments = (rows ?? []).flatMap((c) => c.billing.payments.map((p) => ({ c, p }))).sort((a, b) => String(b.p.date).localeCompare(String(a.p.date)))
  const outstanding = invoices.filter((x) => x.i.status !== 'paid')
  const thisMonth = today.slice(0, 7)
  const shown = invoices.filter((x) => (filter === 'all' ? true : filter === 'paid' ? x.i.status === 'paid' : x.i.status !== 'paid'))
  const billing = (rows ?? []).filter((c) => c.billing.startDate)

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-semibold tracking-tight">Maintenance billing</h2>
        <Badge className="bg-muted text-muted-foreground">{billing.length} billing contracts</Badge>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Outstanding (incl. GST)" value={inr(outstanding.reduce((t, x) => t + x.i.amount + x.i.gst, 0))} sub={`${outstanding.length} invoice(s)`} tone={outstanding.length ? 'red' : undefined} />
        <Stat label="Collected this month" value={inr(payments.filter((x) => String(x.p.date).startsWith(thisMonth)).reduce((t, x) => t + x.p.amount, 0))} sub={fmtMonth(thisMonth)} />
        <Stat label="GST invoiced" value={inr(invoices.reduce((t, x) => t + x.i.gst, 0))} sub="All periods" />
        <Stat label="Billing contracts" value={billing.length} sub="Billing starts at key handover" />
      </div>
      <Tabs
        label="Invoice filter"
        value={filter}
        onChange={setFilter}
        tabs={[
          { key: 'outstanding', label: 'Outstanding', count: outstanding.length, tone: 'red' },
          { key: 'paid', label: 'Paid', count: invoices.length - outstanding.length },
          { key: 'all', label: 'All', count: invoices.length },
        ]}
      />
      {rows === null ? (
        <div className="h-40 animate-pulse rounded-xl bg-card" />
      ) : shown.length === 0 ? (
        <EmptyNote>No invoices here.</EmptyNote>
      ) : (
        <Table head={['Property & owner', 'Invoice', 'Period', 'Amount', 'GST', 'Total', 'Status']} min={860}>
          {shown.map(({ c, i }) => {
            const overdue = i.status !== 'paid' && i.dueDate < today
            return (
              <tr key={i.id + c.id} className="border-t border-border">
                <OwnerCell c={c} />
                <td className="px-4 py-3 font-medium">{i.id}</td>
                <td className="px-4 py-3">{fmtMonth(i.period)}</td>
                <td className="px-4 py-3">{inr(i.amount)}</td>
                <td className="px-4 py-3">{inr(i.gst)}</td>
                <td className="px-4 py-3 font-medium">{inr(i.amount + i.gst)}</td>
                <td className="px-4 py-3">
                  {i.status === 'paid' ? (
                    <Pill tone="green">Paid {fmtDate(i.paidAt)}</Pill>
                  ) : (
                    <Link to={`/admin/nri/contracts/${c.id}?tab=billing`} className="inline-flex">
                      <Pill tone={overdue ? 'red' : 'amber'}>{overdue ? 'Overdue · record payment' : 'Due · record payment'}</Pill>
                    </Link>
                  )}
                </td>
              </tr>
            )
          })}
        </Table>
      )}
      <div className="space-y-3">
        <h3 className="font-semibold">Recent payments</h3>
        {payments.length === 0 ? (
          <EmptyNote>No payments yet.</EmptyNote>
        ) : (
          <Table head={['Property & owner', 'Date', 'Amount', 'Method', 'Reference', 'Invoice']} min={680}>
            {payments.slice(0, 12).map(({ c, p }) => (
              <tr key={p.id + c.id} className="border-t border-border">
                <OwnerCell c={c} />
                <td className="px-4 py-3">{fmtDate(p.date)}</td>
                <td className="px-4 py-3 font-medium">{inr(p.amount)}</td>
                <td className="px-4 py-3">{p.method}</td>
                <td className="px-4 py-3">{p.reference}</td>
                <td className="px-4 py-3 text-slate-600">{p.invoiceId ?? '—'}</td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </div>
  )
}
