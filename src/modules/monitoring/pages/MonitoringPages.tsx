import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  BatteryFull,
  BatteryLow,
  BatteryMedium,
  BellRing,
  CheckCircle2,
  Cpu,
  Download,
  Droplets,
  ExternalLink,
  History,
  MessageSquarePlus,
  PackagePlus,
  Plug,
  Plus,
  Replace,
  Search,
  Send,
  SlidersHorizontal,
  Smartphone,
  Ticket,
  Wind,
  WifiOff,
  Wrench,
} from 'lucide-react'
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  ALERT_STATUS_LABEL,
  DEVICE_STATUS_LABEL,
  DEVICE_TYPE_LABEL,
  METRIC,
  METRICS,
  aqiBand,
  bandFor,
  fmtMetric,
  levelFor,
  organicApi,
  type AlertStatus,
  type DeviceStatus,
  type DeviceType,
  type HealthyRanges,
  type MetricKey,
  type MonitorAlert,
  type MonitorDevice,
  type MonitoredHome,
  type RangeBand,
  type ReadingRange,
  type ReadingSeries,
} from '@/api/adminOrganic'
import { careApi, type NriRepair } from '@/api/adminCare'
import { readAdminSession } from '@/api/admin'
import { hasPermission } from '@/config/adminPermissions'
import type { PillTone } from '@/api/adminCare'
import { Button } from '@/components/base/button'
import { Card } from '@/components/base/card'
import { CareCard, EmptyNote, Field, Modal, Pill, Segmented, Tabs, fmtDate, fmtDateTime, inputClass, selectClass, textareaClass, timeAgo, uid, useToast } from '@/components/care/CareUi'
import { useStaff } from '@/components/care/careStore'
import { AqiScale, OrganicPageHeader } from '@/components/organic/OrganicBits'
import { cn } from '@/lib/utils'

/* -------------------------------------------------------------------------- */
/* Shared                                                                     */
/* -------------------------------------------------------------------------- */

function useMonitoring() {
  const [homes, setHomes] = useState<MonitoredHome[] | null>(null)
  const [devices, setDevices] = useState<MonitorDevice[] | null>(null)
  const [alerts, setAlerts] = useState<MonitorAlert[] | null>(null)
  const [ranges, setRanges] = useState<HealthyRanges | null>(null)
  const reload = useCallback(() => {
    void organicApi.homes().then(setHomes).catch(() => setHomes([]))
    void organicApi.devices().then(setDevices).catch(() => setDevices([]))
    void organicApi.alerts().then(setAlerts).catch(() => setAlerts([]))
    void organicApi.ranges().then(setRanges).catch(() => setRanges(null))
  }, [])
  useEffect(() => {
    reload()
  }, [reload])
  return { homes, setHomes, devices, setDevices, alerts, setAlerts, ranges, setRanges, reload }
}

const canWrite = () => hasPermission(readAdminSession(), 'monitoring.write')

const DEVICE_TONE: Record<DeviceStatus, PillTone> = { online: 'green', offline: 'red', needs_service: 'amber', inactive: 'slate' }
const ALERT_TONE: Record<AlertStatus, PillTone> = { open: 'red', acknowledged: 'amber', resolved: 'green' }

function Stat({ label, value, sub, tone, icon: Icon }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'red' | 'amber' | 'green'; icon?: typeof Cpu }) {
  return (
    <Card className="p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
        {Icon && <Icon className="size-3.5" aria-hidden="true" />}
        {label}
      </p>
      <p className={cn('mt-1 text-2xl font-bold tabular-nums', tone === 'red' && 'text-red-700', tone === 'amber' && 'text-amber-700', tone === 'green' && 'text-green-700')}>{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-600">{sub}</p>}
    </Card>
  )
}

function Table({ head, children, min = 900 }: { head: ReactNode[]; children: ReactNode; min?: number }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="w-full border-collapse text-sm" style={{ minWidth: min }}>
        <thead className="bg-muted">
          <tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-600">
            {head.map((h, i) => (
              <th key={i} className="px-4 py-3 font-medium">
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

function PropertyCell({ home, sub }: { home: MonitoredHome | undefined; sub?: ReactNode }) {
  if (!home) return <span className="text-slate-600">In stock</span>
  return (
    <div className="min-w-0">
      {home.propertyId ? (
        <Link to={`/admin/properties/${home.propertyId}`} className="font-medium text-primary hover:underline">
          {home.title}
        </Link>
      ) : (
        <p className="font-medium">{home.title}</p>
      )}
      <p className="text-xs text-slate-600">
        {home.id} · {home.city}
        {sub}
      </p>
    </div>
  )
}

function PowerCell({ d }: { d: MonitorDevice }) {
  if (d.power.source === 'mains')
    return (
      <span className="inline-flex items-center gap-1.5 text-slate-700">
        <Plug className="size-4" aria-hidden="true" /> Mains power
      </span>
    )
  const lvl = d.power.level ?? 0
  const Icon = lvl < 20 ? BatteryLow : lvl < 60 ? BatteryMedium : BatteryFull
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-medium tabular-nums', lvl < 20 ? 'text-red-700' : 'text-slate-700')}>
      <Icon className="size-4" aria-hidden="true" /> Battery {lvl}%
    </span>
  )
}

function homeLabel(h: MonitoredHome) {
  return `${h.title} · ${h.ownerName}`
}

function HomeSelect({ homes, value, onChange, id, label, includeNone }: { homes: MonitoredHome[]; value: string; onChange: (v: string) => void; id: string; label: string; includeNone?: string }) {
  return (
    <Field label={label} htmlFor={id}>
      <select id={id} className={selectClass} value={value} onChange={(e) => onChange(e.target.value)}>
        {includeNone && <option value="">{includeNone}</option>}
        {homes.map((h) => (
          <option key={h.id} value={h.id}>
            {homeLabel(h)}
          </option>
        ))}
      </select>
    </Field>
  )
}

/* -------------------------------------------------------------------------- */
/* Devices                                                                    */
/* -------------------------------------------------------------------------- */

type DeviceModal =
  | { kind: 'add' }
  | { kind: 'assign'; d: MonitorDevice }
  | { kind: 'replace'; d: MonitorDevice }
  | { kind: 'deactivate'; d: MonitorDevice }
  | { kind: 'history'; d: MonitorDevice }

export function MonitoringDevicesPage() {
  const { homes, devices, setDevices, reload } = useMonitoring()
  const [search, setSearch] = useState('')
  const [type, setType] = useState<'all' | DeviceType>('all')
  const [status, setStatus] = useState<'all' | DeviceStatus | 'stock'>('all')
  const [modal, setModal] = useState<DeviceModal | null>(null)
  const [toastNode, toast] = useToast()
  const write = canWrite()

  const homeOf = (id: string | null) => homes?.find((h) => h.id === id)
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (devices ?? [])
      .filter((d) => type === 'all' || d.type === type)
      .filter((d) => (status === 'all' ? true : status === 'stock' ? !d.homeId && d.status !== 'inactive' : d.status === status && (status === 'inactive' || Boolean(d.homeId))))
      .filter((d) => {
        if (!q) return true
        const h = homes?.find((x) => x.id === d.homeId)
        return [d.id, d.model, h?.title, h?.ownerName].some((s) => s?.toLowerCase().includes(q))
      })
      .sort((a, b) => Number(a.status === 'inactive') - Number(b.status === 'inactive') || Number(!a.homeId) - Number(!b.homeId) || a.id.localeCompare(b.id))
  }, [devices, homes, search, type, status])

  const installed = (devices ?? []).filter((d) => d.homeId && d.status !== 'inactive')
  const stock = (devices ?? []).filter((d) => !d.homeId && d.status !== 'inactive')
  const upsert = (list: MonitorDevice[]) => setDevices((prev) => {
    const next = [...(prev ?? [])]
    list.forEach((d) => {
      const i = next.findIndex((x) => x.id === d.id)
      if (i >= 0) next[i] = d
      else next.push(d)
    })
    return next
  })

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      {toastNode}
      <OrganicPageHeader
        title="Devices"
        tag="new"
        subtitle="Air and water sensors installed in monitored homes."
        actions={
          write ? (
            <Button onClick={() => setModal({ kind: 'add' })}>
              <Plus className="size-4" /> Add device
            </Button>
          ) : undefined
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Cpu} label="Online" value={installed.filter((d) => d.status === 'online').length} sub={`of ${installed.length} installed`} tone="green" />
        <Stat icon={WifiOff} label="Offline" value={installed.filter((d) => d.status === 'offline').length} sub="No data in the last hour" tone={installed.some((d) => d.status === 'offline') ? 'red' : undefined} />
        <Stat icon={Wrench} label="Needs service" value={installed.filter((d) => d.status === 'needs_service').length} sub="Low battery or probe fault" tone={installed.some((d) => d.status === 'needs_service') ? 'amber' : undefined} />
        <Stat icon={PackagePlus} label="In stock" value={stock.length} sub="Ready to install or swap in" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
          <label htmlFor="dev-search" className="sr-only">
            Search devices
          </label>
          <input id="dev-search" type="search" placeholder="Search ID, property, owner…" className={cn(inputClass, 'pl-9')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select aria-label="Filter by type" className={cn(selectClass, 'w-auto')} value={type} onChange={(e) => setType(e.target.value as typeof type)}>
          <option value="all">All types</option>
          <option value="air">Air sensors</option>
          <option value="water">Water sensors</option>
        </select>
        <select aria-label="Filter by status" className={cn(selectClass, 'w-auto')} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="all">All statuses</option>
          <option value="online">Online</option>
          <option value="offline">Offline</option>
          <option value="needs_service">Needs service</option>
          <option value="stock">In stock</option>
          <option value="inactive">Deactivated</option>
        </select>
      </div>

      {!devices || !homes ? (
        <div className="h-48 animate-pulse rounded-xl bg-card" />
      ) : rows.length === 0 ? (
        <EmptyNote>No devices match these filters.</EmptyNote>
      ) : (
        <Table head={['Device ID', 'Type', 'Property', 'Owner', 'Installed on', 'Status', 'Last sync', 'Battery or power', '']} min={1180}>
          {rows.map((d) => {
            const h = homeOf(d.homeId)
            const inactive = d.status === 'inactive'
            return (
              <tr key={d.id} className={cn('border-t border-border align-top', inactive && 'bg-muted/50 text-slate-600')}>
                <td className="px-4 py-3">
                  <button type="button" className="font-mono font-semibold text-primary hover:underline" onClick={() => setModal({ kind: 'history', d })}>
                    {d.id}
                  </button>
                  <p className="text-xs text-slate-600">
                    {d.model} · fw {d.firmware}
                  </p>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <span className="inline-flex items-center gap-1.5">
                    {d.type === 'air' ? <Wind className="size-4 text-sky-700" aria-hidden="true" /> : <Droplets className="size-4 text-blue-700" aria-hidden="true" />}
                    {DEVICE_TYPE_LABEL[d.type]}
                  </span>
                </td>
                <td className="px-4 py-3">{inactive ? <span>{d.replacedBy ? `Replaced by ${d.replacedBy}` : '—'}</span> : <PropertyCell home={h} />}</td>
                <td className="px-4 py-3">
                  {h ? (
                    <>
                      <p>{h.ownerName}</p>
                      <p className="text-xs text-slate-600">{h.ownerPhone}</p>
                    </>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3">{fmtDate(d.installedOn)}</td>
                <td className="px-4 py-3">{!h && !inactive ? <Pill tone="blue">In stock</Pill> : <Pill tone={DEVICE_TONE[d.status]}>{DEVICE_STATUS_LABEL[d.status]}</Pill>}</td>
                <td className="whitespace-nowrap px-4 py-3" title={d.lastSyncAt ? fmtDateTime(d.lastSyncAt) : undefined}>
                  <span className={cn(d.status === 'offline' && h && 'font-medium text-red-700')}>{d.lastSyncAt ? timeAgo(d.lastSyncAt) : '—'}</span>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <PowerCell d={d} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  {write && !inactive && (
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="outline" onClick={() => setModal({ kind: 'assign', d })}>
                        {h ? 'Reassign' : 'Assign'}
                      </Button>
                      {h && (
                        <Button size="sm" variant="outline" onClick={() => setModal({ kind: 'replace', d })}>
                          Replace
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setModal({ kind: 'deactivate', d })}>
                        Deactivate
                      </Button>
                    </div>
                  )}
                  {write && inactive && !d.replacedBy && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        upsert([await organicApi.saveDevice(d.id, { status: 'offline', note: 'Reactivated into stock' })])
                        toast(`${d.id} is back in stock`)
                      }}
                    >
                      Reactivate
                    </Button>
                  )}
                </td>
              </tr>
            )
          })}
        </Table>
      )}

      {modal?.kind === 'add' && homes && (
        <AddDeviceModal
          homes={homes}
          onClose={() => setModal(null)}
          onDone={(d) => {
            upsert([d])
            setModal(null)
            toast(`${d.id} added`)
          }}
        />
      )}
      {modal?.kind === 'assign' && homes && (
        <AssignModal
          d={modal.d}
          homes={homes}
          onClose={() => setModal(null)}
          onDone={(d) => {
            upsert([d])
            setModal(null)
            toast(d.homeId ? `${d.id} assigned to ${homeOf(d.homeId)?.title}` : `${d.id} moved to stock`)
          }}
        />
      )}
      {modal?.kind === 'replace' && devices && (
        <ReplaceModal
          d={modal.d}
          spares={devices.filter((x) => !x.homeId && x.status !== 'inactive' && x.type === modal.d.type)}
          onClose={() => setModal(null)}
          onDone={(list) => {
            upsert(list)
            setModal(null)
            reload()
            toast(`${list[0]!.id} replaced by ${list[1]!.id}`)
          }}
        />
      )}
      {modal?.kind === 'deactivate' && (
        <DeactivateModal
          d={modal.d}
          onClose={() => setModal(null)}
          onDone={(d) => {
            upsert([d])
            setModal(null)
            toast(`${d.id} deactivated`)
          }}
        />
      )}
      {modal?.kind === 'history' && (
        <Modal title={`${modal.d.id} · history`} onClose={() => setModal(null)}>
          <ol className="space-y-3">
            {modal.d.history.map((x) => (
              <li key={x.id} className="flex gap-3 text-sm">
                <History className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
                <div>
                  <p>{x.text}</p>
                  <p className="text-xs text-slate-600">
                    {fmtDateTime(x.at)} · {x.by}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Modal>
      )}
    </div>
  )
}

function ErrorText({ error }: { error: string | null }) {
  return error ? (
    <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
      {error}
    </p>
  ) : null
}

function AddDeviceModal({ homes, onClose, onDone }: { homes: MonitoredHome[]; onClose: () => void; onDone: (d: MonitorDevice) => void }) {
  const [id, setId] = useState('')
  const [type, setType] = useState<DeviceType>('air')
  const [homeId, setHomeId] = useState('')
  const [source, setSource] = useState<'mains' | 'battery'>('mains')
  const [error, setError] = useState<string | null>(null)
  return (
    <Modal
      title="Add device"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!id.trim()}
            onClick={async () => {
              try {
                onDone(await organicApi.createDevice({ id, type, homeId: homeId || null, power: { source, level: source === 'battery' ? 100 : null } }))
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Could not add the device')
              }
            }}
          >
            Add device
          </Button>
        </>
      }
    >
      <ErrorText error={error} />
      <Field label="Device ID (printed on the sensor)" htmlFor="ad-id">
        <input id="ad-id" className={cn(inputClass, 'font-mono uppercase')} placeholder={type === 'air' ? 'AQ-1008' : 'WQ-2007'} value={id} onChange={(e) => setId(e.target.value)} />
      </Field>
      <Segmented<DeviceType>
        label="Sensor type"
        value={type}
        onChange={setType}
        options={[
          { key: 'air', label: 'Air sensor' },
          { key: 'water', label: 'Water sensor' },
        ]}
      />
      <HomeSelect homes={homes} id="ad-home" label="Install at (optional)" value={homeId} onChange={setHomeId} includeNone="Keep in stock" />
      <Field label="Power" htmlFor="ad-power">
        <select id="ad-power" className={selectClass} value={source} onChange={(e) => setSource(e.target.value as typeof source)}>
          <option value="mains">Mains power</option>
          <option value="battery">Battery</option>
        </select>
      </Field>
    </Modal>
  )
}

function AssignModal({ d, homes, onClose, onDone }: { d: MonitorDevice; homes: MonitoredHome[]; onClose: () => void; onDone: (d: MonitorDevice) => void }) {
  const [homeId, setHomeId] = useState(d.homeId ?? homes[0]?.id ?? '')
  const target = homes.find((h) => h.id === homeId)
  return (
    <Modal
      title={`Assign ${d.id}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={homeId === (d.homeId ?? '')}
            onClick={async () =>
              onDone(await organicApi.saveDevice(d.id, { homeId: homeId || null, note: homeId ? `Assigned to ${target?.title} (${target?.ownerName})` : 'Moved back to stock' }))
            }
          >
            Save
          </Button>
        </>
      }
    >
      <p className="text-sm text-slate-700">Pick the property — each one shows its owner — that this {DEVICE_TYPE_LABEL[d.type].toLowerCase()} belongs to.</p>
      <HomeSelect homes={homes} id="as-home" label="Property · owner" value={homeId} onChange={setHomeId} includeNone="Not installed (move to stock)" />
      {target && (
        <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 text-sm">
          <div>
            <dt className="text-xs text-slate-600">Owner</dt>
            <dd>{target.ownerName}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-600">Phone</dt>
            <dd>{target.ownerPhone || '—'}</dd>
          </div>
        </dl>
      )}
    </Modal>
  )
}

function ReplaceModal({ d, spares, onClose, onDone }: { d: MonitorDevice; spares: MonitorDevice[]; onClose: () => void; onDone: (list: MonitorDevice[]) => void }) {
  const [newId, setNewId] = useState(spares[0]?.id ?? '')
  const [error, setError] = useState<string | null>(null)
  return (
    <Modal
      title={`Replace ${d.id}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!newId.trim()}
            onClick={async () => {
              try {
                onDone(await organicApi.replaceDevice(d.id, { newId, model: d.model }))
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Could not replace the device')
              }
            }}
          >
            <Replace className="size-4" /> Replace
          </Button>
        </>
      }
    >
      <ErrorText error={error} />
      <p className="text-sm text-slate-700">
        The new sensor takes over this home and any open alerts. {d.id} is deactivated and kept in the history.
      </p>
      <Field label="New device ID" htmlFor="rp-id" hint={spares.length ? `In stock: ${spares.map((s) => s.id).join(', ')}` : 'No spare of this type in stock — type a new ID.'}>
        <input id="rp-id" list="rp-spares" className={cn(inputClass, 'font-mono uppercase')} value={newId} onChange={(e) => setNewId(e.target.value)} />
        <datalist id="rp-spares">
          {spares.map((s) => (
            <option key={s.id} value={s.id} />
          ))}
        </datalist>
      </Field>
    </Modal>
  )
}

function DeactivateModal({ d, onClose, onDone }: { d: MonitorDevice; onClose: () => void; onDone: (d: MonitorDevice) => void }) {
  const [reason, setReason] = useState('')
  return (
    <Modal
      title={`Deactivate ${d.id}?`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={async () => onDone(await organicApi.saveDevice(d.id, { status: 'inactive', homeId: null, note: `Deactivated${reason.trim() ? `: ${reason.trim()}` : ''}` }))}>
            Deactivate
          </Button>
        </>
      }
    >
      <p className="text-sm text-slate-700">The sensor stops reporting and is removed from its home. Readings already collected are kept.</p>
      <Field label="Reason (optional)" htmlFor="dv-reason">
        <input id="dv-reason" className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Owner sold the home" />
      </Field>
    </Modal>
  )
}

/* -------------------------------------------------------------------------- */
/* Live readings                                                              */
/* -------------------------------------------------------------------------- */

const LEVEL_TONE: Record<'good' | 'warning' | 'alert', PillTone> = { good: 'green', warning: 'amber', alert: 'red' }
const LEVEL_LABEL: Record<'good' | 'warning' | 'alert', string> = { good: 'Good', warning: 'Warning', alert: 'Alert' }

function tickFor(range: ReadingRange) {
  return (t: string) => {
    const d = new Date(t)
    return range === '24h' ? d.toLocaleTimeString('en-IN', { hour: 'numeric' }) : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  }
}

function MetricChart({ metric, series, band, range }: { metric: MetricKey; series: ReadingSeries; band: RangeBand; range: ReadingRange }) {
  const m = METRIC[metric]
  const data = series.points.filter((p) => p[metric] != null).map((p) => ({ t: p.t, v: p[metric] as number }))
  const latest = series.latest[metric]
  const level = latest == null ? null : levelFor(latest, band)
  const vals = data.map((d) => d.v)
  const lo = Math.min(...vals, band.goodMin)
  const hi = Math.max(...vals, Math.min(band.warnMax, Math.max(...vals) * 1.3))
  const summary = data.length ? `${m.label}: latest ${fmtMetric(metric, latest)}, ranging ${fmtMetric(metric, Math.min(...vals))} to ${fmtMetric(metric, Math.max(...vals))} over the last ${range}. Good range ${band.goodMin}–${band.goodMax}.` : `No ${m.label} data`
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-slate-700">{m.label}</p>
          <p className="mt-0.5 text-2xl font-bold tabular-nums">{fmtMetric(metric, latest)}</p>
        </div>
        {level && <Pill tone={LEVEL_TONE[level]}>{LEVEL_LABEL[level]}</Pill>}
      </div>
      <div className="mt-2 h-36 [&_*:focus]:outline-none" role="img" aria-label={summary}>
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-600">No readings in this period</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <ReferenceArea y1={band.goodMin} y2={band.goodMax} fill="#16a34a" fillOpacity={0.08} ifOverflow="hidden" />
              {band.warnMax < hi * 1.05 && <ReferenceLine y={band.warnMax} stroke="#d97706" strokeDasharray="4 3" ifOverflow="hidden" />}
              {band.warnMin > lo * 0.95 && band.warnMin > 0 && <ReferenceLine y={band.warnMin} stroke="#d97706" strokeDasharray="4 3" ifOverflow="hidden" />}
              <XAxis dataKey="t" tickFormatter={tickFor(range)} tick={{ fontSize: 10 }} stroke="#94a3b8" minTickGap={24} />
              <YAxis tick={{ fontSize: 10 }} stroke="#94a3b8" domain={[Math.floor(lo * 0.9), Math.ceil(hi * 1.05)]} width={44} />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                labelFormatter={(t) => fmtDateTime(String(t))}
                formatter={(v) => [fmtMetric(metric, Number(v)), m.short]}
              />
              <Line type="monotone" dataKey="v" stroke={m.kind === 'water' ? '#1d4ed8' : '#047857'} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  )
}

export function MonitoringReadingsPage() {
  const { homes, devices, ranges } = useMonitoring()
  const [params, setParams] = useSearchParams()
  const [range, setRange] = useState<ReadingRange>('24h')
  const [series, setSeries] = useState<ReadingSeries | null>(null)
  const homeId = params.get('home') ?? homes?.[0]?.id ?? ''
  const home = homes?.find((h) => h.id === homeId)

  useEffect(() => {
    if (!homeId) return
    let alive = true
    setSeries(null)
    organicApi
      .readings(homeId, range)
      .then((s) => alive && setSeries(s))
      .catch(() => alive && setSeries(null))
    return () => {
      alive = false
    }
  }, [homeId, range])

  const devs = (devices ?? []).filter((d) => d.homeId === homeId && d.status !== 'inactive')
  const air = devs.find((d) => d.type === 'air')
  const water = devs.find((d) => d.type === 'water')
  const aqi = series?.latest.aqi
  const band = aqiBand(aqi)

  const exportCsv = () => {
    if (!series || !home) return
    const cols: MetricKey[] = METRICS.map((m) => m.key).filter((k) => series.points.some((p) => p[k] != null))
    const head = ['time', ...cols.map((k) => `${k}${METRIC[k].unit ? ` (${METRIC[k].unit})` : ''}`)]
    const lines = series.points.map((p) => [p.t, ...cols.map((k) => (p[k] ?? '').toString())].join(','))
    const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `readings-${home.id}-${range}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      <OrganicPageHeader
        title="Live readings"
        tag="new"
        subtitle="Air and water readings for one monitored home."
        actions={
          <Button variant="outline" disabled={!series} onClick={exportCsv}>
            <Download className="size-4" /> Export CSV
          </Button>
        }
      />
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full max-w-md">
          {homes && <HomeSelect homes={homes} id="rd-home" label="Property" value={homeId} onChange={(v) => setParams({ home: v }, { replace: true })} />}
        </div>
        <Segmented<ReadingRange>
          label="Time range"
          value={range}
          onChange={setRange}
          options={[
            { key: '24h', label: '24 h' },
            { key: '7d', label: '7 d' },
            { key: '30d', label: '30 d' },
          ]}
        />
      </div>

      {home && (
        <p className="text-sm text-slate-700">
          Owner <strong>{home.ownerName}</strong> · {home.ownerPhone}
          {series?.latestAt && <> · last reading {timeAgo(series.latestAt)}</>}
          {home.contractId && (
            <>
              {' '}
              ·{' '}
              <Link to={`/admin/nri/contracts/${home.contractId}`} className="font-medium text-primary hover:underline">
                NRI contract {home.contractId}
              </Link>
            </>
          )}
        </p>
      )}

      {[air, water].filter((d): d is MonitorDevice => Boolean(d) && d!.status !== 'online').map((d) => (
        <p key={d.id} className={cn('rounded-lg px-4 py-3 text-sm', d.status === 'offline' ? 'bg-red-50 text-red-900' : 'bg-amber-50 text-amber-950')}>
          {DEVICE_TYPE_LABEL[d.type]} {d.id} is {DEVICE_STATUS_LABEL[d.status].toLowerCase()}
          {d.lastSyncAt ? ` — last synced ${timeAgo(d.lastSyncAt)}` : ''}.{' '}
          <Link to="/admin/monitoring/devices" className="font-medium underline">
            Open devices
          </Link>
        </p>
      ))}

      {!homes || !ranges ? (
        <div className="h-64 animate-pulse rounded-xl bg-card" />
      ) : (
        <>
          <section aria-labelledby="air-h" className="space-y-3">
            <h3 id="air-h" className="flex items-center gap-2 font-semibold">
              <Wind className="size-4 text-emerald-700" aria-hidden="true" /> Air
            </h3>
            {!air ? (
              <EmptyNote action={<Link to="/admin/monitoring/devices" className="text-sm font-medium text-primary hover:underline">Add an air sensor</Link>}>No air sensor at this home.</EmptyNote>
            ) : !series ? (
              <div className="h-48 animate-pulse rounded-xl bg-card" />
            ) : (
              <>
                <Card className="grid gap-5 p-5 lg:grid-cols-[260px_minmax(0,1fr)]">
                  <div className="flex items-center gap-4">
                    <span className="flex size-20 shrink-0 items-center justify-center rounded-full text-2xl font-bold" style={{ background: band?.color ?? '#e2e8f0', color: band?.text ?? '#0f172a' }}>
                      {aqi ?? '—'}
                    </span>
                    <div>
                      <p className="text-sm text-slate-600">Indoor AQI</p>
                      <p className="text-lg font-semibold">{band?.label ?? 'No data'}</p>
                      <p className="text-xs text-slate-600">From PM2.5 (CPCB scale)</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <AqiScale value={aqi} />
                    <MetricChart metric="aqi" series={series} band={bandFor(ranges, homeId, 'aqi')} range={range} />
                  </div>
                </Card>
                <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
                  {(['pm25', 'co2', 'humidity', 'temperature'] as MetricKey[]).map((k) => (
                    <MetricChart key={k} metric={k} series={series} band={bandFor(ranges, homeId, k)} range={range} />
                  ))}
                </div>
              </>
            )}
          </section>
          <section aria-labelledby="water-h" className="space-y-3">
            <h3 id="water-h" className="flex items-center gap-2 font-semibold">
              <Droplets className="size-4 text-blue-700" aria-hidden="true" /> Water
            </h3>
            {!water ? (
              <EmptyNote action={<Link to="/admin/monitoring/devices" className="text-sm font-medium text-primary hover:underline">Add a water sensor</Link>}>No water sensor at this home.</EmptyNote>
            ) : !series ? (
              <div className="h-48 animate-pulse rounded-xl bg-card" />
            ) : (
              <div className="grid gap-4 md:grid-cols-3">
                {(['tds', 'ph', 'hardness'] as MetricKey[]).map((k) => (
                  <MetricChart key={k} metric={k} series={series} band={bandFor(ranges, homeId, k)} range={range} />
                ))}
              </div>
            )}
          </section>
          <p className="text-xs text-slate-600">
            Green shading is the good range and dashed lines are warning limits for this home.{' '}
            <Link to="/admin/monitoring/ranges" className="font-medium text-primary hover:underline">
              Edit healthy ranges
            </Link>
          </p>
        </>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Healthy ranges                                                             */
/* -------------------------------------------------------------------------- */

function bandError(b: RangeBand) {
  if ([b.goodMin, b.goodMax, b.warnMin, b.warnMax].some((n) => Number.isNaN(n))) return 'Enter numbers only.'
  if (b.goodMin > b.goodMax) return 'Good min is above good max.'
  if (b.warnMin > b.goodMin || b.warnMax < b.goodMax) return 'The warning range must contain the good range.'
  return null
}

function alertText(b: RangeBand, unit: string) {
  const parts = [b.warnMin > 0 ? `below ${b.warnMin}` : null, `above ${b.warnMax}`].filter(Boolean)
  return `${parts.join(' or ')}${unit ? ` ${unit}` : ''}`
}

export function MonitoringRangesPage() {
  const { homes, ranges, setRanges } = useMonitoring()
  const [draft, setDraft] = useState<Pick<HealthyRanges, 'global' | 'overrides'> | null>(null)
  const [scope, setScope] = useState('global')
  const [toastNode, toast] = useToast()
  const write = canWrite()

  useEffect(() => {
    if (ranges && !draft) setDraft({ global: structuredClone(ranges.global), overrides: structuredClone(ranges.overrides) })
  }, [ranges, draft])

  if (!draft || !ranges || !homes) return <div className="mx-auto h-64 max-w-[1600px] animate-pulse rounded-xl bg-card" />

  const dirty = JSON.stringify(draft.global) !== JSON.stringify(ranges.global) || JSON.stringify(draft.overrides) !== JSON.stringify(ranges.overrides)
  const isGlobal = scope === 'global'
  const ov = draft.overrides[scope] ?? {}
  const rowBand = (k: MetricKey) => (isGlobal ? draft.global[k] : (ov[k] ?? draft.global[k]))
  const errors = METRICS.map((m) => [m.key, bandError(draft.global[m.key])] as const)
    .concat(Object.entries(draft.overrides).flatMap(([, o]) => Object.entries(o).map(([k, b]) => [k as MetricKey, bandError(b as RangeBand)] as const)))
    .filter(([, e]) => e)

  const setBand = (k: MetricKey, p: Partial<RangeBand>) => {
    if (isGlobal) setDraft({ ...draft, global: { ...draft.global, [k]: { ...draft.global[k], ...p } } })
    else setDraft({ ...draft, overrides: { ...draft.overrides, [scope]: { ...ov, [k]: { ...rowBand(k), ...p } } } })
  }
  const toggleOverride = (k: MetricKey, on: boolean) => {
    const next = { ...ov }
    if (on) next[k] = { ...draft.global[k] }
    else delete next[k]
    const overrides = { ...draft.overrides, [scope]: next }
    if (!Object.keys(next).length) delete overrides[scope]
    setDraft({ ...draft, overrides })
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      {toastNode}
      <OrganicPageHeader
        title="Healthy ranges"
        tag="new"
        subtitle="Good, warning and alert limits for each reading. Homes use the global defaults unless they have their own override."
        actions={
          write ? (
            <>
              <Button variant="outline" disabled={!dirty} onClick={() => setDraft({ global: structuredClone(ranges.global), overrides: structuredClone(ranges.overrides) })}>
                Discard
              </Button>
              <Button
                disabled={!dirty || errors.length > 0}
                onClick={async () => {
                  const saved = await organicApi.saveRanges(draft)
                  setRanges(saved)
                  setDraft({ global: structuredClone(saved.global), overrides: structuredClone(saved.overrides) })
                  toast('Healthy ranges saved')
                }}
              >
                Save ranges
              </Button>
            </>
          ) : undefined
        }
      />
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Showing" htmlFor="rg-scope" className="w-full max-w-md">
          <select id="rg-scope" className={selectClass} value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="global">Global defaults (all homes)</option>
            {homes.map((h) => (
              <option key={h.id} value={h.id}>
                {homeLabel(h)}
                {draft.overrides[h.id] ? ` · ${Object.keys(draft.overrides[h.id]!).length} override(s)` : ''}
              </option>
            ))}
          </select>
        </Field>
        <p className="pb-2 text-xs text-slate-600">Last saved {fmtDateTime(ranges.updatedAt)}</p>
      </div>

      <CareCard icon={SlidersHorizontal} tone="green" title={isGlobal ? 'Global defaults' : `Overrides for ${homes.find((h) => h.id === scope)?.title}`} subtitle={isGlobal ? 'Used by every home without an override' : 'Turn on Override for a reading to set limits for this home only'} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-medium">Reading</th>
                {!isGlobal && <th className="px-4 py-2.5 font-medium">Override</th>}
                <th className="px-4 py-2.5 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-green-600" aria-hidden="true" /> Good (min – max)
                  </span>
                </th>
                <th className="px-4 py-2.5 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" /> Warning (min – max)
                  </span>
                </th>
                <th className="px-4 py-2.5 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-red-600" aria-hidden="true" /> Alert when
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {METRICS.map((m) => {
                const b = rowBand(m.key)
                const overridden = !isGlobal && Boolean(ov[m.key])
                const editable = write && (isGlobal || overridden)
                const err = bandError(b)
                const num = (field: keyof RangeBand, label: string) => (
                  <>
                    <label htmlFor={`rg-${m.key}-${field}`} className="sr-only">
                      {m.short} {label}
                    </label>
                    <input
                      id={`rg-${m.key}-${field}`}
                      type="number"
                      step={m.decimals ? 0.1 : 1}
                      disabled={!editable}
                      className={cn(inputClass, 'w-24 text-right tabular-nums')}
                      value={b[field]}
                      onChange={(e) => setBand(m.key, { [field]: e.target.value === '' ? Number.NaN : Number(e.target.value) })}
                    />
                  </>
                )
                return (
                  <tr key={m.key} className={cn('border-t border-border', !isGlobal && !overridden && 'bg-muted/40')}>
                    <td className="px-4 py-3">
                      <p className="font-medium">
                        {m.label} {m.unit && <span className="text-xs font-normal text-slate-600">({m.unit})</span>}
                      </p>
                      <p className="flex items-center gap-1 text-xs text-slate-600">
                        {m.kind === 'air' ? <Wind className="size-3" aria-hidden="true" /> : <Droplets className="size-3" aria-hidden="true" />}
                        {m.kind === 'air' ? 'Air' : 'Water'}
                      </p>
                      {err && <p className="mt-1 text-xs font-medium text-red-700">{err}</p>}
                    </td>
                    {!isGlobal && (
                      <td className="px-4 py-3">
                        <label className="inline-flex items-center gap-2 text-sm">
                          <input type="checkbox" className="size-4 accent-blue-600" disabled={!write} checked={overridden} onChange={(e) => toggleOverride(m.key, e.target.checked)} />
                          {overridden ? 'This home' : 'Global'}
                        </label>
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {num('goodMin', 'good minimum')}
                        <span aria-hidden="true">–</span>
                        {num('goodMax', 'good maximum')}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {num('warnMin', 'warning minimum')}
                        <span aria-hidden="true">–</span>
                        {num('warnMax', 'warning maximum')}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-red-800">{err ? '—' : alertText(b, m.unit)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t border-border px-5 py-3 text-xs text-slate-600">
          Values in the good range show green in the owner app. Values outside good but inside warning show amber. Anything beyond warning raises an alert.
        </p>
      </CareCard>
      {Object.keys(draft.overrides).length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-600">Homes with overrides:</span>
          {Object.entries(draft.overrides).map(([hid, o]) => (
            <button key={hid} type="button" onClick={() => setScope(hid)} className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium hover:bg-muted">
              {homes.find((h) => h.id === hid)?.title ?? hid} · {Object.keys(o).map((k) => METRIC[k as MetricKey].short).join(', ')}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Alerts                                                                     */
/* -------------------------------------------------------------------------- */

type AlertTab = 'open' | 'acknowledged' | 'resolved' | 'all'
type AlertModal = { kind: 'note' | 'resolve' | 'ticket'; a: MonitorAlert }

export function MonitoringAlertsPage() {
  const { homes, alerts, setAlerts } = useMonitoring()
  const [tab, setTab] = useState<AlertTab>('open')
  const [modal, setModal] = useState<AlertModal | null>(null)
  const techs = useStaff(['technician', 'vendor', 'maintenance_coordinator'])
  const [toastNode, toast] = useToast()
  const write = canWrite()

  const homeOf = (id: string) => homes?.find((h) => h.id === id)
  const replace = (a: MonitorAlert) => setAlerts((prev) => (prev ?? []).map((x) => (x.id === a.id ? a : x)))
  const list = (alerts ?? []).filter((a) => tab === 'all' || a.status === tab)
  const count = (s: AlertStatus) => (alerts ?? []).filter((a) => a.status === s).length

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      {toastNode}
      <OrganicPageHeader title="Alerts" tag="new" subtitle="Readings that went outside the healthy range. Assign a technician, add notes, raise a service ticket and resolve." />
      <Tabs<AlertTab>
        label="Alert status"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'open', label: 'Open', count: count('open'), tone: 'red' },
          { key: 'acknowledged', label: 'Acknowledged', count: count('acknowledged') },
          { key: 'resolved', label: 'Resolved', count: count('resolved') },
          { key: 'all', label: 'All', count: alerts?.length ?? 0 },
        ]}
      />
      {!alerts || !homes ? (
        <div className="h-48 animate-pulse rounded-xl bg-card" />
      ) : list.length === 0 ? (
        <EmptyNote>{tab === 'open' ? 'No open alerts — every reading is in range.' : 'Nothing here.'}</EmptyNote>
      ) : (
        <Table head={['Property', 'Reading', 'Value', 'Time', 'Owner notified', 'Status', 'Assigned to', '']} min={1240}>
          {list.map((a) => {
            const h = homeOf(a.homeId)
            const m = METRIC[a.metric]
            return (
              <tr key={a.id} className={cn('border-t border-border align-top', a.status === 'open' && a.level === 'alert' && 'bg-red-50/50')}>
                <td className="px-4 py-3">
                  <PropertyCell home={h} sub={<> · {h?.ownerName}</>} />
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {a.id} · {a.deviceId}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium">{m.label}</p>
                  <Pill tone={a.level === 'alert' ? 'red' : 'amber'} className="mt-1">
                    {a.level === 'alert' ? 'Alert' : 'Warning'}
                  </Pill>
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">
                  <Link to={`/admin/monitoring/readings?home=${a.homeId}`} className={cn('hover:underline', a.level === 'alert' ? 'text-red-700' : 'text-amber-800')}>
                    {fmtMetric(a.metric, a.value)}
                  </Link>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <p>{fmtDateTime(a.at)}</p>
                  <p className="text-xs text-slate-600">{timeAgo(a.at)}</p>
                </td>
                <td className="px-4 py-3">{a.ownerNotified ? <Pill tone="green">Yes</Pill> : <Pill tone="slate">No</Pill>}</td>
                <td className="px-4 py-3">
                  <Pill tone={ALERT_TONE[a.status]}>{ALERT_STATUS_LABEL[a.status]}</Pill>
                  {a.resolvedAt && <p className="mt-1 text-xs text-slate-600">{fmtDateTime(a.resolvedAt)}</p>}
                  {a.ticket && (
                    <Link to={`/admin/nri/contracts/${a.ticket.contractId}?tab=operations&area=repairs`} className="mt-1 flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                      <Ticket className="size-3" aria-hidden="true" /> {a.ticket.repairId}
                    </Link>
                  )}
                  {a.notes.length > 0 && <p className="mt-1 text-xs text-slate-600">{a.notes.length} note{a.notes.length > 1 ? 's' : ''}</p>}
                </td>
                <td className="px-4 py-3">
                  <label htmlFor={`as-${a.id}`} className="sr-only">
                    Assign technician for {a.id}
                  </label>
                  <select
                    id={`as-${a.id}`}
                    disabled={!write || a.status === 'resolved'}
                    className={cn(selectClass, 'w-44')}
                    value={a.assigneeId ?? ''}
                    onChange={async (e) => {
                      const assigneeId = e.target.value || null
                      replace(await organicApi.saveAlert(a.id, { assigneeId, ...(a.status === 'open' && assigneeId ? { status: 'acknowledged' as const } : {}) }))
                      toast(assigneeId ? `Assigned to ${techs.find((t) => t.id === assigneeId)?.name}` : 'Unassigned')
                    }}
                  >
                    <option value="">Unassigned</option>
                    {techs.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                        {t.trade ? ` · ${t.trade}` : ''}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  {write && (
                    <div className="flex flex-wrap justify-end gap-1">
                      <Button size="sm" variant="outline" onClick={() => setModal({ kind: 'note', a })}>
                        <MessageSquarePlus className="size-3.5" /> Note
                      </Button>
                      {!a.ticket && a.status !== 'resolved' && (
                        <Button size="sm" variant="outline" onClick={() => setModal({ kind: 'ticket', a })}>
                          <Ticket className="size-3.5" /> Service ticket
                        </Button>
                      )}
                      {a.status !== 'resolved' ? (
                        <Button size="sm" onClick={() => setModal({ kind: 'resolve', a })}>
                          <CheckCircle2 className="size-3.5" /> Resolve
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            replace(await organicApi.saveAlert(a.id, { status: 'open' }))
                            toast(`${a.id} reopened`)
                          }}
                        >
                          Reopen
                        </Button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            )
          })}
        </Table>
      )}

      {modal?.kind === 'note' && (
        <NoteModal
          a={modal.a}
          onClose={() => setModal(null)}
          onDone={(a) => {
            replace(a)
            setModal({ kind: 'note', a })
            toast('Note added')
          }}
        />
      )}
      {modal?.kind === 'resolve' && (
        <ResolveModal
          a={modal.a}
          onClose={() => setModal(null)}
          onDone={(a) => {
            replace(a)
            setModal(null)
            toast(`${a.id} resolved`)
          }}
        />
      )}
      {modal?.kind === 'ticket' && homes && (
        <TicketModal
          a={modal.a}
          home={homeOf(modal.a.homeId)}
          techs={techs}
          onClose={() => setModal(null)}
          onDone={(a) => {
            replace(a)
            setModal(null)
            toast(`Repair ticket ${a.ticket?.repairId} raised on ${a.ticket?.contractId}`)
          }}
        />
      )}
    </div>
  )
}

function NoteModal({ a, onClose, onDone }: { a: MonitorAlert; onClose: () => void; onDone: (a: MonitorAlert) => void }) {
  const [text, setText] = useState('')
  return (
    <Modal
      title={`Notes · ${a.id}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            disabled={!text.trim()}
            onClick={async () => {
              onDone(await organicApi.addAlertNote(a.id, text))
              setText('')
            }}
          >
            Add note
          </Button>
        </>
      }
    >
      {a.notes.length === 0 ? (
        <p className="text-sm text-slate-600">No notes yet.</p>
      ) : (
        <ol className="space-y-2">
          {a.notes.map((n) => (
            <li key={n.id} className="rounded-lg bg-muted px-3 py-2 text-sm">
              <p>{n.text}</p>
              <p className="text-xs text-slate-600">
                {fmtDateTime(n.at)} · {n.by}
              </p>
            </li>
          ))}
        </ol>
      )}
      <Field label="New note" htmlFor="an-text">
        <textarea id="an-text" rows={3} className={textareaClass} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
    </Modal>
  )
}

function ResolveModal({ a, onClose, onDone }: { a: MonitorAlert; onClose: () => void; onDone: (a: MonitorAlert) => void }) {
  const [text, setText] = useState('')
  return (
    <Modal
      title={`Resolve ${a.id}?`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={async () => {
              if (text.trim()) await organicApi.addAlertNote(a.id, `Resolved: ${text.trim()}`)
              onDone(await organicApi.saveAlert(a.id, { status: 'resolved' }))
            }}
          >
            Resolve
          </Button>
        </>
      }
    >
      <p className="text-sm text-slate-700">
        {METRIC[a.metric].label} was {fmtMetric(a.metric, a.value)}. Resolve once the reading is back in range or the cause is fixed.
      </p>
      <Field label="What fixed it? (optional)" htmlFor="rs-text">
        <textarea id="rs-text" rows={2} className={textareaClass} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
    </Modal>
  )
}

function TicketModal({ a, home, techs, onClose, onDone }: { a: MonitorAlert; home: MonitoredHome | undefined; techs: { id: string; name: string; trade?: string }[]; onClose: () => void; onDone: (a: MonitorAlert) => void }) {
  const navigate = useNavigate()
  const [title, setTitle] = useState(`${METRIC[a.metric].label} out of range — check sensor and fix cause`)
  const [assigneeId, setAssigneeId] = useState(a.assigneeId ?? '')
  const [cost, setCost] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!home?.contractId)
    return (
      <Modal title="Raise a service ticket" onClose={onClose} footer={<Button variant="outline" onClick={onClose}>Close</Button>}>
        <p className="text-sm text-slate-700">
          {home?.title ?? 'This home'} has no NRI maintenance contract, so there is no repair ticket list to add to. Assign a technician on the alert instead, or start a maintenance contract for the owner.
        </p>
        <Button variant="outline" onClick={() => navigate('/admin/nri/contracts')}>
          Open NRI contracts
        </Button>
      </Modal>
    )
  return (
    <Modal
      title="Raise a service ticket"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!title.trim() || busy}
            onClick={async () => {
              setBusy(true)
              try {
                const c = await careApi.contract(home.contractId!)
                const repair: NriRepair = {
                  id: uid('RP'),
                  title: `${title.trim()} (monitoring alert ${a.id})`,
                  raisedAt: new Date().toISOString(),
                  assigneeId: assigneeId || null,
                  materialCost: cost,
                  labourNote: `Raised from Home Monitoring · ${METRIC[a.metric].label} ${fmtMetric(a.metric, a.value)}`,
                  status: 'awaiting_approval',
                }
                await careApi.saveContract(c.id, { ops: { ...c.ops, repairs: [...c.ops.repairs, repair] } })
                onDone(await organicApi.saveAlert(a.id, { ticket: { contractId: c.id, repairId: repair.id, at: repair.raisedAt }, assigneeId: assigneeId || a.assigneeId, status: a.status === 'open' ? 'acknowledged' : a.status }))
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Could not raise the ticket')
              } finally {
                setBusy(false)
              }
            }}
          >
            <Ticket className="size-4" /> Raise ticket
          </Button>
        </>
      }
    >
      <ErrorText error={error} />
      <p className="flex items-start gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-950">
        <ExternalLink className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Adds a repair ticket to NRI contract {home.contractId} ({home.ownerName}). It appears in NRI Maintenance › Operations › Repair tickets and waits for owner approval.
      </p>
      <Field label="Ticket title" htmlFor="tk-title">
        <input id="tk-title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Technician / vendor" htmlFor="tk-as">
          <select id="tk-as" className={selectClass} value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
            <option value="">Assign later</option>
            {techs.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {t.trade ? ` · ${t.trade}` : ''}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Material estimate (₹)" htmlFor="tk-cost">
          <input id="tk-cost" type="number" min={0} className={cn(inputClass, 'text-right')} value={cost} onChange={(e) => setCost(Number(e.target.value) || 0)} />
        </Field>
      </div>
    </Modal>
  )
}

/* -------------------------------------------------------------------------- */
/* Owner app sync                                                             */
/* -------------------------------------------------------------------------- */

export function MonitoringSyncPage() {
  const { homes, setHomes, devices, alerts } = useMonitoring()
  const [toastNode, toast] = useToast()
  const [open, setOpen] = useState<string | null>(null)
  const write = canWrite()

  const kindsAt = (hid: string) => new Set((devices ?? []).filter((d) => d.homeId === hid && d.status !== 'inactive').map((d) => d.type))
  const save = async (h: MonitoredHome, p: Partial<MonitoredHome['app']>) => {
    const next = await organicApi.saveHome(h.id, { app: { ...h.app, ...p } })
    setHomes((prev) => (prev ?? []).map((x) => (x.id === h.id ? next : x)))
    return next
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      {toastNode}
      <OrganicPageHeader title="Owner app sync" tag="new" subtitle="Which readings each owner sees in the Builtglory app, and alert pushes sent to them." />
      {!homes || !devices || !alerts ? (
        <div className="h-48 animate-pulse rounded-xl bg-card" />
      ) : (
        <Table head={['Property · owner', 'Owner app', 'Readings the owner sees', 'Last alert sent', '']} min={1100}>
          {homes.map((h) => {
            const kinds = kindsAt(h.id)
            const available = METRICS.filter((m) => kinds.has(m.kind))
            const openAlerts = alerts.filter((a) => a.homeId === h.id && a.status !== 'resolved').length
            return (
              <tr key={h.id} className="border-t border-border align-top">
                <td className="px-4 py-3">
                  <PropertyCell home={h} />
                  <p className="mt-1 text-sm">{h.ownerName}</p>
                  <p className="text-xs text-slate-600">{h.ownerPhone}</p>
                </td>
                <td className="px-4 py-3">
                  {h.app.installed ? (
                    <>
                      <Pill tone="green" icon={Smartphone}>
                        Installed
                      </Pill>
                      <p className="mt-1 text-xs text-slate-600">Opened {timeAgo(h.app.lastOpenAt)}</p>
                      <label className="mt-2 flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          className="size-4 accent-blue-600"
                          disabled={!write}
                          checked={h.app.pushEnabled}
                          onChange={async (e) => {
                            await save(h, { pushEnabled: e.target.checked })
                            toast(e.target.checked ? 'Push alerts on' : 'Push alerts off — owner gets SMS instead')
                          }}
                        />
                        Push alerts
                      </label>
                    </>
                  ) : (
                    <>
                      <Pill tone="slate">Not installed</Pill>
                      <p className="mt-1 text-xs text-slate-600">Invite the owner to install the app</p>
                    </>
                  )}
                </td>
                <td className="px-4 py-3">
                  {available.length === 0 ? (
                    <span className="text-sm text-slate-600">No sensors at this home</span>
                  ) : (
                    <fieldset>
                      <legend className="sr-only">Readings shown to {h.ownerName}</legend>
                      <div className="flex max-w-md flex-wrap gap-1.5">
                        {available.map((m) => {
                          const on = h.app.visible.includes(m.key)
                          return (
                            <label key={m.key} className={cn('inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium', on ? 'border-green-300 bg-green-50 text-green-900' : 'border-border bg-card text-slate-600', !write && 'cursor-default')}>
                              <input
                                type="checkbox"
                                className="size-3.5 accent-green-700"
                                disabled={!write}
                                checked={on}
                                onChange={async () => {
                                  const visible = on ? h.app.visible.filter((k) => k !== m.key) : [...h.app.visible, m.key]
                                  await save(h, { visible })
                                  toast(`${m.short} ${on ? 'hidden from' : 'shown to'} ${h.ownerName}`)
                                }}
                              />
                              {m.short}
                            </label>
                          )
                        })}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {h.app.visible.filter((k) => available.some((m) => m.key === k)).length} of {available.length} shown
                      </p>
                    </fieldset>
                  )}
                </td>
                <td className="px-4 py-3">
                  {h.app.lastAlertSentAt ? (
                    <>
                      <p className="text-sm">{fmtDateTime(h.app.lastAlertSentAt)}</p>
                      <p className="line-clamp-1 text-xs text-slate-600">{h.app.sent[0]?.text}</p>
                    </>
                  ) : (
                    <span className="text-sm text-slate-600">None yet</span>
                  )}
                  <p className="mt-1 text-xs text-slate-600">
                    {openAlerts} open alert{openAlerts === 1 ? '' : 's'}
                  </p>
                  {h.app.sent.length > 0 && (
                    <button type="button" className="mt-1 text-xs font-medium text-primary hover:underline" aria-expanded={open === h.id} onClick={() => setOpen(open === h.id ? null : h.id)}>
                      {open === h.id ? 'Hide' : 'Show'} send log
                    </button>
                  )}
                  {open === h.id && (
                    <ol className="mt-2 space-y-1 border-l-2 border-border pl-3">
                      {h.app.sent.map((s) => (
                        <li key={s.id} className="text-xs">
                          <span className="font-medium">{s.text}</span>
                          <span className="block text-slate-600">
                            {fmtDateTime(s.at)} · {s.by}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  {write && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!h.app.installed}
                      title={h.app.installed ? undefined : 'The owner has not installed the app'}
                      onClick={async () => {
                        try {
                          const next = await organicApi.resendAlert(h.id)
                          setHomes((prev) => (prev ?? []).map((x) => (x.id === h.id ? next : x)))
                          toast(`Sent to ${h.ownerName}: ${next.app.sent[0]?.text}`)
                        } catch (e) {
                          toast(e instanceof Error ? e.message : 'Could not send')
                        }
                      }}
                    >
                      <Send className="size-3.5" /> Resend alert
                    </Button>
                  )}
                </td>
              </tr>
            )
          })}
        </Table>
      )}
      <p className="flex items-center gap-2 text-xs text-slate-600">
        <BellRing className="size-3.5" aria-hidden="true" /> Alerts go out automatically when a reading crosses the alert limit. “Resend alert” re-sends the latest open alert, or a status update if all readings are normal.
      </p>
    </div>
  )
}
