import { useEffect, useReducer, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  AirVent,
  Armchair,
  ArrowDown,
  ArrowUp,
  Baby,
  BedDouble,
  Brain,
  Building2,
  Check,
  ChevronDown,
  Droplets,
  Eye,
  EyeOff,
  Fan,
  FileCheck,
  FlaskConical,
  Flower2,
  Gauge,
  GlassWater,
  GripVertical,
  Hammer,
  Handshake,
  Heart,
  HeartPulse,
  House,
  ImageUp,
  Key,
  Lamp,
  Leaf,
  Map as MapIcon,
  Moon,
  Mountain,
  Printer,
  Recycle,
  ShieldCheck,
  Smile,
  Sparkles,
  Sprout,
  Sun,
  Thermometer,
  Trash2,
  TreePine,
  TrendingUp,
  Users,
  Waves,
  Wind,
} from 'lucide-react'
import {
  AQI_BANDS,
  ORGANIC_LEAD_SOURCE_LABEL,
  ORGANIC_LEAD_SOURCES,
  ORGANIC_TYPE_OPTIONS,
  aqiBand,
  organicApi,
  organicTypeLabel,
  type OrganicLeadKind,
  type OrganicLeadSource,
  type OrganicLeadTag,
  type OrganicLeadTags,
} from '@/api/adminOrganic'
import type { PropertyType } from '@/domain/properties'
import { CareCard, KV, Pill, filesToDataUrls, fmtDateTime, selectClass } from '@/components/care/CareUi'
import { cn } from '@/lib/utils'

/* ---------- NEW / UPDATE markers ---------- */

export type ChangeKind = 'new' | 'update'

export function ChangeTag({ kind, className }: { kind: ChangeKind; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wide',
        kind === 'new' ? 'bg-blue-600 text-white' : 'border border-amber-300 bg-amber-50 text-amber-900',
        className,
      )}
    >
      {kind === 'new' ? 'New' : 'Update'}
    </span>
  )
}

export function OrganicPageHeader({
  title,
  subtitle,
  tag,
  actions,
}: {
  title: string
  subtitle: ReactNode
  tag?: ChangeKind
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
          {tag && <ChangeTag kind={tag} />}
        </div>
        <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/* ---------- icons ---------- */

export const ORGANIC_ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  leaf: { icon: Leaf, label: 'Leaf' },
  wind: { icon: Wind, label: 'Wind' },
  droplets: { icon: Droplets, label: 'Water drops' },
  sun: { icon: Sun, label: 'Sun' },
  moon: { icon: Moon, label: 'Moon' },
  sprout: { icon: Sprout, label: 'Sprout' },
  recycle: { icon: Recycle, label: 'Recycle' },
  'shield-check': { icon: ShieldCheck, label: 'Shield' },
  'heart-pulse': { icon: HeartPulse, label: 'Heart pulse' },
  heart: { icon: Heart, label: 'Heart' },
  baby: { icon: Baby, label: 'Baby' },
  sparkles: { icon: Sparkles, label: 'Sparkles' },
  flower: { icon: Flower2, label: 'Flower' },
  'tree-pine': { icon: TreePine, label: 'Tree' },
  home: { icon: House, label: 'Home' },
  gauge: { icon: Gauge, label: 'Gauge' },
  thermometer: { icon: Thermometer, label: 'Thermometer' },
  activity: { icon: Activity, label: 'Activity' },
  bed: { icon: BedDouble, label: 'Bed' },
  lamp: { icon: Lamp, label: 'Lamp' },
  armchair: { icon: Armchair, label: 'Armchair' },
  waves: { icon: Waves, label: 'Waves' },
  mountain: { icon: Mountain, label: 'Mountain' },
  flask: { icon: FlaskConical, label: 'Flask' },
  hammer: { icon: Hammer, label: 'Hammer' },
  users: { icon: Users, label: 'People' },
  brain: { icon: Brain, label: 'Mind' },
  map: { icon: MapIcon, label: 'Map' },
  'trending-up': { icon: TrendingUp, label: 'Trending up' },
  building: { icon: Building2, label: 'Building' },
  printer: { icon: Printer, label: 'Printer' },
  'file-check': { icon: FileCheck, label: 'Document check' },
  handshake: { icon: Handshake, label: 'Handshake' },
  key: { icon: Key, label: 'Key' },
  'glass-water': { icon: GlassWater, label: 'Glass of water' },
  fan: { icon: Fan, label: 'Fan' },
  'air-vent': { icon: AirVent, label: 'Air vent' },
  smile: { icon: Smile, label: 'Smile' },
}

export function DynIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ORGANIC_ICONS[name]?.icon ?? Leaf
  return <Icon className={className} aria-hidden="true" />
}

export function IconSelect({ value, onChange, id, label }: { value: string; onChange: (v: string) => void; id: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-green-50 text-green-800">
        <DynIcon name={value} className="size-[18px]" />
      </span>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select id={id} className={cn(selectClass, 'w-36')} value={value} onChange={(e) => onChange(e.target.value)}>
        {Object.entries(ORGANIC_ICONS).map(([k, v]) => (
          <option key={k} value={k}>
            {v.label}
          </option>
        ))}
      </select>
    </div>
  )
}

/* ---------- image field ---------- */

export function ImageField({
  url,
  label,
  onPick,
  aspect = 'aspect-[16/9]',
  compact,
}: {
  url: string
  label: string
  onPick: (url: string) => void
  aspect?: string
  compact?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className={cn(!compact && 'space-y-1.5')}>
      {!compact && <p className="text-xs font-medium text-slate-600">{label}</p>}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label={`Choose ${label}`}
        onChange={async (e) => {
          if (!e.target.files?.length) return
          const [u] = await filesToDataUrls(e.target.files, compact ? 640 : 1600)
          onPick(u!)
          e.target.value = ''
        }}
      />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        aria-label={`Upload ${label}`}
        className={cn('group relative block overflow-hidden rounded-lg border border-border bg-muted', compact ? 'h-12 w-20' : cn('w-full', aspect))}
      >
        {url && <img src={url} alt="" className="size-full object-cover" />}
        <span className="absolute inset-0 flex items-center justify-center gap-1 bg-black/45 text-sm font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <ImageUp className="size-4" aria-hidden="true" /> {!compact && 'Upload photo'}
        </span>
      </button>
    </div>
  )
}

/* ---------- property type multi-select ---------- */

export function TypeMultiSelect({
  value,
  onChange,
  label,
  disabled,
  options = ORGANIC_TYPE_OPTIONS,
  note,
}: {
  value: PropertyType[]
  onChange: (next: PropertyType[]) => void
  label: string
  disabled?: boolean
  options?: { key: PropertyType; label: string }[]
  note?: (key: PropertyType) => string | null
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  const summary =
    value.length === 0
      ? 'Choose types'
      : value.length === options.length
        ? 'All types'
        : value.length <= 2
          ? value.map(organicTypeLabel).join(', ')
          : `${value.slice(0, 2).map(organicTypeLabel).join(', ')} +${value.length - 2}`
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${summary}`}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex h-9 w-full min-w-[180px] items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 text-left text-sm disabled:cursor-not-allowed disabled:bg-muted disabled:text-slate-600',
          value.length === 0 && 'text-red-700',
        )}
      >
        <span className="truncate">{summary}</span>
        {!disabled && <ChevronDown className="size-4 shrink-0 text-slate-500" aria-hidden="true" />}
      </button>
      {open && (
        <div role="listbox" aria-multiselectable="true" aria-label={label} className="absolute left-0 top-full z-40 mt-1 w-64 rounded-lg border border-border bg-card p-1 shadow-lg">
          {options.map((o) => {
            const checked = value.includes(o.key)
            const n = note?.(o.key)
            return (
              <label key={o.key} className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-blue-600"
                  checked={checked}
                  onChange={() => onChange(checked ? value.filter((v) => v !== o.key) : [...value, o.key])}
                />
                <span className="min-w-0">
                  {o.label}
                  {n && <span className="block text-xs text-slate-600">{n}</span>}
                </span>
              </label>
            )
          })}
          <div className="mt-1 flex justify-between border-t border-border px-2 pt-1.5 text-xs">
            <button type="button" className="font-medium text-primary hover:underline" onClick={() => onChange(options.map((o) => o.key))}>
              Select all
            </button>
            <button type="button" className="font-medium text-slate-600 hover:underline" onClick={() => onChange([])}>
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- sortable list (drag + keyboard-friendly buttons) ---------- */

export function moveItem<T>(list: T[], from: number, to: number) {
  if (to < 0 || to >= list.length || from === to) return list
  const next = [...list]
  const [x] = next.splice(from, 1)
  next.splice(to, 0, x!)
  return next
}

export function useDragSort<T>(items: T[], onChange: (next: T[]) => void) {
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [overIdx, setOverIdx] = useState<number | null>(null)
  const rowProps = (i: number) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      setDragIdx(i)
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', String(i))
    },
    onDragOver: (e: DragEvent) => {
      e.preventDefault()
      if (overIdx !== i) setOverIdx(i)
    },
    onDragEnd: () => {
      setDragIdx(null)
      setOverIdx(null)
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault()
      if (dragIdx != null) onChange(moveItem(items, dragIdx, i))
      setDragIdx(null)
      setOverIdx(null)
    },
  })
  return { rowProps, dragIdx, overIdx }
}

export function OrderControls({
  index,
  count,
  label,
  onMove,
}: {
  index: number
  count: number
  label: string
  onMove: (to: number) => void
}) {
  return (
    <div className="flex items-center gap-0.5">
      <span className="cursor-grab text-slate-400 active:cursor-grabbing" title="Drag to reorder" aria-hidden="true">
        <GripVertical className="size-4" />
      </span>
      <span className="w-5 text-center text-sm font-semibold">{index + 1}</span>
      <button type="button" aria-label={`Move ${label} up`} disabled={index === 0} onClick={() => onMove(index - 1)} className="rounded p-1 text-slate-600 hover:bg-muted disabled:opacity-30">
        <ArrowUp className="size-4" />
      </button>
      <button type="button" aria-label={`Move ${label} down`} disabled={index === count - 1} onClick={() => onMove(index + 1)} className="rounded p-1 text-slate-600 hover:bg-muted disabled:opacity-30">
        <ArrowDown className="size-4" />
      </button>
    </div>
  )
}

export function VisibleToggle({ visible, label, onChange }: { visible: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={visible}
      aria-label={`Show ${label}`}
      onClick={() => onChange(!visible)}
      className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium', visible ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-700')}
    >
      {visible ? <Eye className="size-3.5" aria-hidden="true" /> : <EyeOff className="size-3.5" aria-hidden="true" />}
      {visible ? 'Shown' : 'Hidden'}
    </button>
  )
}

export function RemoveButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={`Remove ${label}`} disabled={disabled} onClick={onClick} className="rounded-md p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-30">
      <Trash2 className="size-4" />
    </button>
  )
}

/* ---------- AQI scale ---------- */

export function AqiScale({ value }: { value: number | null | undefined }) {
  const pct = value == null ? null : Math.min(100, (value / 500) * 100)
  return (
    <div className="space-y-1.5">
      <div className="relative">
        <div className="flex h-3 overflow-hidden rounded-full" aria-hidden="true">
          {AQI_BANDS.map((b, i) => (
            <span key={b.label} className="h-full" style={{ background: b.color, width: `${((b.max - (i ? AQI_BANDS[i - 1]!.max : 0)) / 500) * 100}%` }} />
          ))}
        </div>
        {pct != null && (
          <span className="absolute -top-1 size-5 -translate-x-1/2 rounded-full border-[3px] border-white shadow ring-1 ring-slate-400" style={{ left: `${pct}%`, background: aqiBand(value)?.color }} aria-hidden="true" />
        )}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-700">
        {AQI_BANDS.map((b, i) => (
          <li key={b.label} className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full" style={{ background: b.color }} aria-hidden="true" />
            {b.label} {i ? AQI_BANDS[i - 1]!.max + 1 : 0}–{b.max}
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------- organic lead tags (shared cache) ---------- */

let tagsCache: OrganicLeadTags | null = null
let tagsPromise: Promise<void> | null = null
const tagListeners = new Set<() => void>()

export function useOrganicLeadTags(): OrganicLeadTags | null {
  const [, force] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    tagListeners.add(force)
    if (!tagsCache && !tagsPromise) {
      tagsPromise = organicApi
        .leadTags()
        .then((t) => {
          tagsCache = t ?? { callbacks: {}, buyEnquiries: {} }
        })
        .catch(() => {
          tagsCache = { callbacks: {}, buyEnquiries: {} }
        })
        .finally(() => {
          tagsPromise = null
          tagListeners.forEach((fn) => fn())
        })
    }
    return () => {
      tagListeners.delete(force)
    }
  }, [])
  return tagsCache
}

export type OrganicSourceFilter = 'organic' | OrganicLeadSource

export const ORGANIC_FILTER_PREFIX = 'organic'

export function isOrganicFilter(v: string): v is OrganicSourceFilter {
  return v === 'organic' || ORGANIC_LEAD_SOURCES.some((s) => s.key === v)
}

export function matchesOrganicFilter(tag: OrganicLeadTag | undefined, filter: OrganicSourceFilter) {
  if (!tag) return false
  return filter === 'organic' || tag.source === filter
}

export function OrganicSourceOptions({ tags, kind }: { tags: OrganicLeadTags | null; kind: OrganicLeadKind }) {
  const list = Object.values(tags?.[kind] ?? {})
  return (
    <optgroup label="Organic">
      <option value="organic">All organic leads ({list.length})</option>
      {ORGANIC_LEAD_SOURCES.map((s) => (
        <option key={s.key} value={s.key}>
          {s.label} ({list.filter((t) => t.source === s.key).length})
        </option>
      ))}
    </optgroup>
  )
}

export function OrganicLeadChip({ kind, id }: { kind: OrganicLeadKind; id: string }) {
  const tags = useOrganicLeadTags()
  const tag = tags?.[kind]?.[id]
  if (!tag) return null
  const short = ORGANIC_LEAD_SOURCES.find((s) => s.key === tag.source)?.short ?? 'Organic'
  return (
    <span className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-medium text-green-900" title={ORGANIC_LEAD_SOURCE_LABEL[tag.source]}>
      <Leaf className="size-3 shrink-0" aria-hidden="true" />
      <span className="truncate">
        {short}
        {tag.tab ? ` · ${tag.tab} tab` : ''}
      </span>
    </span>
  )
}

export function OrganicLeadPanel({ kind, id }: { kind: OrganicLeadKind; id: string }) {
  const tags = useOrganicLeadTags()
  const tag = tags?.[kind]?.[id]
  if (!tag) return null
  return (
    <CareCard
      icon={Leaf}
      tone="green"
      title={
        <span className="inline-flex flex-wrap items-center gap-2">
          Organic lead <ChangeTag kind="update" />
        </span>
      }
      subtitle="Came from the Organic page"
    >
      <dl className="grid gap-3 sm:grid-cols-2">
        <KV label="Source">{ORGANIC_LEAD_SOURCE_LABEL[tag.source]}</KV>
        <KV label="Organic tab">
          {tag.tab ? (
            <Link to="/admin/content/organic?tab=tabs" className="font-medium text-primary hover:underline">
              {tag.tab}
            </Link>
          ) : (
            <span className="text-slate-600">Not from a tab (build request form)</span>
          )}
        </KV>
        <KV label="Received">{fmtDateTime(tag.at)}</KV>
        <KV label="Converted">{tag.converted ? <Pill tone="green" icon={Check}>Yes</Pill> : <Pill tone="slate">Not yet</Pill>}</KV>
      </dl>
      {tag.build && (
        <div className="rounded-lg bg-green-50 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-green-900">Build request details</p>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <KV label="Plot size">{tag.build.plotSize}</KV>
            <KV label="Budget">{tag.build.budget}</KV>
            <KV label="City">{tag.build.city}</KV>
            <KV label="Timeline">{tag.build.timeline}</KV>
          </dl>
        </div>
      )}
    </CareCard>
  )
}

/** Notice shown to the organic construction advisor role on lead lists. */
export function OrganicOnlyNotice() {
  return (
    <p className="flex items-center gap-2 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-900">
      <Leaf className="size-4 shrink-0" aria-hidden="true" />
      Organic construction advisor access: only organic leads are shown.
    </p>
  )
}
