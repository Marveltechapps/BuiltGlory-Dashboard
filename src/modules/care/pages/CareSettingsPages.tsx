import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, ArrowUpRight, BellRing, ImageUp, LayoutGrid, SlidersHorizontal, Sparkles, Timer } from 'lucide-react'
import { aiSampleCount, careApi, type CareFilters, type CareSettings, type HomeCategory, type PropertyCare } from '@/api/adminCare'
import { readAdminSession } from '@/api/admin'
import { listAdminProperties } from '@/api/adminProperties'
import { Button } from '@/components/base/button'
import { CareCard, EmptyNote, Field, NewTag, Pill, Switch, duration, filesToDataUrls, fmtDateTime, inputClass, inrShort, selectClass, useToast } from '@/components/care/CareUi'
import { refreshAlerts, useCareAlerts, useCareMap, useCareSettings, useNow, useStaff } from '@/components/care/careStore'
import { cn } from '@/lib/utils'
import { organicApi, type BytesPanel, type OrganicTab } from '@/api/adminOrganic'
import { PROPERTY_TYPE_SLUG_TO_BACKEND } from '@/domain/properties'
import { ChangeTag, OrganicPageHeader } from '@/components/organic/OrganicBits'

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Category tiles editor (shared by Properties › Categories and Home page)     */
/* -------------------------------------------------------------------------- */

/** Which Organic page tabs and which Built Glory Bytes panel use each category (read-only). */
function useCategoryUsage(enabled: boolean) {
  const [tabs, setTabs] = useState<OrganicTab[] | null>(null)
  const [panels, setPanels] = useState<BytesPanel[] | null>(null)
  useEffect(() => {
    if (!enabled) return
    organicApi.page().then((p) => setTabs(p.published.tabs)).catch(() => setTabs([]))
    organicApi.bytes().then(setPanels).catch(() => setPanels([]))
  }, [enabled])
  return (slug: string) => {
    const type = PROPERTY_TYPE_SLUG_TO_BACKEND[slug]
    if (!type || !tabs || !panels) return null
    return {
      tabs: tabs.filter((t) => t.isAll || t.types.includes(type)),
      panel: panels.find((p) => p.types.includes(type)) ?? null,
    }
  }
}

function CategoryUsageCell({ usage, loading }: { usage: ReturnType<ReturnType<typeof useCategoryUsage>>; loading: boolean }) {
  if (loading) return <span className="inline-block h-4 w-24 animate-pulse rounded bg-muted" />
  if (!usage) return <span className="text-xs text-slate-600">Not a listing type</span>
  return (
    <div className="space-y-1 text-xs">
      <p className="flex flex-wrap items-center gap-1">
        <span className="text-slate-600">Organic tabs:</span>
        {usage.tabs.length ? (
          usage.tabs.map((t) => (
            <Link key={t.id} to="/admin/content/organic?tab=tabs" className={cn('rounded-full bg-green-50 px-2 py-0.5 font-medium text-green-900 hover:underline', !t.visible && 'opacity-60')} title={t.visible ? undefined : 'Hidden tab'}>
              {t.name}
            </Link>
          ))
        ) : (
          <span className="text-slate-600">none</span>
        )}
      </p>
      <p className="flex flex-wrap items-center gap-1">
        <span className="text-slate-600">Bytes panel:</span>
        {usage.panel ? (
          <Link to={`/admin/content/bytes?panel=${usage.panel.key}`} className="rounded-full bg-blue-50 px-2 py-0.5 font-medium text-blue-900 hover:underline">
            {usage.panel.name}
          </Link>
        ) : (
          <span className="text-slate-600">none</span>
        )}
      </p>
    </div>
  )
}

export function CategoryTilesEditor({ showUsage = false }: { showUsage?: boolean } = {}) {
  const [cats, setCats] = useState<HomeCategory[] | null>(null)
  const [dirty, setDirty] = useState(false)
  const [toastNode, toast] = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [imgFor, setImgFor] = useState<string | null>(null)
  const usageFor = useCategoryUsage(showUsage)
  const usageLoading = showUsage && usageFor('plot') === null
  useEffect(() => {
    void careApi.categories().then(setCats)
  }, [])
  const sorted = useMemo(() => [...(cats ?? [])].sort((a, b) => a.order - b.order), [cats])
  const patch = (id: string, p: Partial<HomeCategory>) => {
    setCats((c) => (c ?? []).map((x) => (x.id === id ? { ...x, ...p } : x)))
    setDirty(true)
  }
  const move = (i: number, dir: -1 | 1) => {
    const next = [...sorted]
    const j = i + dir
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    setCats(next.map((c, k) => ({ ...c, order: k + 1 })))
    setDirty(true)
  }
  const shown = sorted.filter((c) => c.visible).length

  return (
    <CareCard
      icon={LayoutGrid}
      tone="blue"
      title={`Category tiles · ${sorted.length}`}
      subtitle={`${shown} shown on Home · every tile opens the normal property list`}
      actions={
        <Button
          size="sm"
          disabled={!dirty}
          onClick={async () => {
            setCats(await careApi.saveCategories(sorted))
            setDirty(false)
            toast('Categories saved')
          }}
        >
          Save categories
        </Button>
      }
      bodyClassName="p-0"
    >
      {toastNode}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label="Choose category image"
        onChange={async (e) => {
          if (!e.target.files?.length || !imgFor) return
          const [url] = await filesToDataUrls(e.target.files, 480)
          patch(imgFor, { image: url })
          e.target.value = ''
        }}
      />
      {!cats ? (
        <div className="m-5 h-64 animate-pulse rounded-lg bg-muted" />
      ) : (
        <div className="overflow-x-auto">
          <table className={cn('w-full text-sm', showUsage ? 'min-w-[900px]' : 'min-w-[640px]')}>
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="w-28 px-4 py-2.5 font-medium">Order</th>
                <th className="w-28 px-4 py-2.5 font-medium">Image</th>
                <th className="px-4 py-2.5 font-medium">Category</th>
                <th className="w-32 px-4 py-2.5 font-medium">On Home</th>
                {showUsage && (
                  <th className="px-4 py-2.5 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      Used by <ChangeTag kind="new" />
                    </span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {sorted.map((c, i) => (
                <tr key={c.id} className={cn('border-t border-border', !c.visible && 'bg-muted/40')}>
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-1">
                      <span className="w-6 text-center font-semibold">{c.order}</span>
                      <button type="button" aria-label={`Move ${c.label} up`} disabled={i === 0} onClick={() => move(i, -1)} className="rounded p-1 text-slate-600 hover:bg-muted disabled:opacity-30">
                        <ArrowUp className="size-4" />
                      </button>
                      <button type="button" aria-label={`Move ${c.label} down`} disabled={i === sorted.length - 1} onClick={() => move(i, 1)} className="rounded p-1 text-slate-600 hover:bg-muted disabled:opacity-30">
                        <ArrowDown className="size-4" />
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    <button
                      type="button"
                      onClick={() => {
                        setImgFor(c.id)
                        fileRef.current?.click()
                      }}
                      className="group relative block h-12 w-20 overflow-hidden rounded-md border border-border"
                      aria-label={`Replace ${c.label} image`}
                    >
                      <img src={c.image} alt="" className="size-full object-cover" />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                        <ImageUp className="size-4" aria-hidden="true" />
                      </span>
                    </button>
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input aria-label={`${c.slug} label`} className={cn(inputClass, 'w-52')} value={c.label} onChange={(e) => patch(c.id, { label: e.target.value })} />
                      {c.isNew && <NewTag />}
                      {c.imageAndOrderOnly && <Pill tone="slate">Image & order only</Pill>}
                      {showUsage && c.slug === 'ceo-mansion' && <ChangeTag kind="update" />}
                    </div>
                    {showUsage && (
                      <p className="mt-1 text-xs text-slate-600">
                        id: <code className="font-mono">{c.slug}</code>
                        {c.slug === 'ceo-mansion' && ' · renamed from “CEO Mansion” (label only, id kept)'}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={c.visible}
                      aria-label={`Show ${c.label} on Home`}
                      onClick={() => patch(c.id, { visible: !c.visible })}
                      className={cn('inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-medium', c.visible ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-700')}
                    >
                      <span className={cn('size-2 rounded-full', c.visible ? 'bg-green-600' : 'bg-slate-500')} />
                      {c.visible ? 'Shown' : 'Hidden'}
                    </button>
                  </td>
                  {showUsage && (
                    <td className="px-4 py-2">
                      <CategoryUsageCell usage={usageFor(c.slug)} loading={usageLoading} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="border-t border-border px-5 py-3 text-xs text-slate-600">NRI Services and Senior Citizen store only an image and display order. Both open the normal property list.</p>
    </CareCard>
  )
}

/* -------------------------------------------------------------------------- */
/* Properties › Categories & filters                                          */
/* -------------------------------------------------------------------------- */

const BUDGET_MAX = [
  { value: 30000000, label: '₹3 Cr' },
  { value: 50000000, label: '₹5 Cr' },
  { value: 100000000, label: '₹10 Cr+' },
  { value: 250000000, label: '₹25 Cr+' },
]

export function CategoriesPage() {
  const [filters, setFilters] = useState<CareFilters | null>(null)
  const [dirty, setDirty] = useState(false)
  const [toastNode, toast] = useToast()
  useEffect(() => {
    void careApi.filters().then(setFilters)
  }, [])
  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      {toastNode}
      <OrganicPageHeader title="Categories & filters" tag="update" subtitle="The 14 property categories and the Buy filter settings. “Used by” shows which Organic page tabs and Built Glory Bytes panel each category feeds." />
      <div className="grid items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <CategoryTilesEditor showUsage />
        <CareCard
          icon={SlidersHorizontal}
          tone="purple"
          title="Buy filter settings"
          actions={
            <Button
              size="sm"
              disabled={!dirty}
              onClick={async () => {
                if (!filters) return
                setFilters(await careApi.saveFilters(filters))
                setDirty(false)
                toast('Filter settings saved')
              }}
            >
              Save
            </Button>
          }
        >
          {!filters ? (
            <div className="h-40 animate-pulse rounded-lg bg-muted" />
          ) : (
            <>
              <Field label="Budget slider maximum" htmlFor="budget-max" hint={`Slider runs ${inrShort(filters.budget.min)} → ${filters.budget.maxLabel}.`}>
                <select
                  id="budget-max"
                  className={selectClass}
                  value={filters.budget.max}
                  onChange={(e) => {
                    const opt = BUDGET_MAX.find((b) => b.value === Number(e.target.value))!
                    setFilters({ ...filters, budget: { ...filters.budget, max: opt.value, maxLabel: opt.label } })
                    setDirty(true)
                  }}
                >
                  {BUDGET_MAX.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Trust</p>
                {filters.trust.map((t) => (
                  <Switch
                    key={t.key}
                    id={`trust-${t.key}`}
                    checked={t.enabled}
                    onChange={(enabled) => {
                      setFilters({ ...filters, trust: filters.trust.map((x) => (x.key === t.key ? { ...x, enabled } : x)) })
                      setDirty(true)
                    }}
                    label={
                      <span className="inline-flex items-center gap-2">
                        {t.label} {t.isNew && <NewTag />}
                      </span>
                    }
                  />
                ))}
              </div>
            </>
          )}
        </CareCard>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Properties › Photo review (replace AI sample photos)                        */
/* -------------------------------------------------------------------------- */

export function PhotoReviewPage() {
  const care = useCareMap<PropertyCare>('properties')
  const [props, setProps] = useState<{ id: string; title: string; city: string }[] | null>(null)
  const [show, setShow] = useState<'ai' | 'all'>('ai')
  useEffect(() => {
    const token = readAdminSession()?.accessToken ?? ''
    listAdminProperties(token, { limit: 200 })
      .then((r) => setProps(r.data.map((p) => ({ id: p.id, title: p.title, city: p.city ?? '' }))))
      .catch(() => setProps([]))
  }, [])
  const rows = (props ?? []).map((p) => ({ ...p, ai: aiSampleCount(care[p.id]?.gallery), total: care[p.id]?.gallery ? [care[p.id]!.gallery!.cover, ...care[p.id]!.gallery!.exterior, ...care[p.id]!.gallery!.interior].filter(Boolean).length : 0 }))
  const shown = rows.filter((r) => show === 'all' || r.ai > 0).sort((a, b) => b.ai - a.ai)
  const withAi = rows.filter((r) => r.ai > 0).length

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      <PageHeader title="Photo review" subtitle="Replace AI sample photos with real ones. Open a property to replace, reorder or set the cover." />
      <div className="flex flex-wrap items-center gap-3">
        <Pill tone="amber" icon={Sparkles}>
          {withAi} of {rows.length} properties still have AI samples
        </Pill>
        <div role="tablist" aria-label="Show" className="inline-flex rounded-lg bg-muted p-1">
          {(['ai', 'all'] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={show === k} onClick={() => setShow(k)} className={cn('rounded-md px-3 py-1 text-xs font-medium', show === k ? 'bg-card shadow-sm' : 'text-slate-600')}>
              {k === 'ai' ? 'With AI samples' : 'All properties'}
            </button>
          ))}
        </div>
      </div>
      {!props ? (
        <div className="h-40 animate-pulse rounded-xl bg-card" />
      ) : shown.length === 0 ? (
        <EmptyNote>Every property has real photos.</EmptyNote>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {shown.map((r) => {
            const cover = care[r.id]?.gallery?.cover
            return (
              <Link key={r.id} to={`/admin/properties/${r.id}`} className="group overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring">
                <div className="relative aspect-[16/9] bg-muted">
                  {cover && <img src={cover.url} alt="" className="size-full object-cover" />}
                  {r.ai > 0 && (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-semibold text-amber-950">
                      <Sparkles className="size-3" aria-hidden="true" /> {r.ai} of {r.total} AI samples
                    </span>
                  )}
                </div>
                <div className="p-3">
                  <p className="line-clamp-1 font-medium group-hover:text-primary">{r.title}</p>
                  <p className="text-xs text-slate-600">
                    {r.id} · {r.city}
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Admin › SLA & escalation                                                   */
/* -------------------------------------------------------------------------- */

const SLA_FIELDS: { key: keyof CareSettings['sla']; label: string; unit: string }[] = [
  { key: 'seniorResponseMins', label: 'Senior request response', unit: 'minutes' },
  { key: 'enquiryResponseMins', label: 'Enquiry response (advisor call, NRI)', unit: 'minutes' },
  { key: 'sellCallbackMins', label: 'Senior seller callback', unit: 'minutes' },
  { key: 'offerDueHours', label: 'Offer after verification', unit: 'hours' },
  { key: 'docPickupHours', label: 'Senior document pickup', unit: 'hours' },
  { key: 'inspectionDays', label: 'Senior site inspection', unit: 'days' },
  { key: 'legalDays', label: 'Senior legal check', unit: 'days' },
]

export function SlaEscalationPage() {
  const { settings, save } = useCareSettings()
  const managers = useStaff(['manager', 'senior_advisor', 'nri_rm'])
  const alerts = useCareAlerts()
  const now = useNow(30_000)
  const [sla, setSla] = useState<CareSettings['sla'] | null>(null)
  const [esc, setEsc] = useState<CareSettings['escalation'] | null>(null)
  const [toastNode, toast] = useToast()
  const [show, setShow] = useState<'open' | 'breached' | 'escalated'>('open')
  useEffect(() => {
    if (settings && !sla) {
      setSla({ ...settings.sla })
      setEsc({ ...settings.escalation })
    }
  }, [settings, sla])
  const list = alerts.filter((a) => (show === 'breached' ? a.breached : show === 'escalated' ? a.escalation : true))
  const dirty = settings && sla && esc && (JSON.stringify(sla) !== JSON.stringify(settings.sla) || JSON.stringify(esc) !== JSON.stringify(settings.escalation))

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      {toastNode}
      <PageHeader
        title="SLA & escalation"
        subtitle="Response times for senior requests (30 min) and enquiries (1 hour), the 48-hour offer promise, and who is alerted when one runs late."
        actions={
          <Button
            disabled={!dirty}
            onClick={async () => {
              if (!sla || !esc) return
              await save({ sla, escalation: esc })
              toast('SLA settings saved')
            }}
          >
            Save settings
          </Button>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <CareCard icon={Timer} tone="blue" title="Response times">
          {!sla ? (
            <div className="h-48 animate-pulse rounded-lg bg-muted" />
          ) : (
            <div className="space-y-3">
              {SLA_FIELDS.map((f) => (
                <div key={f.key} className="grid grid-cols-[1fr_92px_64px] items-center gap-2">
                  <label htmlFor={`sla-${f.key}`} className="text-sm">
                    {f.label}
                  </label>
                  <input id={`sla-${f.key}`} type="number" min={1} className={cn(inputClass, 'text-right')} value={sla[f.key]} onChange={(e) => setSla({ ...sla, [f.key]: Number(e.target.value) || 1 })} />
                  <span className="text-xs text-slate-600">{f.unit}</span>
                </div>
              ))}
            </div>
          )}
        </CareCard>
        <CareCard icon={BellRing} tone="red" title="Escalation">
          {!esc ? (
            <div className="h-40 animate-pulse rounded-lg bg-muted" />
          ) : (
            <>
              <Field label="Escalate to manager" htmlFor="esc-to">
                <select id="esc-to" className={selectClass} value={esc.managerId} onChange={(e) => setEsc({ ...esc, managerId: e.target.value })}>
                  {managers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} · {m.role === 'manager' ? 'Manager' : m.role === 'nri_rm' ? 'Relationship Manager' : 'Senior advisor'}
                    </option>
                  ))}
                </select>
              </Field>
              <fieldset className="space-y-2">
                <legend className="mb-1 text-xs font-medium text-slate-600">Alert by</legend>
                <div className="flex flex-wrap gap-4">
                  {['whatsapp', 'email', 'push'].map((c) => (
                    <label key={c} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" className="size-4 accent-blue-600" checked={esc.channels.includes(c)} onChange={(e) => setEsc({ ...esc, channels: e.target.checked ? [...esc.channels, c] : esc.channels.filter((x) => x !== c) })} />
                      {c === 'push' ? 'Admin push' : c === 'whatsapp' ? 'WhatsApp' : 'Email'}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Switch id="esc-auto" checked={esc.autoEscalate} onChange={(autoEscalate) => setEsc({ ...esc, autoEscalate })} label="Escalate automatically" description="As soon as a request goes overdue, plus the grace period below." />
              <div className="grid grid-cols-[1fr_92px_64px] items-center gap-2">
                <label htmlFor="esc-grace" className="text-sm">
                  Grace period
                </label>
                <input id="esc-grace" type="number" min={0} className={cn(inputClass, 'text-right')} value={esc.graceMins} onChange={(e) => setEsc({ ...esc, graceMins: Number(e.target.value) || 0 })} />
                <span className="text-xs text-slate-600">minutes</span>
              </div>
            </>
          )}
        </CareCard>
      </div>

      <CareCard
        icon={BellRing}
        tone="amber"
        title="Live alerts"
        subtitle={`${alerts.filter((a) => a.breached).length} overdue · ${alerts.filter((a) => a.atRisk).length} due soon · ${alerts.length} open`}
        actions={
          <div role="tablist" aria-label="Alert filter" className="inline-flex rounded-lg bg-muted p-1">
            {(['open', 'breached', 'escalated'] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={show === k} onClick={() => setShow(k)} className={cn('rounded-md px-3 py-1 text-xs font-medium capitalize', show === k ? 'bg-card shadow-sm' : 'text-slate-600')}>
                {k === 'breached' ? 'Overdue' : k}
              </button>
            ))}
          </div>
        }
        bodyClassName="p-0"
      >
        {list.length === 0 ? (
          <div className="p-5">
            <EmptyNote>Nothing here — every response is on time.</EmptyNote>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-muted text-left text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="w-[38%] px-5 py-2.5 font-medium">Item</th>
                  <th className="px-5 py-2.5 font-medium">Type</th>
                  <th className="px-5 py-2.5 font-medium">Due</th>
                  <th className="px-5 py-2.5 font-medium">Escalation</th>
                  <th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {list.map((a) => {
                  const left = new Date(a.dueAt).getTime() - now
                  return (
                    <tr key={a.id} className={cn('border-t border-border', a.breached && 'bg-red-50/60')}>
                      <td className="px-5 py-3">
                        <Link to={a.route} className="font-medium hover:text-primary hover:underline">
                          {a.title}
                        </Link>
                        <p className="text-xs text-slate-600">
                          {a.subtitle}
                          {a.owner ? ` · ${a.owner}` : ''}
                        </p>
                      </td>
                      <td className="px-5 py-3">
                        <Pill tone="slate">{a.label}</Pill>
                        <p className="mt-1 text-xs text-slate-600">{duration(a.windowMs)} target</p>
                      </td>
                      <td className="px-5 py-3">
                        <Pill tone={a.breached ? 'red' : a.atRisk ? 'amber' : 'green'}>{a.breached ? `Overdue ${duration(left)}` : `${duration(left)} left`}</Pill>
                        <p className="mt-1 text-xs text-slate-600">{fmtDateTime(a.dueAt)}</p>
                      </td>
                      <td className="px-5 py-3">
                        {a.escalation ? (
                          <div className="text-sm">
                            <p className="flex items-center gap-1 whitespace-nowrap font-medium">
                              <ArrowUpRight className="size-4 text-red-600" aria-hidden="true" /> {a.escalation.toName}
                            </p>
                            <p className="text-xs text-slate-600">
                              {a.escalation.auto ? 'Auto' : 'Manual'} · {fmtDateTime(a.escalation.at)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-600">Not escalated</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {!a.escalation && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="whitespace-nowrap"
                            onClick={async () => {
                              await careApi.escalate(a.id)
                              await refreshAlerts()
                              toast('Escalated to manager')
                            }}
                          >
                            Escalate now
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
      <p className="text-xs text-slate-600">Alerts clear themselves once the request is answered or the step is done.</p>
    </div>
  )
}
