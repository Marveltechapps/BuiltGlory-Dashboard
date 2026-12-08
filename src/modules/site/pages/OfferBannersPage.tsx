import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  CalendarRange,
  Copy,
  Eye,
  ImageUp,
  Megaphone,
  Monitor,
  MousePointerClick,
  Palette,
  Plus,
  Search,
  Smartphone,
  Target,
  Trash2,
  Users,
} from 'lucide-react'
import {
  BANNER_AUDIENCE_LABEL,
  BANNER_PLACEMENTS,
  BANNER_SCREENS,
  bannerStatus,
  careApi,
  type BannerAudience,
  type BannerLinkType,
  type BannerPlacement,
  type BannerPreset,
  type BannerStatus,
  type HomeCategory,
  type OfferBanner,
} from '@/api/adminCare'
import { Button } from '@/components/base/button'
import { CareCard, EmptyNote, Field, Modal, Pill, Segmented, Switch, Tabs, filesToDataUrls, fmtDate, inputClass, selectClass, textareaClass, todayIso, useToast } from '@/components/care/CareUi'
import { PageHeader } from '@/modules/care/pages/CareSettingsPages'
import { cn } from '@/lib/utils'

/* -------------------------------------------------------------------------- */
/* Preset banner artwork (used when no image is uploaded)                      */
/* -------------------------------------------------------------------------- */

const PRESETS: { key: BannerPreset; label: string; from: string; to: string; accent: string }[] = [
  { key: 'sunset', label: 'Sunset', from: '#f97316', to: '#db2777', accent: '#fde68a' },
  { key: 'ocean', label: 'Ocean', from: '#0284c7', to: '#4338ca', accent: '#bae6fd' },
  { key: 'lavender', label: 'Lavender', from: '#7c3aed', to: '#db2777', accent: '#f5d0fe' },
  { key: 'emerald', label: 'Emerald', from: '#059669', to: '#0f766e', accent: '#a7f3d0' },
  { key: 'midnight', label: 'Midnight', from: '#1e1b4b', to: '#1d4ed8', accent: '#fcd34d' },
  { key: 'amber', label: 'Amber', from: '#fde68a', to: '#fb923c', accent: '#fff7ed' },
]

function BannerArt({ preset, className }: { preset: BannerPreset; className?: string }) {
  const p = PRESETS.find((x) => x.key === preset) ?? PRESETS[0]
  const id = `bn-${preset}`
  return (
    <svg viewBox="0 0 1200 400" preserveAspectRatio="xMidYMid slice" className={cn('size-full', className)} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p!.from} />
          <stop offset="1" stopColor={p!.to} />
        </linearGradient>
        <radialGradient id={`${id}-r`} cx=".8" cy=".3" r=".6">
          <stop offset="0" stopColor="#fff" stopOpacity=".35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="400" fill={`url(#${id}-g)`} />
      <rect width="1200" height="400" fill={`url(#${id}-r)`} />
      {/* decorative rings */}
      <circle cx="1040" cy="80" r="150" fill="none" stroke="#fff" strokeOpacity=".18" strokeWidth="2" />
      <circle cx="1040" cy="80" r="210" fill="none" stroke="#fff" strokeOpacity=".1" strokeWidth="2" />
      {/* motif per preset */}
      {preset === 'sunset' && (
        <g>
          <circle cx="960" cy="150" r="56" fill={p!.accent} opacity=".9" />
          {[...Array(18)].map((_, i) => (
            <circle key={i} cx={640 + ((i * 97) % 520)} cy={40 + ((i * 53) % 150)} r={3 + (i % 3)} fill="#fff" opacity={0.35 + (i % 4) * 0.12} />
          ))}
        </g>
      )}
      {preset === 'ocean' && (
        <g fill="none" stroke="#fff" strokeWidth="3" strokeOpacity=".6">
          <path d="M620 130 Q820 20 1010 110" strokeDasharray="10 10" />
          <g transform="translate(1000 98) rotate(12)" fill="#fff" stroke="none">
            <path d="M0 0 L58 0 Q68 0 68 6 Q68 12 58 12 L0 12 L-8 2 Z" />
            <path d="M24 6 L8 30 L18 30 L40 8 Z" opacity=".8" />
          </g>
        </g>
      )}
      {preset === 'lavender' && (
        <path d="M980 120 C980 90 1020 80 1035 110 C1050 80 1090 90 1090 120 C1090 160 1035 190 1035 190 C1035 190 980 160 980 120 Z" fill={p!.accent} opacity=".85" />
      )}
      {preset === 'emerald' && (
        <g fill="none" stroke={p!.accent} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" opacity=".85">
          <path d="M760 220 L860 150 L930 190 L1060 90" />
          <path d="M1010 90 H1060 V140" />
        </g>
      )}
      {preset === 'midnight' && (
        <g>
          {[...Array(30)].map((_, i) => (
            <circle key={i} cx={560 + ((i * 131) % 640)} cy={20 + ((i * 71) % 170)} r={1.5 + (i % 2)} fill="#fff" opacity=".7" />
          ))}
          <circle cx="1080" cy="80" r="34" fill={p!.accent} opacity=".9" />
        </g>
      )}
      {preset === 'amber' && (
        <g fill="#fff" opacity=".7">
          {[...Array(7)].map((_, i) => (
            <ellipse key={i} cx={760 + i * 60} cy={140 + (i % 2) * 40} rx="24" ry="8" />
          ))}
        </g>
      )}
      {/* homes along the bottom right */}
      <g fill="#fff" fillOpacity={preset === 'amber' ? 0.55 : 0.2}>
        <rect x="700" y="250" width="90" height="150" />
        <rect x="800" y="200" width="70" height="200" />
        <path d="M880 290 L940 240 L1000 290 V400 H880 Z" />
        <rect x="1010" y="170" width="80" height="230" />
        <path d="M1100 300 L1150 260 L1200 300 V400 H1100 Z" />
      </g>
      <g fill={p!.accent} fillOpacity=".8">
        {[0, 1, 2, 3].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={1022 + c * 34} y={190 + r * 44} width="18" height="22" />))}
        {[0, 1, 2].map((r) => <rect key={r} x={818} y={222 + r * 50} width="34" height="20" />)}
      </g>
    </svg>
  )
}

/* -------------------------------------------------------------------------- */
/* Previews                                                                   */
/* -------------------------------------------------------------------------- */

function BannerVisual({ b, size }: { b: OfferBanner; size: 'web' | 'app' | 'thumb' }) {
  const light = b.textTone === 'light'
  return (
    <div className={cn('relative overflow-hidden', size === 'web' ? 'aspect-[5/2] rounded-xl' : size === 'app' ? 'aspect-[16/9] rounded-xl' : 'aspect-[3/1] rounded-md')}>
      {b.image ? <img src={b.image} alt="" className="absolute inset-0 size-full object-cover" /> : <BannerArt preset={b.preset} className="absolute inset-0" />}
      {size !== 'thumb' && (
        <>
          <div className={cn('absolute inset-0', light ? 'bg-gradient-to-r from-black/55 via-black/25 to-transparent' : 'bg-gradient-to-r from-white/80 via-white/40 to-transparent')} />
          <div className={cn('relative flex h-full flex-col justify-center', size === 'web' ? 'max-w-[62%] gap-2 p-6 sm:p-8' : 'max-w-[72%] gap-1 p-3', '[&>*]:shrink-0', light ? 'text-white' : 'text-slate-900')}>
            {b.tag && (
              <span className={cn('w-fit rounded-full font-semibold uppercase tracking-wide', size === 'web' ? 'px-2.5 py-1 text-[11px]' : 'px-2 py-0.5 text-[9px]', light ? 'bg-white/20 backdrop-blur' : 'bg-slate-900/10')}>
                {b.tag}
              </span>
            )}
            <p className={cn('font-bold leading-tight', size === 'web' ? 'text-xl sm:text-2xl' : 'line-clamp-2 text-[13px]')}>{b.title || 'Banner title'}</p>
            {b.subtitle && <p className={cn(size === 'web' ? 'line-clamp-2 text-sm opacity-90' : 'line-clamp-1 text-[10px] leading-snug opacity-90')}>{b.subtitle}</p>}
            {b.cta && (
              <span className={cn('mt-1 w-fit rounded-lg font-semibold shadow-sm', size === 'web' ? 'px-4 py-2 text-sm' : 'px-2.5 py-1 text-[10px]', light ? 'bg-white text-slate-900' : 'bg-slate-900 text-white')}>{b.cta}</span>
            )}
          </div>
          {b.terms && size === 'web' && <p className={cn('absolute bottom-2 right-3 text-[10px]', light ? 'text-white/75' : 'text-slate-700')}>T&amp;C apply</p>}
        </>
      )}
    </div>
  )
}

function AppPreview({ b, others }: { b: OfferBanner; others: number }) {
  return (
    <div className="mx-auto w-[272px] rounded-[2.2rem] border-[10px] border-slate-900 bg-slate-50 shadow-xl">
      <div className="flex items-center justify-between px-4 pt-2 text-[10px] font-semibold text-slate-700">
        <span>9:41</span>
        <span className="h-4 w-16 rounded-full bg-slate-900" aria-hidden="true" />
        <span>5G</span>
      </div>
      <div className="space-y-3 p-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold text-blue-700">Builtglory</p>
          <span className="size-6 rounded-full bg-slate-200" aria-hidden="true" />
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] text-slate-500">
          <Search className="size-3" aria-hidden="true" /> Search locality or project
        </div>
        <BannerVisual b={b} size="app" />
        <div className="flex justify-center gap-1" aria-hidden="true">
          {Array.from({ length: Math.max(1, others + 1) }).map((_, i) => (
            <span key={i} className={cn('h-1.5 rounded-full', i === 0 ? 'w-4 bg-blue-600' : 'w-1.5 bg-slate-300')} />
          ))}
        </div>
        <div className="grid grid-cols-4 gap-2" aria-hidden="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-1">
              <div className="aspect-square rounded-lg bg-slate-200" />
              <div className="mx-auto h-1.5 w-8 rounded bg-slate-200" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function WebPreview({ b }: { b: OfferBanner }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
      <div className="flex items-center gap-1.5 border-b border-border bg-slate-50 px-3 py-2" aria-hidden="true">
        <span className="size-2.5 rounded-full bg-red-400" />
        <span className="size-2.5 rounded-full bg-amber-400" />
        <span className="size-2.5 rounded-full bg-green-400" />
        <span className="ml-3 flex-1 truncate rounded bg-white px-2 py-0.5 text-[10px] text-slate-500">builtglory.com</span>
      </div>
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between text-xs text-slate-600" aria-hidden="true">
          <span className="font-bold text-blue-700">Builtglory</span>
          <span className="flex gap-3">
            <span>Buy</span>
            <span>Sell</span>
            <span>NRI</span>
          </span>
        </div>
        <BannerVisual b={b} size="web" />
        <div className="grid grid-cols-6 gap-2" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[4/3] rounded-md bg-slate-100" />
          ))}
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

const STATUS_META: Record<BannerStatus, { label: string; tone: 'green' | 'blue' | 'slate' | 'red' }> = {
  live: { label: 'Live', tone: 'green' },
  scheduled: { label: 'Scheduled', tone: 'blue' },
  hidden: { label: 'Hidden', tone: 'slate' },
  expired: { label: 'Expired', tone: 'red' },
}

type Filter = 'all' | BannerStatus

const fmtCount = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n))
const ctr = (b: OfferBanner) => (b.stats.impressions ? ((b.stats.clicks / b.stats.impressions) * 100).toFixed(1) + '%' : '—')

function blankBanner(order: number): OfferBanner {
  const today = todayIso()
  return {
    id: 'new',
    name: 'New offer',
    tag: 'Limited offer',
    title: '',
    subtitle: '',
    cta: 'Explore homes',
    image: '',
    preset: 'ocean',
    textTone: 'light',
    link: { type: 'screen', target: 'Buy' },
    placements: ['web_home', 'app_home'],
    audience: 'all',
    startAt: today,
    endAt: null,
    enabled: false,
    order,
    terms: '',
    stats: { impressions: 0, clicks: 0 },
  }
}

function problems(b: OfferBanner) {
  const out: Partial<Record<'title' | 'cta' | 'placements' | 'link' | 'dates', string>> = {}
  if (!b.title.trim()) out.title = 'Add a title'
  if (!b.cta.trim()) out.cta = 'Add a button label'
  if (!b.placements.length) out.placements = 'Choose at least one place to show it'
  if (b.link.type !== 'none' && !b.link.target.trim()) out.link = 'Choose where the button goes'
  if (b.endAt && b.endAt < b.startAt) out.dates = 'End date is before the start date'
  return out
}

export function OfferBannersPage() {
  const [rows, setRows] = useState<OfferBanner[] | null>(null)
  const [categories, setCategories] = useState<HomeCategory[]>([])
  const [filter, setFilter] = useState<Filter>('all')
  const [placement, setPlacement] = useState<'all' | BannerPlacement>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState<OfferBanner | null>(null)
  const [device, setDevice] = useState<'web' | 'app'>('web')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toastNode, toast] = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const today = todayIso()

  const load = (selectId?: string) =>
    careApi.banners().then((list) => {
      setRows(list)
      const id = selectId ?? selectedId ?? list[0]?.id ?? null
      const found = list.find((x) => x.id === id) ?? list[0] ?? null
      setSelectedId(found?.id ?? null)
      setDraft(found ? structuredClone(found) : null)
    })

  useEffect(() => {
    void load()
    careApi.categories().then((c) => setCategories(c ?? []))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: 0, live: 0, scheduled: 0, hidden: 0, expired: 0 }
    for (const b of rows ?? []) {
      c.all++
      c[bannerStatus(b, today)]++
    }
    return c
  }, [rows, today])

  const visible = useMemo(
    () =>
      (rows ?? []).filter(
        (b) => (filter === 'all' || bannerStatus(b, today) === filter) && (placement === 'all' || b.placements.includes(placement)),
      ),
    [rows, filter, placement, today],
  )

  if (!rows) return <div className="mx-auto h-64 max-w-[1600px] animate-pulse rounded-xl bg-card" />

  const saved = rows.find((r) => r.id === draft?.id) ?? null
  const isNew = draft?.id === 'new'
  const dirty = Boolean(draft && (isNew || JSON.stringify(draft) !== JSON.stringify(saved)))
  const errs = draft ? problems(draft) : {}
  const hasErrors = Object.keys(errs).length > 0
  const set = (p: Partial<OfferBanner>) => draft && setDraft({ ...draft, ...p })

  const select = (b: OfferBanner) => {
    if (dirty && !window.confirm('Discard unsaved changes to this banner?')) return
    setSelectedId(b.id)
    setDraft(structuredClone(b))
  }

  const save = async () => {
    if (!draft || hasErrors) return
    setSaving(true)
    try {
      if (isNew) {
        const { id: _id, ...body } = draft
        void _id
        const created = await careApi.createBanner(body)
        await load(created.id)
        toast('Banner created')
      } else {
        await careApi.saveBanner(draft.id, draft)
        await load(draft.id)
        toast(draft.enabled ? 'Banner saved and published' : 'Banner saved (hidden)')
      }
    } finally {
      setSaving(false)
    }
  }

  const quickToggle = async (b: OfferBanner, enabled: boolean) => {
    await careApi.saveBanner(b.id, { enabled })
    const list = await careApi.banners()
    setRows(list)
    if (draft?.id === b.id) setDraft({ ...draft, enabled })
    toast(enabled ? 'Banner shown' : 'Banner hidden')
  }

  const move = async (b: OfferBanner, dir: -1 | 1) => {
    const ordered = [...rows].sort((x, y) => x.order - y.order)
    const i = ordered.findIndex((x) => x.id === b.id)
    // swap with the neighbour in the current (filtered) view
    const vi = visible.findIndex((x) => x.id === b.id)
    const neighbour = visible[vi + dir]
    if (!neighbour) return
    const j = ordered.findIndex((x) => x.id === neighbour.id)
    ;[ordered[i], ordered[j]] = [ordered[j]!, ordered[i]!]
    const list = await careApi.reorderBanners(ordered.map((x) => x.id))
    setRows(list)
    if (draft && !isNew) {
      const fresh = list.find((x) => x.id === draft.id)
      if (fresh) setDraft({ ...draft, order: fresh.order })
    }
  }

  const duplicate = async () => {
    if (!draft || isNew) return
    const { id: _id, stats: _s, ...body } = draft
    void _id
    void _s
    const created = await careApi.createBanner({ ...body, name: `${draft.name} (copy)`, enabled: false, stats: { impressions: 0, clicks: 0 } })
    await load(created.id)
    toast('Copy created (hidden until you publish it)')
  }

  const remove = async () => {
    if (!draft) return
    setConfirmDelete(false)
    if (isNew) {
      const first = rows[0]
      setSelectedId(first?.id ?? null)
      setDraft(first ? structuredClone(first) : null)
      return
    }
    await careApi.deleteBanner(draft.id)
    setSelectedId(null)
    await careApi.banners().then((list) => {
      setRows(list)
      setSelectedId(list[0]?.id ?? null)
      setDraft(list[0] ? structuredClone(list[0]) : null)
    })
    toast('Banner deleted')
  }

  const status = draft ? bannerStatus(draft, today) : 'hidden'
  const appCount = rows.filter((r) => r.id !== draft?.id && r.placements.includes('app_home') && bannerStatus(r, today) === 'live').length
  const showsOnWeb = draft?.placements.some((p) => p !== 'app_home')
  const showsOnApp = draft?.placements.some((p) => p !== 'web_home')

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      {toastNode}
      <PageHeader
        title="Offer banners"
        subtitle="Promotional banners on the website and the app. Live banners rotate in the order shown."
        actions={
          <Button
            onClick={() => {
              if (dirty && !window.confirm('Discard unsaved changes to this banner?')) return
              setSelectedId('new')
              setDraft(blankBanner(rows.length))
            }}
          >
            <Plus className="size-4" /> New banner
          </Button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <Tabs<Filter>
          label="Banner status"
          value={filter}
          onChange={setFilter}
          tabs={[
            { key: 'all', label: 'All', count: counts.all },
            { key: 'live', label: 'Live', count: counts.live },
            { key: 'scheduled', label: 'Scheduled', count: counts.scheduled },
            { key: 'hidden', label: 'Hidden', count: counts.hidden },
            { key: 'expired', label: 'Expired', count: counts.expired },
          ]}
        />
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <span className="whitespace-nowrap">Shown on</span>
          <select className={cn(selectClass, 'w-48')} value={placement} onChange={(e) => setPlacement(e.target.value as typeof placement)}>
            <option value="all">All places</option>
            {BANNER_PLACEMENTS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
        {/* ---------------- list ---------------- */}
        <section aria-label="Banners" className="space-y-3">
          {isNew && draft && (
            <div className="rounded-xl border-2 border-dashed border-primary/40 bg-blue-50/50 p-3 text-sm text-blue-900">New banner: fill in the details and save.</div>
          )}
          {visible.length === 0 && <EmptyNote>No banners match this filter.</EmptyNote>}
          <ul className="space-y-3">
            {visible.map((b, i) => {
              const st = bannerStatus(b, today)
              const active = b.id === selectedId
              return (
                <li key={b.id}>
                  <div
                    className={cn(
                      'group rounded-xl border bg-card p-3 transition-shadow hover:shadow-md',
                      active ? 'border-primary ring-2 ring-primary/15' : 'border-border',
                    )}
                  >
                    <button type="button" onClick={() => select(b)} className="flex w-full gap-3 text-left" aria-current={active}>
                      <div className="w-32 shrink-0 sm:w-40">
                        <BannerVisual b={b} size="thumb" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="line-clamp-2 text-sm font-semibold leading-snug">{b.title}</p>
                          <Pill tone={STATUS_META[st].tone}>{STATUS_META[st].label}</Pill>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-600">{b.name}</p>
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                          <CalendarRange className="size-3.5 shrink-0" aria-hidden="true" />
                          {fmtDate(b.startAt)} – {b.endAt ? fmtDate(b.endAt) : 'no end date'}
                        </p>
                      </div>
                    </button>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                      <div className="flex min-w-0 flex-wrap gap-1">
                        {b.placements.map((p) => (
                          <span key={p} className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-slate-700">
                            {BANNER_PLACEMENTS.find((x) => x.key === p)?.label}
                          </span>
                        ))}
                        {b.audience !== 'all' && <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[11px] text-violet-700">{BANNER_AUDIENCE_LABEL[b.audience]}</span>}
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="mr-1 whitespace-nowrap text-[11px] text-slate-600" title="Views and click-through rate">
                          {fmtCount(b.stats.impressions)} views · {ctr(b)}
                        </span>
                        <button type="button" aria-label={`Move ${b.name} up`} disabled={i === 0} onClick={() => move(b, -1)} className="rounded-md border border-border p-1 text-slate-600 hover:border-primary hover:text-primary disabled:opacity-30">
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button type="button" aria-label={`Move ${b.name} down`} disabled={i === visible.length - 1} onClick={() => move(b, 1)} className="rounded-md border border-border p-1 text-slate-600 hover:border-primary hover:text-primary disabled:opacity-30">
                          <ArrowDown className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={b.enabled}
                          aria-label={`Show ${b.name}`}
                          disabled={st === 'expired'}
                          onClick={() => quickToggle(b, !b.enabled)}
                          className={cn('relative ml-1 h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-40', b.enabled ? 'bg-primary' : 'bg-slate-300')}
                        >
                          <span className={cn('absolute top-0.5 size-4 rounded-full bg-white shadow transition-transform', b.enabled ? 'left-[18px]' : 'left-0.5')} />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>

        {/* ---------------- editor ---------------- */}
        {draft ? (
          <section aria-label="Edit banner" className="space-y-4 xl:sticky xl:top-4">
            <CareCard
              icon={Eye}
              tone="blue"
              title="Preview"
              subtitle={`${STATUS_META[status].label}${status === 'scheduled' ? ` · goes live ${fmtDate(draft.startAt)}` : ''}${status === 'live' && draft.endAt ? ` · ends ${fmtDate(draft.endAt)}` : ''}`}
              actions={
                <Segmented
                  size="sm"
                  label="Preview device"
                  value={device}
                  onChange={setDevice}
                  options={[
                    { key: 'web', label: <span className="inline-flex items-center gap-1"><Monitor className="size-3.5" aria-hidden="true" /> Website</span> },
                    { key: 'app', label: <span className="inline-flex items-center gap-1"><Smartphone className="size-3.5" aria-hidden="true" /> App</span> },
                  ]}
                />
              }
            >
              {device === 'web' ? <WebPreview b={draft} /> : <AppPreview b={draft} others={appCount} />}
              {device === 'web' && !showsOnWeb && <p className="text-xs text-amber-800">This banner is not placed on any website page yet.</p>}
              {device === 'app' && !showsOnApp && <p className="text-center text-xs text-amber-800">This banner is not placed on any app screen yet.</p>}
            </CareCard>

            <CareCard
              icon={Megaphone}
              tone="amber"
              title={isNew ? 'New banner' : 'Edit banner'}
              subtitle={isNew ? 'Saved as hidden until you switch it on' : `Last updated ${draft.updatedAt ? fmtDate(draft.updatedAt) : '—'}`}
              actions={
                <>
                  {!isNew && (
                    <Button variant="outline" size="sm" onClick={duplicate}>
                      <Copy className="size-4" /> Duplicate
                    </Button>
                  )}
                  <Button variant="outline" size="sm" className="text-red-700 hover:text-red-800" onClick={() => setConfirmDelete(true)}>
                    <Trash2 className="size-4" /> {isNew ? 'Discard' : 'Delete'}
                  </Button>
                </>
              }
            >
              <Switch
                id="bn-enabled"
                checked={draft.enabled}
                onChange={(enabled) => set({ enabled })}
                label="Show this banner"
                description="Shows between the start and end dates. Switch off to hide it straight away."
              />

              {/* Artwork */}
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <Palette className="size-3.5" aria-hidden="true" /> Banner image
                </p>
                <div className="grid gap-3 @lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                  <div className="space-y-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      aria-label="Upload banner image"
                      onChange={async (e) => {
                        if (!e.target.files?.length) return
                        const [u] = await filesToDataUrls(e.target.files, 1600)
                        set({ image: u })
                        e.target.value = ''
                      }}
                    />
                    <button type="button" onClick={() => fileRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border px-3 py-4 text-sm font-medium text-slate-700 hover:border-primary hover:text-primary">
                      <ImageUp className="size-4" aria-hidden="true" /> {draft.image ? 'Replace uploaded image' : 'Upload your own image'}
                    </button>
                    <p className="text-xs text-slate-600">Best size 1800 × 600 px. Keep the left side plain so the text stays readable.</p>
                    {draft.image && (
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => set({ image: '' })}>
                        Remove image and use a background
                      </Button>
                    )}
                  </div>
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-slate-600">{draft.image ? 'Backgrounds (used if the image is removed)' : 'Or pick a background'}</p>
                    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Background">
                      {PRESETS.map((p) => (
                        <button
                          key={p.key}
                          type="button"
                          role="radio"
                          aria-checked={draft.preset === p.key}
                          aria-label={p.label}
                          onClick={() => set({ preset: p.key, textTone: p.key === 'amber' ? 'dark' : draft.textTone })}
                          className={cn('overflow-hidden rounded-md border-2 transition-all', draft.preset === p.key ? 'border-primary ring-2 ring-primary/20' : 'border-transparent hover:border-slate-300')}
                        >
                          <div className="aspect-[3/1]">
                            <BannerArt preset={p.key} />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <Field label="Text colour">
                  <Segmented
                    size="sm"
                    label="Text colour"
                    value={draft.textTone}
                    onChange={(textTone) => set({ textTone })}
                    options={[
                      { key: 'light', label: 'White text' },
                      { key: 'dark', label: 'Dark text' },
                    ]}
                  />
                </Field>
              </div>

              {/* Words */}
              <div className="grid gap-3 @lg:grid-cols-2">
                <Field label="Internal name (admins only)" htmlFor="bn-name">
                  <input id="bn-name" className={inputClass} value={draft.name} onChange={(e) => set({ name: e.target.value })} />
                </Field>
                <Field label="Label on the banner" htmlFor="bn-tag" hint="e.g. Festive offer, NRI special">
                  <input id="bn-tag" maxLength={24} className={inputClass} value={draft.tag} onChange={(e) => set({ tag: e.target.value })} />
                </Field>
              </div>
              <Field label="Title" htmlFor="bn-title" hint={errs.title ? <span className="text-red-700">{errs.title}</span> : `${draft.title.length}/60`}>
                <input id="bn-title" maxLength={60} className={cn(inputClass, errs.title && 'border-red-400')} value={draft.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Zero brokerage this festive season" />
              </Field>
              <Field label="Subtitle" htmlFor="bn-sub" hint={`${draft.subtitle.length}/120`}>
                <textarea id="bn-sub" rows={2} maxLength={120} className={textareaClass} value={draft.subtitle} onChange={(e) => set({ subtitle: e.target.value })} />
              </Field>

              {/* Button & link */}
              <div className="grid gap-3 @lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <Field label="Button label" htmlFor="bn-cta" hint={errs.cta ? <span className="text-red-700">{errs.cta}</span> : undefined}>
                  <input id="bn-cta" maxLength={24} className={cn(inputClass, errs.cta && 'border-red-400')} value={draft.cta} onChange={(e) => set({ cta: e.target.value })} />
                </Field>
                <Field label="Button opens" htmlFor="bn-link-type">
                  <select
                    id="bn-link-type"
                    className={selectClass}
                    value={draft.link.type}
                    onChange={(e) => {
                      const type = e.target.value as BannerLinkType
                      set({ link: { type, target: type === 'screen' ? 'Buy' : type === 'category' ? categories[0]?.slug ?? '' : '' } })
                    }}
                  >
                    <option value="screen">App screen / page</option>
                    <option value="category">Category</option>
                    <option value="property">One property</option>
                    <option value="url">Web address</option>
                    <option value="none">No link</option>
                  </select>
                </Field>
                <Field label="Target" htmlFor="bn-link-target" hint={errs.link ? <span className="text-red-700">{errs.link}</span> : undefined}>
                  {draft.link.type === 'screen' && (
                    <select id="bn-link-target" className={selectClass} value={draft.link.target} onChange={(e) => set({ link: { ...draft.link, target: e.target.value } })}>
                      {BANNER_SCREENS.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  )}
                  {draft.link.type === 'category' && (
                    <select id="bn-link-target" className={selectClass} value={draft.link.target} onChange={(e) => set({ link: { ...draft.link, target: e.target.value } })}>
                      {categories.map((c) => (
                        <option key={c.id} value={c.slug}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  )}
                  {draft.link.type === 'property' && (
                    <input id="bn-link-target" className={cn(inputClass, errs.link && 'border-red-400')} placeholder="Property ID, e.g. PRP-1001" value={draft.link.target} onChange={(e) => set({ link: { ...draft.link, target: e.target.value } })} />
                  )}
                  {draft.link.type === 'url' && (
                    <input id="bn-link-target" className={cn(inputClass, errs.link && 'border-red-400')} placeholder="/offers/festive or https://…" value={draft.link.target} onChange={(e) => set({ link: { ...draft.link, target: e.target.value } })} />
                  )}
                  {draft.link.type === 'none' && <input id="bn-link-target" className={inputClass} disabled value="—" readOnly />}
                </Field>
              </div>

              {/* Where & who */}
              <fieldset className="space-y-2">
                <legend className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <Target className="size-3.5" aria-hidden="true" /> Show on
                </legend>
                <div className="flex flex-wrap gap-2">
                  {BANNER_PLACEMENTS.map((p) => {
                    const on = draft.placements.includes(p.key)
                    return (
                      <label key={p.key} className={cn('inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors', on ? 'border-primary bg-blue-50 text-blue-900' : 'border-border hover:border-slate-300')}>
                        <input
                          type="checkbox"
                          className="size-4 accent-blue-600"
                          checked={on}
                          onChange={() => set({ placements: on ? draft.placements.filter((x) => x !== p.key) : [...draft.placements, p.key] })}
                        />
                        {p.label}
                        {p.surface !== 'both' && (p.surface === 'web' ? <Monitor className="size-3.5 text-slate-500" aria-hidden="true" /> : <Smartphone className="size-3.5 text-slate-500" aria-hidden="true" />)}
                      </label>
                    )
                  })}
                </div>
                {errs.placements && <p className="text-xs text-red-700">{errs.placements}</p>}
              </fieldset>

              <div className="grid gap-3 @lg:grid-cols-3">
                <Field label={<span className="inline-flex items-center gap-1"><Users className="size-3.5" aria-hidden="true" /> Who sees it</span>} htmlFor="bn-aud">
                  <select id="bn-aud" className={selectClass} value={draft.audience} onChange={(e) => set({ audience: e.target.value as BannerAudience })}>
                    {(Object.keys(BANNER_AUDIENCE_LABEL) as BannerAudience[]).map((a) => (
                      <option key={a} value={a}>
                        {BANNER_AUDIENCE_LABEL[a]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Starts" htmlFor="bn-start">
                  <input id="bn-start" type="date" className={inputClass} value={draft.startAt} onChange={(e) => set({ startAt: e.target.value })} />
                </Field>
                <Field label="Ends" htmlFor="bn-end" hint={errs.dates ? <span className="text-red-700">{errs.dates}</span> : undefined}>
                  <div className="space-y-1.5">
                    <input id="bn-end" type="date" disabled={draft.endAt === null} className={cn(inputClass, errs.dates && 'border-red-400')} value={draft.endAt ?? ''} onChange={(e) => set({ endAt: e.target.value || null })} />
                    <label className="flex items-center gap-2 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        className="size-3.5 accent-blue-600"
                        checked={draft.endAt === null}
                        onChange={(e) => set({ endAt: e.target.checked ? null : (() => { const d = new Date(draft.startAt); d.setDate(d.getDate() + 30); return d.toISOString().slice(0, 10) })() })}
                      />
                      No end date
                    </label>
                  </div>
                </Field>
              </div>

              <Field label="Terms & conditions (optional)" htmlFor="bn-terms" hint="Shown as “T&C apply” on the banner and in full when tapped.">
                <textarea id="bn-terms" rows={2} className={textareaClass} value={draft.terms} onChange={(e) => set({ terms: e.target.value })} />
              </Field>

              {!isNew && (
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted p-3 text-center">
                  <div>
                    <p className="text-lg font-semibold">{fmtCount(draft.stats.impressions)}</p>
                    <p className="text-xs text-slate-600">Views</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold">{fmtCount(draft.stats.clicks)}</p>
                    <p className="text-xs text-slate-600">Clicks</p>
                  </div>
                  <div>
                    <p className="flex items-center justify-center gap-1 text-lg font-semibold">
                      <MousePointerClick className="size-4 text-slate-500" aria-hidden="true" />
                      {ctr(draft)}
                    </p>
                    <p className="text-xs text-slate-600">Click rate</p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                {hasErrors && <p className="mr-auto text-xs text-red-700">Fix the highlighted fields to save.</p>}
                <Button variant="outline" disabled={!dirty || isNew} onClick={() => saved && setDraft(structuredClone(saved))}>
                  Discard changes
                </Button>
                <Button disabled={!dirty || hasErrors || saving} onClick={save}>
                  {isNew ? 'Create banner' : draft.enabled ? 'Save & publish' : 'Save'}
                </Button>
              </div>
            </CareCard>
          </section>
        ) : (
          <EmptyNote>Create a banner to get started.</EmptyNote>
        )}
      </div>

      {confirmDelete && draft && (
        <Modal
          title={isNew ? 'Discard new banner?' : 'Delete banner?'}
          onClose={() => setConfirmDelete(false)}
          footer={
            <>
              <Button variant="outline" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
              <Button className="bg-red-600 text-white hover:bg-red-700" onClick={remove}>
                {isNew ? 'Discard' : 'Delete'}
              </Button>
            </>
          }
        >
          <p className="text-sm text-slate-700">
            {isNew ? 'This banner has not been saved.' : `“${draft.title}” will be removed from the website and app. To keep it for later, switch it off instead.`}
          </p>
        </Modal>
      )}
    </div>
  )
}
