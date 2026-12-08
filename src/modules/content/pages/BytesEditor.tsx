import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BarChart3, Building2, Home, Info, Landmark, Leaf, ListChecks, Lock, Plus, Printer, Tags } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  ALL_TYPE_OPTIONS,
  MAX_BYTES_STATS,
  RETURNS_NOTE,
  needsReturnsNote,
  organicApi,
  organicTypeLabel,
  type BytesPanel,
  type BytesPanelKey,
  type BytesPoint,
  type BytesStat,
} from '@/api/adminOrganic'
import type { PropertyType } from '@/domain/properties'
import { Button } from '@/components/base/button'
import { CareCard, EmptyNote, Field, Pill, fmtDateTime, inputClass, textareaClass, uid, useToast } from '@/components/care/CareUi'
import { DynIcon, IconSelect, OrderControls, OrganicPageHeader, RemoveButton, TypeMultiSelect, moveItem, useDragSort } from '@/components/organic/OrganicBits'
import { cn } from '@/lib/utils'

const PANEL_ICON: Record<BytesPanelKey, LucideIcon> = {
  plots_land: Landmark,
  commercial: Building2,
  '3d_home': Printer,
  residential: Home,
  organic_home: Leaf,
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

export function BytesEditorPage() {
  const [saved, setSaved] = useState<BytesPanel[] | null>(null)
  const [panels, setPanels] = useState<BytesPanel[] | null>(null)
  const [params, setParams] = useSearchParams()
  const [toastNode, toast] = useToast()
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    organicApi
      .bytes()
      .then((p) => {
        setSaved(p)
        setPanels(clone(p))
      })
      .catch(() => toast('Could not load Built Glory Bytes'))
  }, [toast])

  if (!panels || !saved) return <div className="mx-auto h-64 max-w-[1600px] animate-pulse rounded-xl bg-card" />

  const activeKey = (panels.some((p) => p.key === params.get('panel')) ? params.get('panel') : panels[0]!.key) as BytesPanelKey
  const panel = panels.find((p) => p.key === activeKey)!
  const dirtyKeys = panels.filter((p) => JSON.stringify(p) !== JSON.stringify(saved.find((s) => s.key === p.key))).map((p) => p.key)
  const owner = (t: PropertyType) => panels.find((p) => p.types.includes(t))
  const update = (p: Partial<BytesPanel>) => setPanels(panels.map((x) => (x.key === activeKey ? { ...x, ...p } : x)))

  const setTypes = (types: PropertyType[]) => {
    const added = types.filter((t) => !panel.types.includes(t))
    const moved = added.map((t) => owner(t)).filter((o): o is BytesPanel => Boolean(o) && o!.key !== activeKey)
    setPanels(
      panels.map((x) =>
        x.key === activeKey ? { ...x, types } : { ...x, types: x.types.filter((t) => !added.includes(t)) },
      ),
    )
    if (moved.length) toast(`Moved ${added.filter((t) => owner(t)?.key !== activeKey).map(organicTypeLabel).join(', ')} from ${[...new Set(moved.map((m) => m.name))].join(', ')}`)
  }

  const errors = panels.flatMap((p) => [
    ...(!p.title.trim() ? [`${p.name}: add a title.`] : []),
    ...(p.stats.some((s) => !s.value.trim() || !s.label.trim()) ? [`${p.name}: every stat needs a value and a label.`] : []),
    ...(p.points.some((x) => !x.title.trim()) ? [`${p.name}: every point needs a title.`] : []),
  ])

  const save = async () => {
    if (errors.length) {
      toast(errors[0]!)
      return
    }
    setBusy(true)
    try {
      const next = await organicApi.saveBytes(panels)
      setSaved(next)
      setPanels(clone(next))
      toast('Built Glory Bytes saved')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      {toastNode}
      <OrganicPageHeader
        title="Built Glory Bytes"
        tag="new"
        subtitle="Category story panels shown on Buy results and property pages."
        actions={
          <>
            <Button variant="outline" disabled={!dirtyKeys.length || busy} onClick={() => setPanels(clone(saved))}>
              Discard
            </Button>
            <Button disabled={!dirtyKeys.length || busy} onClick={() => void save()}>
              Save {dirtyKeys.length > 1 ? `${dirtyKeys.length} panels` : 'changes'}
            </Button>
          </>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[280px_minmax(0,1fr)_400px]">
        <nav aria-label="Panels" className="space-y-2">
          {panels.map((p) => {
            const Icon = PANEL_ICON[p.key]
            const active = p.key === activeKey
            return (
              <button
                key={p.key}
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => setParams({ panel: p.key }, { replace: true })}
                className={cn('flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors', active ? 'border-primary bg-blue-50' : 'border-border bg-card hover:bg-muted')}
              >
                <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', p.key === 'organic_home' ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-700')}>
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-medium">
                    {p.name}
                    {dirtyKeys.includes(p.key) && <span className="size-2 rounded-full bg-amber-500" aria-label="unsaved changes" />}
                  </span>
                  <span className="block truncate text-xs text-slate-600">{p.types.length ? p.types.map(organicTypeLabel).join(', ') : 'No property types'}</span>
                  <span className="block text-[11px] text-slate-500">
                    Updated {fmtDateTime(p.updatedAt)} · {p.updatedBy}
                  </span>
                </span>
              </button>
            )
          })}
        </nav>

        <div className="space-y-6">
          <CareCard icon={PANEL_ICON[panel.key]} tone={panel.key === 'organic_home' ? 'green' : 'blue'} title={`${panel.name} panel`} subtitle="Text shown at the top of the panel">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Badge name" htmlFor="by-badge">
                <input id="by-badge" maxLength={30} className={inputClass} value={panel.badge} onChange={(e) => update({ badge: e.target.value })} />
              </Field>
              <Field label="“Why” heading" htmlFor="by-why">
                <input id="by-why" maxLength={40} className={inputClass} value={panel.whyHeading} onChange={(e) => update({ whyHeading: e.target.value })} />
              </Field>
            </div>
            <Field label="Title" htmlFor="by-title" hint={`${panel.title.length}/70`}>
              <input id="by-title" maxLength={70} className={inputClass} value={panel.title} onChange={(e) => update({ title: e.target.value })} />
            </Field>
            <Field label="Intro line" htmlFor="by-intro" hint={`${panel.intro.length}/120`}>
              <input id="by-intro" maxLength={120} className={inputClass} value={panel.intro} onChange={(e) => update({ intro: e.target.value })} />
            </Field>
          </CareCard>

          <StatsCard stats={panel.stats} onChange={(stats) => update({ stats })} />
          <PointsCard
            points={panel.points}
            onChange={(points) => update({ points })}
            note={panel.key === 'organic_home' ? 'Shown in this order: Organic construction, Air & water monitoring, Better air quality, Energizing light, Children’s health, Next generation.' : undefined}
          />

          <CareCard icon={Info} tone="amber" title="Disclaimer note">
            {needsReturnsNote(panel) && (
              <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div>
                  <p>{RETURNS_NOTE}</p>
                  <p className="mt-1 text-xs font-medium">Always shown on Plot and Commercial panels — it can’t be removed or edited.</p>
                </div>
              </div>
            )}
            <Field label={needsReturnsNote(panel) ? 'Additional note (optional)' : 'Disclaimer note (optional)'} htmlFor="by-disc" hint={`${panel.disclaimer.length}/200`}>
              <textarea id="by-disc" rows={2} maxLength={200} className={textareaClass} value={panel.disclaimer} onChange={(e) => update({ disclaimer: e.target.value })} />
            </Field>
          </CareCard>

          <CareCard icon={Tags} tone="slate" title="Property types that use this panel" subtitle="Each type shows one panel. Picking a type used by another panel moves it here.">
            <TypeMultiSelect
              label={`${panel.name} property types`}
              value={panel.types}
              options={ALL_TYPE_OPTIONS}
              onChange={setTypes}
              note={(t) => {
                const o = owner(t)
                return o && o.key !== activeKey ? `Used by ${o.name}` : null
              }}
            />
            {panel.types.length === 0 && <p className="text-sm text-red-700">No property type uses this panel, so it won’t be shown anywhere.</p>}
          </CareCard>
        </div>

        <div className="space-y-2 xl:sticky xl:top-[calc(var(--header-height)+16px)]" aria-label="Panel preview">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Preview · Buy results & property page</p>
          <BytesPanelPreview panel={panel} />
        </div>
      </div>
    </div>
  )
}

function StatsCard({ stats, onChange }: { stats: BytesStat[]; onChange: (s: BytesStat[]) => void }) {
  const patch = (id: string, p: Partial<BytesStat>) => onChange(stats.map((s) => (s.id === id ? { ...s, ...p } : s)))
  return (
    <CareCard
      icon={BarChart3}
      tone="blue"
      title={`Stats · ${stats.length} of ${MAX_BYTES_STATS}`}
      subtitle="A value and a short label, e.g. “0%” · “brokerage”"
      actions={
        <Button size="sm" variant="outline" disabled={stats.length >= MAX_BYTES_STATS} onClick={() => onChange([...stats, { id: uid('S'), value: '', label: '' }])}>
          <Plus className="size-4" /> Add stat
        </Button>
      }
    >
      {stats.length === 0 ? (
        <EmptyNote>No stats. Panels look best with 2–4.</EmptyNote>
      ) : (
        <ul className="space-y-2">
          {stats.map((s, i) => (
            <li key={s.id} className="grid grid-cols-[120px_minmax(0,1fr)_auto] items-center gap-2">
              <label htmlFor={`st-v-${s.id}`} className="sr-only">
                Stat {i + 1} value
              </label>
              <input id={`st-v-${s.id}`} maxLength={14} placeholder="Value" className={cn(inputClass, 'font-semibold')} value={s.value} onChange={(e) => patch(s.id, { value: e.target.value })} />
              <label htmlFor={`st-l-${s.id}`} className="sr-only">
                Stat {i + 1} label
              </label>
              <input id={`st-l-${s.id}`} maxLength={40} placeholder="Label" className={inputClass} value={s.label} onChange={(e) => patch(s.id, { label: e.target.value })} />
              <RemoveButton label={`stat ${i + 1}`} onClick={() => onChange(stats.filter((x) => x.id !== s.id))} />
            </li>
          ))}
        </ul>
      )}
    </CareCard>
  )
}

function PointsCard({ points, onChange, note }: { points: BytesPoint[]; onChange: (p: BytesPoint[]) => void; note?: string }) {
  const { rowProps, overIdx, dragIdx } = useDragSort(points, onChange)
  const patch = (id: string, p: Partial<BytesPoint>) => onChange(points.map((x) => (x.id === id ? { ...x, ...p } : x)))
  return (
    <CareCard
      icon={ListChecks}
      tone="blue"
      title={`Points · ${points.length}`}
      subtitle={note ?? 'Icon, title and a one-line description'}
      actions={
        <Button size="sm" variant="outline" onClick={() => onChange([...points, { id: uid('P'), icon: 'leaf', title: '', description: '' }])}>
          <Plus className="size-4" /> Add point
        </Button>
      }
      bodyClassName="p-0"
    >
      {points.length === 0 ? (
        <div className="p-5">
          <EmptyNote>No points yet.</EmptyNote>
        </div>
      ) : (
        <ul>
          {points.map((x, i) => (
            <li
              key={x.id}
              {...rowProps(i)}
              className={cn('grid items-start gap-3 border-t border-border px-5 py-3 first:border-t-0 lg:grid-cols-[140px_200px_minmax(0,1fr)_auto]', overIdx === i && dragIdx !== i && 'outline outline-2 -outline-offset-2 outline-primary', dragIdx === i && 'opacity-50')}
            >
              <div className="pt-1.5">
                <OrderControls index={i} count={points.length} label={x.title || 'point'} onMove={(to) => onChange(moveItem(points, i, to))} />
              </div>
              <IconSelect id={`pt-i-${x.id}`} label={`${x.title || 'point'} icon`} value={x.icon} onChange={(icon) => patch(x.id, { icon })} />
              <div className="space-y-2">
                <label htmlFor={`pt-t-${x.id}`} className="sr-only">
                  Point title
                </label>
                <input id={`pt-t-${x.id}`} maxLength={40} placeholder="Title" className={inputClass} value={x.title} onChange={(e) => patch(x.id, { title: e.target.value })} />
                <label htmlFor={`pt-d-${x.id}`} className="sr-only">
                  Point description
                </label>
                <input id={`pt-d-${x.id}`} maxLength={120} placeholder="Description" className={inputClass} value={x.description} onChange={(e) => patch(x.id, { description: e.target.value })} />
              </div>
              <div className="pt-0.5">
                <RemoveButton label={x.title || 'point'} onClick={() => onChange(points.filter((y) => y.id !== x.id))} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </CareCard>
  )
}

export function BytesPanelPreview({ panel }: { panel: BytesPanel }) {
  const organic = panel.key === 'organic_home'
  return (
    <div className={cn('overflow-hidden rounded-2xl border bg-white text-slate-900 shadow-sm', organic ? 'border-green-200' : 'border-slate-200')}>
      <div className={cn('p-5', organic ? 'bg-gradient-to-br from-green-50 to-emerald-50' : 'bg-gradient-to-br from-blue-50 to-slate-50')}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-semibold', organic ? 'bg-green-700 text-white' : 'bg-blue-700 text-white')}>{panel.badge || 'Badge'}</span>
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">{panel.whyHeading}</span>
        </div>
        <p className="mt-2 text-lg font-bold leading-snug">{panel.title || 'Title'}</p>
        <p className="mt-1 text-sm text-slate-700">{panel.intro}</p>
        {panel.stats.length > 0 && (
          <dl className={cn('mt-4 grid gap-2', panel.stats.length >= 3 ? 'grid-cols-2' : 'grid-cols-2')}>
            {panel.stats.map((s) => (
              <div key={s.id} className="rounded-lg bg-white/80 px-3 py-2">
                <dt className="sr-only">{s.label}</dt>
                <dd>
                  <span className="block text-base font-bold">{s.value}</span>
                  <span className="block text-xs text-slate-600">{s.label}</span>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <ul className="space-y-3 p-5">
        {panel.points.map((p) => (
          <li key={p.id} className="flex gap-3">
            <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', organic ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800')}>
              <DynIcon name={p.icon} className="size-4" />
            </span>
            <div>
              <p className="text-sm font-semibold">{p.title}</p>
              <p className="text-xs text-slate-600">{p.description}</p>
            </div>
          </li>
        ))}
      </ul>
      {(needsReturnsNote(panel) || panel.disclaimer) && (
        <div className="space-y-1 border-t border-slate-100 bg-slate-50 px-5 py-3 text-[11px] leading-snug text-slate-600">
          {needsReturnsNote(panel) && <p>{RETURNS_NOTE}</p>}
          {panel.disclaimer && <p>{panel.disclaimer}</p>}
        </div>
      )}
      <div className="flex flex-wrap gap-1 border-t border-slate-100 px-5 py-2">
        {panel.types.map((t) => (
          <Pill key={t} tone="slate">
            {organicTypeLabel(t)}
          </Pill>
        ))}
      </div>
    </div>
  )
}
