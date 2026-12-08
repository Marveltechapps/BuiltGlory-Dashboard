import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BellRing, Clapperboard, Film, ImageUp, LayoutPanelTop, Link2, MapPin, Plus, Search, Send, Trash2, X } from 'lucide-react'
import {
  careApi,
  type HomeContent,
  type NotificationEvent,
  type NotificationTemplate,
  type SavedSearch,
} from '@/api/adminCare'
import { Button } from '@/components/base/button'
import { CareCard, EmptyNote, Field, Pill, Switch, Tabs, filesToDataUrls, fmtDateTime, inputClass, inrShort, selectClass, textareaClass, timeAgo, uid, useToast } from '@/components/care/CareUi'
import { CategoryTilesEditor, PageHeader } from '@/modules/care/pages/CareSettingsPages'
import { cn } from '@/lib/utils'

/* -------------------------------------------------------------------------- */
/* Home page content                                                          */
/* -------------------------------------------------------------------------- */

type HomeSection = 'hero' | 'tiles' | 'cards' | 'footer'

function ChipList({ items, onChange, placeholder, label }: { items: { id: string; label: string }[]; onChange: (next: { id: string; label: string }[]) => void; placeholder: string; label: string }) {
  const [v, setV] = useState('')
  const add = () => {
    if (!v.trim()) return
    onChange([...items, { id: uid('C'), label: v.trim() }])
    setV('')
  }
  return (
    <div className="space-y-2">
      <ul className="flex flex-wrap gap-2" aria-label={label}>
        {items.map((c, i) => (
          <li key={c.id} className="inline-flex items-center gap-1 rounded-full border border-border bg-card py-1 pl-3 pr-1 text-sm">
            {c.label}
            {i > 0 && (
              <button type="button" aria-label={`Move ${c.label} earlier`} className="rounded-full px-1 text-slate-600 hover:bg-muted" onClick={() => { const n = [...items]; [n[i - 1], n[i]] = [n[i]!, (n[i - 1])!]; onChange(n) }}>
                ←
              </button>
            )}
            <button type="button" aria-label={`Remove ${c.label}`} className="rounded-full p-1 text-slate-600 hover:bg-muted hover:text-red-700" onClick={() => onChange(items.filter((x) => x.id !== c.id))}>
              <X className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <label htmlFor={`chip-${label}`} className="sr-only">
          {label}
        </label>
        <input id={`chip-${label}`} className={cn(inputClass, 'max-w-xs')} placeholder={placeholder} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <Button size="sm" variant="outline" className="h-9" disabled={!v.trim()} onClick={add}>
          <Plus className="size-4" /> Add
        </Button>
      </div>
    </div>
  )
}

function ImagePicker({ url, label, onPick, aspect = 'aspect-[16/9]' }: { url: string; label: string; onPick: (url: string) => void; aspect?: string }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-slate-600">{label}</p>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label={`Choose ${label}`}
        onChange={async (e) => {
          if (!e.target.files?.length) return
          const [u] = await filesToDataUrls(e.target.files, 1400)
          onPick(u!)
          e.target.value = ''
        }}
      />
      <button type="button" onClick={() => ref.current?.click()} aria-label={`Replace ${label}`} className={cn('group relative block w-full overflow-hidden rounded-lg border border-border bg-muted', aspect)}>
        {url && <img src={url} alt="" className="size-full object-cover" />}
        <span className="absolute inset-0 flex items-center justify-center gap-1 bg-black/45 text-sm font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <ImageUp className="size-4" aria-hidden="true" /> Replace
        </span>
      </button>
    </div>
  )
}

export function HomeContentPage() {
  const [saved, setSaved] = useState<HomeContent | null>(null)
  const [d, setD] = useState<HomeContent | null>(null)
  const [section, setSection] = useState<HomeSection>('hero')
  const [toastNode, toast] = useToast()
  const videoRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    careApi.home().then((h) => {
      setSaved(h)
      setD(structuredClone(h))
    })
  }, [])
  if (!d || !saved) return <div className="mx-auto h-64 max-w-[1600px] animate-pulse rounded-xl bg-card" />
  const changed = JSON.stringify(d) !== JSON.stringify(saved)
  const hero = d.hero
  const setHero = (p: Partial<HomeContent['hero']>) => setD({ ...d, hero: { ...hero, ...p } })

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      {toastNode}
      <PageHeader
        title="Home page"
        subtitle={`Website and app home screen · last published ${fmtDateTime(saved.updatedAt)}`}
        actions={
          section !== 'tiles' ? (
            <>
              <Button variant="outline" disabled={!changed} onClick={() => setD(structuredClone(saved))}>
                Discard
              </Button>
              <Button
                disabled={!changed}
                onClick={async () => {
                  const s = await careApi.saveHome({ hero: d.hero, cards: d.cards, footer: d.footer })
                  setSaved(s)
                  setD(structuredClone(s))
                  toast('Home page published')
                }}
              >
                Publish changes
              </Button>
            </>
          ) : undefined
        }
      />
      <Tabs<HomeSection>
        label="Home page sections"
        value={section}
        onChange={setSection}
        tabs={[
          { key: 'hero', label: 'Hero' },
          { key: 'tiles', label: 'Category tiles' },
          { key: 'cards', label: 'Home cards' },
          { key: 'footer', label: 'Footer' },
        ]}
      />

      {section === 'hero' && (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <CareCard icon={Clapperboard} tone="blue" title="Hero">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-600">Background video</p>
                <input
                  ref={videoRef}
                  type="file"
                  accept="video/mp4,video/webm"
                  className="sr-only"
                  aria-label="Choose hero video"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) setHero({ videoName: f.name, videoUrl: URL.createObjectURL(f) })
                    e.target.value = ''
                  }}
                />
                <button type="button" onClick={() => videoRef.current?.click()} className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border px-3 text-center text-sm text-slate-600 hover:border-primary hover:text-primary">
                  <Film className="size-6" aria-hidden="true" />
                  <span className="break-all font-medium text-foreground">{hero.videoName || 'Upload video'}</span>
                  <span className="text-xs">MP4 or WebM · replace</span>
                </button>
              </div>
              <ImagePicker url={hero.posterUrl} label="Still image (shown before the video plays)" onPick={(posterUrl) => setHero({ posterUrl })} />
            </div>
            <Field label="Headline" htmlFor="h-head" hint={`${hero.headline.length}/70`}>
              <input id="h-head" maxLength={70} className={inputClass} value={hero.headline} onChange={(e) => setHero({ headline: e.target.value })} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
              <Field label="Search box text" htmlFor="h-search">
                <input id="h-search" className={inputClass} value={hero.searchPlaceholder} onChange={(e) => setHero({ searchPlaceholder: e.target.value })} />
              </Field>
              <Field label="Search button" htmlFor="h-btn">
                <input id="h-btn" className={inputClass} value={hero.searchButton} onChange={(e) => setHero({ searchButton: e.target.value })} />
              </Field>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-600">Locality chips under the search box</p>
              <ChipList label="Locality chips" items={hero.chips} placeholder="Add a locality" onChange={(chips) => setHero({ chips })} />
            </div>
            <p className="rounded-lg bg-muted px-3 py-2 text-xs text-slate-600">The stats row has been removed from the home page, so there is nothing to manage for it.</p>
          </CareCard>
          <div className="space-y-2" aria-label="Preview">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Preview</p>
            <div className="relative overflow-hidden rounded-2xl">
              <img src={hero.posterUrl} alt="" className="aspect-[16/9] w-full object-cover" />
              <div className="absolute inset-0 flex flex-col justify-end gap-3 bg-gradient-to-t from-black/70 via-black/25 to-transparent p-6">
                <p className="max-w-md text-2xl font-bold leading-tight text-white">{hero.headline}</p>
                <div className="flex max-w-lg items-center gap-2 rounded-xl bg-white p-1.5 pl-3">
                  <Search className="size-4 text-slate-500" aria-hidden="true" />
                  <span className="flex-1 truncate text-sm text-slate-500">{hero.searchPlaceholder}</span>
                  <span className="rounded-lg bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white">{hero.searchButton}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {hero.chips.map((c) => (
                    <span key={c.id} className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                      {c.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {section === 'tiles' && <CategoryTilesEditor />}

      {section === 'cards' && (
        <div className="grid items-start gap-6 lg:grid-cols-3">
          {d.cards.map((c, i) => {
            const set = (p: Partial<typeof c>) => setD({ ...d, cards: d.cards.map((x, j) => (j === i ? { ...x, ...p } : x)) })
            return (
              <CareCard key={c.key} icon={LayoutPanelTop} tone={c.key === 'nri' ? 'blue' : c.key === 'sell' ? 'amber' : 'green'} title={`${c.key === 'buy' ? 'Buy' : c.key === 'sell' ? 'Sell' : 'NRI'} card`}>
                <ImagePicker url={c.image} label="Image" aspect="aspect-[4/3]" onPick={(image) => set({ image })} />
                <Field label="Title" htmlFor={`hc-t-${c.key}`}>
                  <input id={`hc-t-${c.key}`} className={inputClass} value={c.title} onChange={(e) => set({ title: e.target.value })} />
                </Field>
                <Field label="Text" htmlFor={`hc-x-${c.key}`} hint={`${c.text.length}/140`}>
                  <textarea id={`hc-x-${c.key}`} rows={3} maxLength={140} className={textareaClass} value={c.text} onChange={(e) => set({ text: e.target.value })} />
                </Field>
                <Field label="Button label" htmlFor={`hc-b-${c.key}`}>
                  <input id={`hc-b-${c.key}`} className={inputClass} value={c.button} onChange={(e) => set({ button: e.target.value })} />
                </Field>
              </CareCard>
            )
          })}
        </div>
      )}

      {section === 'footer' && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <CareCard icon={MapPin} tone="teal" title="Popular localities">
            <ChipList label="Popular localities" items={d.footer.popularLocalities} placeholder="Add a locality" onChange={(popularLocalities) => setD({ ...d, footer: { ...d.footer, popularLocalities } })} />
          </CareCard>
          <CareCard icon={Link2} tone="slate" title="Footer links">
            <ul className="space-y-2">
              {d.footer.links.map((l, i) => {
                const setL = (p: Partial<typeof l>) => setD({ ...d, footer: { ...d.footer, links: d.footer.links.map((x, j) => (j === i ? { ...x, ...p } : x)) } })
                return (
                  <li key={l.id} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                    <label htmlFor={`fl-l-${l.id}`} className="sr-only">
                      Link label
                    </label>
                    <input id={`fl-l-${l.id}`} className={inputClass} value={l.label} onChange={(e) => setL({ label: e.target.value })} />
                    <label htmlFor={`fl-u-${l.id}`} className="sr-only">
                      Link URL
                    </label>
                    <input id={`fl-u-${l.id}`} className={inputClass} value={l.url} onChange={(e) => setL({ url: e.target.value })} />
                    <Button variant="ghost" size="icon" aria-label={`Remove ${l.label}`} onClick={() => setD({ ...d, footer: { ...d.footer, links: d.footer.links.filter((x) => x.id !== l.id) } })}>
                      <Trash2 className="size-4" />
                    </Button>
                  </li>
                )
              })}
            </ul>
            <Button size="sm" variant="outline" onClick={() => setD({ ...d, footer: { ...d.footer, links: [...d.footer.links, { id: uid('LK'), label: 'New link', url: '/' }] } })}>
              <Plus className="size-4" /> Add link
            </Button>
          </CareCard>
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Saved searches                                                             */
/* -------------------------------------------------------------------------- */

export function SavedSearchesPage() {
  const [rows, setRows] = useState<SavedSearch[] | null>(null)
  const [q, setQ] = useState('')
  const [alertsFilter, setAlertsFilter] = useState<'all' | 'on' | 'off'>('all')
  const [toastNode, toast] = useToast()
  useEffect(() => {
    careApi.savedSearches().then(setRows).catch(() => setRows([]))
  }, [])
  const update = async (id: string, patch: Partial<SavedSearch>, msg: string) => {
    const s = await careApi.saveSavedSearch(id, patch)
    setRows((r) => (r ?? []).map((x) => (x.id === id ? s : x)))
    toast(msg)
  }
  const shown = useMemo(
    () =>
      (rows ?? []).filter(
        (r) =>
          (alertsFilter === 'all' || (alertsFilter === 'on') === r.alerts.enabled) &&
          (!q.trim() || [r.userName, r.name, r.filters.location].join(' ').toLowerCase().includes(q.trim().toLowerCase())),
      ),
    [rows, q, alertsFilter],
  )
  const newMatches = (rows ?? []).reduce((t, r) => t + (r.alerts.enabled ? r.newMatches : 0), 0)

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      {toastNode}
      <PageHeader title="Saved searches" subtitle={`Each user’s saved filters and new-home alerts · ${newMatches} new matches waiting to be sent`} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input type="search" aria-label="Search saved searches" placeholder="Search user, name or locality..." value={q} onChange={(e) => setQ(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-input pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
        </div>
        <label htmlFor="ss-alerts" className="sr-only">
          Alerts
        </label>
        <select id="ss-alerts" className="h-9 rounded-lg border border-border bg-card px-3 text-sm" value={alertsFilter} onChange={(e) => setAlertsFilter(e.target.value as typeof alertsFilter)}>
          <option value="all">All alerts</option>
          <option value="on">Alerts on</option>
          <option value="off">Alerts paused</option>
        </select>
      </div>
      {!rows ? (
        <div className="h-40 animate-pulse rounded-xl bg-card" />
      ) : shown.length === 0 ? (
        <EmptyNote>No saved searches match.</EmptyNote>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[1000px] text-sm">
            <thead className="bg-muted">
              <tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-600">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Saved search</th>
                <th className="px-4 py-3">Filters</th>
                <th className="px-4 py-3">Alerts</th>
                <th className="px-4 py-3">New matches</th>
                <th className="px-4 py-3">Last alert</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="px-4 py-3">
                    {r.userId ? (
                      <Link to={`/admin/users/${r.userId}`} className="font-medium text-primary hover:underline">
                        {r.userName}
                      </Link>
                    ) : (
                      <span className="font-medium">{r.userName}</span>
                    )}
                    <p className="text-xs text-slate-600">Saved {timeAgo(r.createdAt)}</p>
                  </td>
                  <td className="px-4 py-3 font-medium">{r.name}</td>
                  <td className="max-w-[280px] px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {[r.filters.location, `${inrShort(r.filters.budgetMin)}–${inrShort(r.filters.budgetMax)}`, r.filters.types.join(', '), r.filters.bhk !== 'any' ? `${r.filters.bhk} BHK` : '', r.filters.status !== 'any' ? (r.filters.status === 'upcoming' ? 'Upcoming launch' : 'For sale') : '', r.filters.seniorFriendly ? 'Senior-friendly' : '']
                        .filter(Boolean)
                        .map((f) => (
                          <span key={f} className="rounded bg-muted px-1.5 py-0.5 text-xs capitalize text-slate-700">
                            {f}
                          </span>
                        ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={r.alerts.enabled}
                        aria-label={`Alerts for ${r.name}`}
                        onClick={() => void update(r.id, { alerts: { ...r.alerts, enabled: !r.alerts.enabled } }, r.alerts.enabled ? 'Alerts paused' : 'Alerts resumed')}
                        className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors', r.alerts.enabled ? 'bg-primary' : 'bg-slate-300')}
                      >
                        <span className={cn('absolute top-0.5 size-4 rounded-full bg-white shadow transition-transform', r.alerts.enabled ? 'left-[18px]' : 'left-0.5')} />
                      </button>
                      <label htmlFor={`ss-f-${r.id}`} className="sr-only">
                        Frequency
                      </label>
                      <select id={`ss-f-${r.id}`} className={cn(selectClass, 'h-8 w-28')} disabled={!r.alerts.enabled} value={r.alerts.frequency} onChange={(e) => void update(r.id, { alerts: { ...r.alerts, frequency: e.target.value as SavedSearch['alerts']['frequency'] } }, 'Frequency updated')}>
                        <option value="instant">Instant</option>
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                      </select>
                    </div>
                  </td>
                  <td className="px-4 py-3">{r.newMatches > 0 ? <Pill tone="blue">{r.newMatches} new</Pill> : <span className="text-xs text-slate-600">None</span>}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">{r.lastAlertAt ? timeAgo(r.lastAlertAt) : '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="outline" disabled={!r.alerts.enabled || r.newMatches === 0} onClick={() => void update(r.id, { newMatches: 0, lastAlertAt: new Date().toISOString() }, 'Alert sent')}>
                      <Send className="size-3.5" /> Send alert
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Notification templates                                                     */
/* -------------------------------------------------------------------------- */

const SAMPLE: Record<string, string> = {
  name: 'Anitha',
  property: '3 BHK in Adyar',
  responseTime: '1 hour',
  rm: 'Divya Menon',
  amount: '₹4,543',
  cycle: 'month',
  offerAmount: '₹82,00,000',
  validTill: '5 Dec',
  salePrice: '₹82,00,000',
  registrationNo: 'REG/2026/CHN/40128',
}
const fill = (s: string) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => SAMPLE[k] ?? `{{${k}}}`)

export function NotificationTemplatesPage() {
  const [rows, setRows] = useState<NotificationTemplate[] | null>(null)
  const [sel, setSel] = useState<NotificationEvent>('enquiry_submitted')
  const [draft, setDraft] = useState<NotificationTemplate | null>(null)
  const [toastNode, toast] = useToast()
  useEffect(() => {
    careApi.templates().then((t) => {
      setRows(t)
      setDraft(structuredClone(t[0])!)
    })
  }, [])
  const current = rows?.find((t) => t.event === sel)
  if (!rows || !draft || !current) return <div className="mx-auto h-64 max-w-[1600px] animate-pulse rounded-xl bg-card" />
  const changed = JSON.stringify(draft) !== JSON.stringify(current)
  const insert = (v: string) => setDraft({ ...draft, body: `${draft.body}{{${v}}}` })

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      {toastNode}
      <PageHeader title="Notification templates" subtitle="Messages the app sends automatically at key moments." />
      <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <nav aria-label="Templates" className="overflow-hidden rounded-xl border border-border bg-card">
          {rows.map((t) => (
            <button
              key={t.event}
              type="button"
              aria-current={t.event === sel}
              onClick={() => {
                setSel(t.event)
                setDraft(structuredClone(t))
              }}
              className={cn('flex w-full items-center justify-between gap-2 border-b border-border px-4 py-3 text-left last:border-0 transition-colors', t.event === sel ? 'bg-blue-50' : 'hover:bg-muted/60')}
            >
              <span className="min-w-0">
                <span className={cn('block text-sm font-medium', t.event === sel && 'text-primary')}>{t.name}</span>
                <span className="block text-xs text-slate-600">To {t.audience}</span>
              </span>
              <Pill tone={t.active ? 'green' : 'slate'}>{t.active ? 'On' : 'Off'}</Pill>
            </button>
          ))}
        </nav>
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <CareCard
            icon={BellRing}
            tone="blue"
            title={draft.name}
            subtitle={`Sent to the ${draft.audience.toLowerCase()} · edited ${fmtDateTime(current.updatedAt)}`}
            actions={
              <>
                <Button size="sm" variant="outline" onClick={() => toast('Test sent to your phone')}>
                  Send test
                </Button>
                <Button
                  size="sm"
                  disabled={!changed}
                  onClick={async () => {
                    const s = await careApi.saveTemplate(draft.event, { active: draft.active, channels: draft.channels, title: draft.title, body: draft.body })
                    setRows(rows.map((x) => (x.event === s.event ? s : x)))
                    setDraft(structuredClone(s))
                    toast('Template saved')
                  }}
                >
                  Save
                </Button>
              </>
            }
          >
            <Switch id="tpl-active" checked={draft.active} onChange={(active) => setDraft({ ...draft, active })} label="Send this notification" />
            <fieldset className="space-y-2">
              <legend className="mb-1 text-xs font-medium text-slate-600">Channels</legend>
              <div className="flex flex-wrap gap-4">
                {(['push', 'email', 'whatsapp'] as const).map((ch) => (
                  <label key={ch} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="size-4 accent-blue-600" checked={draft.channels[ch]} onChange={(e) => setDraft({ ...draft, channels: { ...draft.channels, [ch]: e.target.checked } })} />
                    {ch === 'push' ? 'App push' : ch === 'email' ? 'Email' : 'WhatsApp'}
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label="Title" htmlFor="tpl-title">
              <input id="tpl-title" className={inputClass} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </Field>
            <Field label="Message" htmlFor="tpl-body" hint={`${draft.body.length} characters`}>
              <textarea id="tpl-body" rows={5} className={textareaClass} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
            </Field>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-600">Insert a field</p>
              <div className="flex flex-wrap gap-1.5">
                {draft.variables.map((v) => (
                  <button key={v} type="button" onClick={() => insert(v)} className="rounded-md border border-border bg-card px-2 py-1 font-mono text-xs hover:border-primary hover:text-primary">
                    {`{{${v}}}`}
                  </button>
                ))}
              </div>
            </div>
          </CareCard>
          <div className="space-y-2" aria-label="Preview">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Preview</p>
            <div className="rounded-[28px] border-8 border-slate-800 bg-slate-100 p-3">
              <div className="rounded-xl bg-white p-3 shadow">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  <span className="size-3 rounded bg-blue-700" aria-hidden="true" /> Builtglory · now
                </p>
                <p className="mt-1 text-sm font-semibold">{fill(draft.title)}</p>
                <p className="mt-0.5 text-sm text-slate-700">{fill(draft.body)}</p>
              </div>
            </div>
            <p className="text-xs text-slate-600">Sample values are used for the fields.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
