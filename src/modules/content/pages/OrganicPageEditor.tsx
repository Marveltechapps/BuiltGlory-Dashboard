import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Activity, Clapperboard, Droplets, Eye, Flag, History, LayoutList, Leaf, Megaphone, Monitor, Plus, Smartphone, Sparkles, X } from 'lucide-react'
import {
  BUTTON_ACTIONS,
  BUTTON_ACTION_LABEL,
  METRICS,
  ORGANIC_TYPE_OPTIONS,
  aqiBand,
  fmtMetric,
  organicApi,
  type MetricKey,
  type OrganicButton,
  type OrganicCard,
  type OrganicPageContent,
  type OrganicPageState,
  type OrganicPageVersion,
  type OrganicTab,
  type WellnessFeature,
} from '@/api/adminOrganic'
import { readAdminSession } from '@/api/admin'
import { listAdminProperties } from '@/api/adminProperties'
import type { Property, PropertyType } from '@/domain/properties'
import { Button } from '@/components/base/button'
import { CareCard, EmptyNote, Field, Pill, Segmented, Switch, Tabs, fmtDateTime, inputClass, selectClass, textareaClass, uid, useToast } from '@/components/care/CareUi'
import {
  DynIcon,
  IconSelect,
  ImageField,
  OrderControls,
  OrganicPageHeader,
  RemoveButton,
  TypeMultiSelect,
  VisibleToggle,
  moveItem,
  useDragSort,
} from '@/components/organic/OrganicBits'
import { cn } from '@/lib/utils'

type Section = 'hero' | 'tabs' | 'why' | 'wellness' | 'monitor' | 'closing'

const SECTIONS: { key: Section; label: string }[] = [
  { key: 'hero', label: 'Hero' },
  { key: 'tabs', label: 'Sub-category tabs' },
  { key: 'why', label: 'Why organic' },
  { key: 'wellness', label: 'Wellness built in' },
  { key: 'monitor', label: 'Home health monitor' },
  { key: 'closing', label: 'Closing banner' },
]

const SECTION_KEY: Record<Section, keyof OrganicPageContent> = {
  hero: 'hero',
  tabs: 'tabs',
  why: 'why',
  wellness: 'wellness',
  monitor: 'monitor',
  closing: 'closing',
}

const LISTED_STATUSES = new Set(['available', 'reserved', 'under_construction'])
const ALL_TYPES = ORGANIC_TYPE_OPTIONS.map((o) => o.key)

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

function validate(d: OrganicPageContent): string[] {
  const out: string[] = []
  if (!d.hero.headline.trim()) out.push('Hero: add a headline.')
  if (!d.hero.primary.label.trim() || !d.hero.secondary.label.trim()) out.push('Hero: both buttons need a label.')
  d.tabs.forEach((t, i) => {
    if (!t.name.trim()) out.push(`Tab ${i + 1}: add a name.`)
    if (!t.isAll && t.visible && t.types.length === 0) out.push(`Tab “${t.name || i + 1}”: pick at least one property type.`)
  })
  if (!d.tabs.some((t) => t.visible)) out.push('Tabs: show at least one tab.')
  if (d.why.cards.some((c) => c.visible && !c.title.trim())) out.push('Why organic: every shown card needs a title.')
  if (d.wellness.features.some((f) => f.visible && !f.title.trim())) out.push('Wellness: every shown feature needs a title.')
  if (d.closing.buttons.some((b) => !b.label.trim())) out.push('Closing banner: both buttons need a label.')
  return out
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export function OrganicPageEditorPage() {
  const [state, setState] = useState<OrganicPageState | null>(null)
  const [d, setD] = useState<OrganicPageContent | null>(null)
  const [params, setParams] = useSearchParams()
  const section = (SECTIONS.some((s) => s.key === params.get('tab')) ? params.get('tab') : 'hero') as Section
  const [props, setProps] = useState<Property[] | null>(null)
  const [preview, setPreview] = useState<{ content: OrganicPageContent; title: string } | null>(null)
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [publishOpen, setPublishOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [toastNode, toast] = useToast()

  useEffect(() => {
    organicApi
      .page()
      .then((s) => {
        setState(s)
        setD(clone(s.draft ?? s.published))
      })
      .catch(() => toast('Could not load the Organic page'))
    const token = readAdminSession()?.accessToken ?? ''
    listAdminProperties(token, { limit: 500 })
      .then((r) => setProps(r.data))
      .catch(() => setProps([]))
  }, [toast])

  const counts = useMemo(() => {
    const listed = (props ?? []).filter((p) => !p.isDeleted && LISTED_STATUSES.has(p.status))
    return (types: PropertyType[]) => (props ? listed.filter((p) => types.includes(p.type)).length : null)
  }, [props])

  if (!d || !state) return <div className="mx-auto h-64 max-w-[1600px] animate-pulse rounded-xl bg-card" />

  const published = state.published
  const changedFromLive = !same(d, published)
  const unsavedDraft = !same(d, state.draft ?? published)
  const errors = validate(d)
  const changedSections = SECTIONS.filter((s) => !same(d[SECTION_KEY[s.key]], published[SECTION_KEY[s.key]]))
  const set = <K extends keyof OrganicPageContent>(k: K, v: OrganicPageContent[K]) => setD({ ...d, [k]: v })

  const saveDraft = async () => {
    setBusy(true)
    try {
      setState(await organicApi.saveDraft(changedFromLive ? d : null))
      toast(changedFromLive ? 'Draft saved' : 'Nothing to save — matches the live page')
    } finally {
      setBusy(false)
    }
  }
  const discard = async () => {
    setD(clone(published))
    if (state.draft) setState(await organicApi.saveDraft(null))
    toast('Changes discarded')
  }
  const publish = async () => {
    setBusy(true)
    try {
      const s = await organicApi.publish(d, note)
      setState(s)
      setD(clone(s.published))
      setPublishOpen(false)
      setNote('')
      toast(`Published version ${s.version}`)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Publish failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      {toastNode}
      <OrganicPageHeader
        title="Organic page"
        tag="new"
        subtitle={
          <>
            Public Organic page on the website and app · version {state.version} published {fmtDateTime(state.publishedAt)} by {state.publishedBy}
          </>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setHistoryOpen(true)}>
              <History className="size-4" /> Version history
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setPreviewDevice('desktop')
                setPreview({ content: d, title: changedFromLive ? 'Preview · unpublished changes' : 'Preview · live version' })
              }}
            >
              <Eye className="size-4" /> Preview
            </Button>
            <Button variant="outline" disabled={!unsavedDraft || busy} onClick={() => void saveDraft()}>
              Save draft
            </Button>
            <Button disabled={!changedFromLive || busy} onClick={() => setPublishOpen(true)}>
              Publish
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {changedFromLive ? (
          <Pill tone="amber">Unpublished changes in {changedSections.map((s) => s.label).join(', ')}</Pill>
        ) : (
          <Pill tone="green">Editor matches the live page</Pill>
        )}
        {state.draft && state.draftSavedAt && <Pill tone="slate">Draft saved {fmtDateTime(state.draftSavedAt)}</Pill>}
        {changedFromLive && (
          <button type="button" className="text-sm font-medium text-slate-600 underline-offset-2 hover:text-red-700 hover:underline" onClick={() => void discard()}>
            Discard changes
          </button>
        )}
      </div>

      <Tabs<Section>
        label="Organic page sections"
        value={section}
        onChange={(k) => setParams({ tab: k }, { replace: true })}
        tabs={SECTIONS.map((s) => ({
          key: s.key,
          label: (
            <span className="inline-flex items-center gap-1.5">
              {s.label}
              {changedSections.some((c) => c.key === s.key) && <span className="size-2 rounded-full bg-amber-500" aria-label="changed" />}
            </span>
          ),
        }))}
      />

      {section === 'hero' && <HeroSection d={d} set={set} />}
      {section === 'tabs' && <TabsSection tabs={d.tabs} onChange={(tabs) => set('tabs', tabs)} counts={counts} />}
      {section === 'why' && (
        <CardsSection
          icon={Leaf}
          title="“Why organic” band"
          heading={d.why.title}
          text={d.why.text}
          onHeading={(title) => set('why', { ...d.why, title })}
          onText={(text) => set('why', { ...d.why, text })}
          items={d.why.cards}
          onItems={(cards) => set('why', { ...d.why, cards: cards as OrganicCard[] })}
          itemNoun="card"
          detailKey="line"
          detailLabel="One line"
          recommended={6}
          newItem={() => ({ id: uid('WC'), icon: 'leaf', title: '', line: '', visible: true })}
        />
      )}
      {section === 'wellness' && (
        <CardsSection
          icon={Sparkles}
          title="“Wellness built in”"
          heading={d.wellness.title}
          text={d.wellness.text}
          onHeading={(title) => set('wellness', { ...d.wellness, title })}
          onText={(text) => set('wellness', { ...d.wellness, text })}
          items={d.wellness.features}
          onItems={(features) => set('wellness', { ...d.wellness, features: features as WellnessFeature[] })}
          itemNoun="feature"
          detailKey="description"
          detailLabel="Description"
          recommended={7}
          newItem={() => ({ id: uid('WF'), icon: 'leaf', title: '', description: '', visible: true })}
        />
      )}
      {section === 'monitor' && <MonitorSection d={d} set={set} />}
      {section === 'closing' && <ClosingSection d={d} set={set} />}

      {preview && (
        <PreviewOverlay title={preview.title} device={previewDevice} onDevice={setPreviewDevice} onClose={() => setPreview(null)}>
          <OrganicPublicPreview content={preview.content} mobile={previewDevice === 'mobile'} counts={counts} />
        </PreviewOverlay>
      )}

      {publishOpen && (
        <Dialog title="Publish the Organic page" onClose={() => setPublishOpen(false)}>
          <p className="text-sm text-slate-700">
            This replaces the live page on the website and app and saves version {state.version + 1} in the history.
          </p>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Changed sections</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {changedSections.map((s) => (
                <li key={s.key}>
                  <Pill tone="amber">{s.label}</Pill>
                </li>
              ))}
            </ul>
          </div>
          {errors.length > 0 && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">
              <p className="font-medium">Fix these before publishing:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          <Field label="What changed? (shown in version history)" htmlFor="pub-note">
            <textarea id="pub-note" rows={2} className={textareaClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. New Farmhouse tab photo" />
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setPublishOpen(false)
                setPreviewDevice('mobile')
                setPreview({ content: d, title: 'Preview · unpublished changes' })
              }}
            >
              <Smartphone className="size-4" /> Check on mobile
            </Button>
            <Button disabled={errors.length > 0 || busy} onClick={() => void publish()}>
              Publish version {state.version + 1}
            </Button>
          </div>
        </Dialog>
      )}

      {historyOpen && (
        <Dialog title="Version history" onClose={() => setHistoryOpen(false)} wide>
          <VersionList
            versions={state.versions}
            current={state.version}
            onPreview={(v) => {
              setPreviewDevice('desktop')
              setPreview({ content: v.content, title: `Preview · version ${v.version}` })
            }}
            onRestore={(v) => {
              setD(clone(v.content))
              setHistoryOpen(false)
              toast(`Version ${v.version} loaded into the editor — publish to make it live`)
            }}
          />
        </Dialog>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Sections                                                                   */
/* -------------------------------------------------------------------------- */

type SetFn = <K extends keyof OrganicPageContent>(k: K, v: OrganicPageContent[K]) => void

function ButtonEditor({ id, label, value, onChange }: { id: string; label: string; value: OrganicButton; onChange: (b: OrganicButton) => void }) {
  return (
    <fieldset className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2">
      <legend className="px-1 text-xs font-semibold text-slate-700">{label}</legend>
      <Field label="Button label" htmlFor={`${id}-l`}>
        <input id={`${id}-l`} maxLength={32} className={inputClass} value={value.label} onChange={(e) => onChange({ ...value, label: e.target.value })} />
      </Field>
      <Field label="What it opens" htmlFor={`${id}-a`}>
        <select id={`${id}-a`} className={selectClass} value={value.action} onChange={(e) => onChange({ ...value, action: e.target.value as OrganicButton['action'] })}>
          {BUTTON_ACTIONS.map((a) => (
            <option key={a.key} value={a.key}>
              {a.label}
            </option>
          ))}
        </select>
      </Field>
    </fieldset>
  )
}

function HeroSection({ d, set }: { d: OrganicPageContent; set: SetFn }) {
  const h = d.hero
  const setH = (p: Partial<OrganicPageContent['hero']>) => set('hero', { ...h, ...p })
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <CareCard icon={Clapperboard} tone="green" title="Hero">
        <ImageField url={h.image} label="Background photo" onPick={(image) => setH({ image })} />
        <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
          <Field label="Badge text" htmlFor="oh-badge" hint={`${h.badge.length}/30`}>
            <input id="oh-badge" maxLength={30} className={inputClass} value={h.badge} onChange={(e) => setH({ badge: e.target.value })} />
          </Field>
          <Field label="Headline" htmlFor="oh-head" hint={`${h.headline.length}/70`}>
            <input id="oh-head" maxLength={70} className={inputClass} value={h.headline} onChange={(e) => setH({ headline: e.target.value })} />
          </Field>
        </div>
        <Field label="Intro text" htmlFor="oh-intro" hint={`${h.intro.length}/200`}>
          <textarea id="oh-intro" rows={3} maxLength={200} className={textareaClass} value={h.intro} onChange={(e) => setH({ intro: e.target.value })} />
        </Field>
        <ButtonEditor id="oh-b1" label="Main button" value={h.primary} onChange={(primary) => setH({ primary })} />
        <ButtonEditor id="oh-b2" label="Second button" value={h.secondary} onChange={(secondary) => setH({ secondary })} />
      </CareCard>
      <div className="space-y-2" aria-label="Hero preview">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Preview</p>
        <HeroPreview content={d} mobile={false} />
        <ul className="space-y-1 text-xs text-slate-600">
          <li>
            “{h.primary.label}” → {BUTTON_ACTION_LABEL[h.primary.action].toLowerCase()}
          </li>
          <li>
            “{h.secondary.label}” → {BUTTON_ACTION_LABEL[h.secondary.action].toLowerCase()}
          </li>
        </ul>
      </div>
    </div>
  )
}

function TabsSection({ tabs, onChange, counts }: { tabs: OrganicTab[]; onChange: (t: OrganicTab[]) => void; counts: (types: PropertyType[]) => number | null }) {
  const { rowProps, overIdx, dragIdx } = useDragSort(tabs, onChange)
  const patch = (id: string, p: Partial<OrganicTab>) => onChange(tabs.map((t) => (t.id === id ? { ...t, ...p } : t)))
  const shown = tabs.filter((t) => t.visible).length
  return (
    <CareCard
      icon={LayoutList}
      tone="green"
      title={`Sub-category tabs · ${tabs.length}`}
      subtitle={`${shown} shown on the Organic page · drag rows or use the arrows to reorder`}
      actions={
        <Button size="sm" variant="outline" onClick={() => onChange([...tabs, { id: uid('OT'), name: 'New tab', image: '', types: [], visible: false }])}>
          <Plus className="size-4" /> Add tab
        </Button>
      }
      bodyClassName="p-0"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] text-sm">
          <thead className="bg-muted text-left text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th className="w-36 px-4 py-2.5 font-medium">Order</th>
              <th className="px-4 py-2.5 font-medium">Name</th>
              <th className="w-28 px-4 py-2.5 font-medium">Photo</th>
              <th className="w-64 px-4 py-2.5 font-medium">Property types included</th>
              <th className="w-28 px-4 py-2.5 font-medium">Visible</th>
              <th className="w-28 px-4 py-2.5 text-right font-medium">Listings</th>
              <th className="w-12 px-2 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {tabs.map((t, i) => {
              const n = counts(t.isAll ? ALL_TYPES : t.types)
              return (
                <tr
                  key={t.id}
                  {...rowProps(i)}
                  className={cn('border-t border-border align-middle', !t.visible && 'bg-muted/40', overIdx === i && dragIdx !== i && 'outline outline-2 -outline-offset-2 outline-primary', dragIdx === i && 'opacity-50')}
                >
                  <td className="px-4 py-2">
                    <OrderControls index={i} count={tabs.length} label={t.name || 'tab'} onMove={(to) => onChange(moveItem(tabs, i, to))} />
                  </td>
                  <td className="px-4 py-2">
                    <label htmlFor={`ot-n-${t.id}`} className="sr-only">
                      Tab name
                    </label>
                    <input id={`ot-n-${t.id}`} maxLength={24} className={cn(inputClass, 'w-44')} value={t.name} onChange={(e) => patch(t.id, { name: e.target.value })} />
                  </td>
                  <td className="px-4 py-2">
                    <ImageField compact url={t.image} label={`${t.name || 'tab'} photo`} onPick={(image) => patch(t.id, { image })} />
                  </td>
                  <td className="px-4 py-2">
                    {t.isAll ? (
                      <span className="inline-flex h-9 items-center rounded-lg bg-muted px-3 text-sm text-slate-700">All types (fixed)</span>
                    ) : (
                      <TypeMultiSelect label={`${t.name} property types`} value={t.types} onChange={(types) => patch(t.id, { types })} />
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <VisibleToggle visible={t.visible} label={`${t.name} tab`} onChange={(visible) => patch(t.id, { visible })} />
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {n == null ? <span className="inline-block h-4 w-8 animate-pulse rounded bg-muted" /> : <span className={cn('font-semibold', n === 0 && 'text-red-700')}>{n}</span>}
                  </td>
                  <td className="px-2 py-2 text-right">
                    <RemoveButton label={`${t.name} tab`} disabled={t.isAll} onClick={() => onChange(tabs.filter((x) => x.id !== t.id))} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t border-border px-5 py-3 text-xs text-slate-600">
        Listing count is worked out from the selected types: live listings that are available, reserved or under construction. “All” always includes every type and can’t be removed.
      </p>
    </CareCard>
  )
}

type ListItem = { id: string; icon: string; title: string; visible: boolean; line?: string; description?: string }

function CardsSection({
  icon,
  title,
  heading,
  text,
  onHeading,
  onText,
  items,
  onItems,
  itemNoun,
  detailKey,
  detailLabel,
  recommended,
  newItem,
}: {
  icon: typeof Leaf
  title: string
  heading: string
  text: string
  onHeading: (v: string) => void
  onText: (v: string) => void
  items: ListItem[]
  onItems: (items: ListItem[]) => void
  itemNoun: string
  detailKey: 'line' | 'description'
  detailLabel: string
  recommended: number
  newItem: () => ListItem
}) {
  const { rowProps, overIdx, dragIdx } = useDragSort(items, onItems)
  const patch = (id: string, p: Partial<ListItem>) => onItems(items.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const shown = items.filter((x) => x.visible).length
  return (
    <div className="space-y-6">
      <CareCard icon={icon} tone="green" title={title}>
        <div className="grid gap-3 lg:grid-cols-[320px_1fr]">
          <Field label="Title" htmlFor={`${itemNoun}-h`}>
            <input id={`${itemNoun}-h`} maxLength={50} className={inputClass} value={heading} onChange={(e) => onHeading(e.target.value)} />
          </Field>
          <Field label="Text" htmlFor={`${itemNoun}-t`} hint={`${text.length}/220`}>
            <textarea id={`${itemNoun}-t`} rows={2} maxLength={220} className={textareaClass} value={text} onChange={(e) => onText(e.target.value)} />
          </Field>
        </div>
      </CareCard>
      <CareCard
        icon={icon}
        tone="green"
        title={`${itemNoun === 'card' ? 'Cards' : 'Features'} · ${shown} shown`}
        subtitle={shown === recommended ? `${recommended} shown, as designed` : `Designed for ${recommended} — ${shown} shown now`}
        actions={
          <Button size="sm" variant="outline" onClick={() => onItems([...items, newItem()])}>
            <Plus className="size-4" /> Add {itemNoun}
          </Button>
        }
        bodyClassName="p-0"
      >
        {items.length === 0 ? (
          <div className="p-5">
            <EmptyNote>No {itemNoun}s yet.</EmptyNote>
          </div>
        ) : (
          <ul>
            {items.map((x, i) => (
              <li
                key={x.id}
                {...rowProps(i)}
                className={cn(
                  'grid items-start gap-3 border-t border-border px-5 py-3 first:border-t-0 lg:grid-cols-[140px_200px_220px_minmax(0,1fr)_auto]',
                  !x.visible && 'bg-muted/40',
                  overIdx === i && dragIdx !== i && 'outline outline-2 -outline-offset-2 outline-primary',
                  dragIdx === i && 'opacity-50',
                )}
              >
                <div className="pt-1.5">
                  <OrderControls index={i} count={items.length} label={x.title || itemNoun} onMove={(to) => onItems(moveItem(items, i, to))} />
                </div>
                <IconSelect id={`${x.id}-icon`} label={`${x.title || itemNoun} icon`} value={x.icon} onChange={(icon) => patch(x.id, { icon })} />
                <div>
                  <label htmlFor={`${x.id}-title`} className="sr-only">
                    {itemNoun} title
                  </label>
                  <input id={`${x.id}-title`} maxLength={40} placeholder="Title" className={inputClass} value={x.title} onChange={(e) => patch(x.id, { title: e.target.value })} />
                </div>
                <div>
                  <label htmlFor={`${x.id}-detail`} className="sr-only">
                    {detailLabel}
                  </label>
                  {detailKey === 'line' ? (
                    <input id={`${x.id}-detail`} maxLength={90} placeholder={detailLabel} className={inputClass} value={x.line ?? ''} onChange={(e) => patch(x.id, { line: e.target.value })} />
                  ) : (
                    <textarea id={`${x.id}-detail`} rows={2} maxLength={140} placeholder={detailLabel} className={textareaClass} value={x.description ?? ''} onChange={(e) => patch(x.id, { description: e.target.value })} />
                  )}
                </div>
                <div className="flex items-center gap-1 pt-0.5">
                  <VisibleToggle visible={x.visible} label={x.title || itemNoun} onChange={(visible) => patch(x.id, { visible })} />
                  <RemoveButton label={x.title || itemNoun} onClick={() => onItems(items.filter((y) => y.id !== x.id))} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CareCard>
    </div>
  )
}

function MonitorSection({ d, set }: { d: OrganicPageContent; set: SetFn }) {
  const m = d.monitor
  const setM = (p: Partial<OrganicPageContent['monitor']>) => set('monitor', { ...m, ...p })
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <CareCard icon={Activity} tone="green" title="Home health monitor card">
        <Switch id="om-sample" checked={m.showSample} onChange={(showSample) => setM({ showSample })} label="Show sample readings" description="Visitors see example values so they know what the monitor shows. Turn off to show the card without numbers." />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Card title" htmlFor="om-title">
            <input id="om-title" maxLength={40} className={inputClass} value={m.title} onChange={(e) => setM({ title: e.target.value })} />
          </Field>
          <Field label="“Sample reading” label text" htmlFor="om-label">
            <input id="om-label" maxLength={30} className={inputClass} value={m.label} onChange={(e) => setM({ label: e.target.value })} />
          </Field>
        </div>
        <fieldset disabled={!m.showSample} className="space-y-2 disabled:opacity-60">
          <legend className="text-xs font-semibold uppercase tracking-wide text-slate-600">Sample values</legend>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {METRICS.map((x) => (
              <Field key={x.key} label={`${x.short}${x.unit ? ` (${x.unit})` : ''}`} htmlFor={`om-v-${x.key}`}>
                <input
                  id={`om-v-${x.key}`}
                  type="number"
                  step={x.decimals ? 0.1 : 1}
                  className={cn(inputClass, 'text-right tabular-nums')}
                  value={m.values[x.key]}
                  onChange={(e) => setM({ values: { ...m.values, [x.key]: Number(e.target.value) } })}
                />
              </Field>
            ))}
          </div>
        </fieldset>
      </CareCard>
      <div className="space-y-2" aria-label="Card preview">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Preview</p>
        <MonitorCardPreview content={d} />
      </div>
    </div>
  )
}

function ClosingSection({ d, set }: { d: OrganicPageContent; set: SetFn }) {
  const c = d.closing
  const setC = (p: Partial<OrganicPageContent['closing']>) => set('closing', { ...c, ...p })
  const setB = (i: 0 | 1, b: OrganicButton) => setC({ buttons: (i === 0 ? [b, c.buttons[1]] : [c.buttons[0], b]) as [OrganicButton, OrganicButton] })
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <CareCard icon={Megaphone} tone="green" title="Closing banner">
        <Field label="Title" htmlFor="oc-title" hint={`${c.title.length}/60`}>
          <input id="oc-title" maxLength={60} className={inputClass} value={c.title} onChange={(e) => setC({ title: e.target.value })} />
        </Field>
        <Field label="Text" htmlFor="oc-text" hint={`${c.text.length}/180`}>
          <textarea id="oc-text" rows={3} maxLength={180} className={textareaClass} value={c.text} onChange={(e) => setC({ text: e.target.value })} />
        </Field>
        <ButtonEditor id="oc-b1" label="First button" value={c.buttons[0]} onChange={(b) => setB(0, b)} />
        <ButtonEditor id="oc-b2" label="Second button" value={c.buttons[1]} onChange={(b) => setB(1, b)} />
      </CareCard>
      <div className="space-y-2" aria-label="Banner preview">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Preview</p>
        <ClosingPreview content={d} mobile={false} />
      </div>
    </div>
  )
}

function VersionList({
  versions,
  current,
  onPreview,
  onRestore,
}: {
  versions: OrganicPageVersion[]
  current: number
  onPreview: (v: OrganicPageVersion) => void
  onRestore: (v: OrganicPageVersion) => void
}) {
  return (
    <ol className="divide-y divide-border rounded-lg border border-border">
      {versions.map((v) => (
        <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 font-medium">
              Version {v.version}
              {v.version === current && <Pill tone="green">Live</Pill>}
            </p>
            <p className="text-sm text-slate-700">{v.note}</p>
            <p className="text-xs text-slate-600">
              {fmtDateTime(v.at)} · {v.by}
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => onPreview(v)}>
              Preview
            </Button>
            {v.version !== current && (
              <Button size="sm" variant="outline" onClick={() => onRestore(v)}>
                Restore
              </Button>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}

/* -------------------------------------------------------------------------- */
/* Overlays                                                                   */
/* -------------------------------------------------------------------------- */

function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <button type="button" aria-label="Close dialog" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className={cn('relative max-h-[90vh] w-full overflow-y-auto rounded-xl border border-border bg-card shadow-xl', wide ? 'max-w-2xl' : 'max-w-lg')}>
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h3 className="font-semibold">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-slate-600 hover:bg-muted">
            <X className="size-4" />
          </button>
        </div>
        <div className="space-y-4 p-5">{children}</div>
      </div>
    </div>
  )
}

function PreviewOverlay({
  title,
  device,
  onDevice,
  onClose,
  children,
}: {
  title: string
  device: 'desktop' | 'mobile'
  onDevice: (d: 'desktop' | 'mobile') => void
  onClose: () => void
  children: React.ReactNode
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[90] flex flex-col bg-slate-900/95">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
        <p className="font-semibold">{title}</p>
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-white p-0.5">
            <Segmented<'desktop' | 'mobile'>
              label="Preview device"
              size="sm"
              value={device}
              onChange={onDevice}
              options={[
                { key: 'desktop', label: <span className="inline-flex items-center gap-1"><Monitor className="size-3.5" aria-hidden="true" /> Desktop</span> },
                { key: 'mobile', label: <span className="inline-flex items-center gap-1"><Smartphone className="size-3.5" aria-hidden="true" /> Mobile</span> },
              ]}
            />
          </div>
          <button type="button" onClick={onClose} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm text-white hover:bg-white/10">
            <X className="size-4" /> Close
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-auto p-4 md:p-8">
        <div className={cn('mx-auto overflow-hidden bg-white shadow-2xl', device === 'mobile' ? 'w-[390px] max-w-full rounded-[2rem] border-[10px] border-slate-800' : 'w-full max-w-[1200px] rounded-xl')}>{children}</div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Public page preview                                                        */
/* -------------------------------------------------------------------------- */

function HeroPreview({ content, mobile }: { content: OrganicPageContent; mobile: boolean }) {
  const h = content.hero
  return (
    <div className={cn('relative overflow-hidden bg-green-900', mobile ? 'min-h-[420px]' : 'rounded-2xl', !mobile && 'aspect-[16/9]')}>
      {h.image && <img src={h.image} alt="" className="absolute inset-0 size-full object-cover" />}
      <div className={cn('relative flex h-full flex-col justify-end gap-3 bg-gradient-to-t from-black/75 via-black/30 to-transparent', mobile ? 'min-h-[420px] p-5' : 'p-8')}>
        {h.badge && <span className="w-fit rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-green-900">{h.badge}</span>}
        <p className={cn('max-w-xl font-bold leading-tight text-white', mobile ? 'text-2xl' : 'text-4xl')}>{h.headline}</p>
        <p className={cn('max-w-xl text-white/90', mobile ? 'text-sm' : 'text-base')}>{h.intro}</p>
        <div className={cn('flex gap-2', mobile ? 'flex-col' : 'flex-wrap')}>
          <span className="rounded-lg bg-green-600 px-4 py-2 text-center text-sm font-semibold text-white">{h.primary.label}</span>
          <span className="rounded-lg border border-white/80 px-4 py-2 text-center text-sm font-semibold text-white">{h.secondary.label}</span>
        </div>
      </div>
    </div>
  )
}

function MonitorCardPreview({ content }: { content: OrganicPageContent }) {
  const m = content.monitor
  const band = aqiBand(m.values.aqi)
  const keys: MetricKey[] = ['pm25', 'co2', 'humidity', 'temperature', 'tds', 'ph', 'hardness']
  return (
    <div className="rounded-2xl border border-green-200 bg-white p-5 text-slate-900 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="inline-flex items-center gap-2 font-semibold">
          <Activity className="size-4 text-green-700" aria-hidden="true" /> {m.title}
        </p>
        {m.showSample && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{m.label}</span>}
      </div>
      {m.showSample ? (
        <>
          <div className="mt-4 flex items-center gap-3">
            <span className="flex size-14 items-center justify-center rounded-full text-lg font-bold" style={{ background: band?.color, color: band?.text }}>
              {m.values.aqi}
            </span>
            <div>
              <p className="text-sm font-semibold">Indoor AQI · {band?.label}</p>
              <p className="text-xs text-slate-600">Air & water readings from home sensors</p>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {keys.map((k) => (
              <div key={k} className="rounded-lg bg-slate-50 px-2.5 py-2">
                <dt className="flex items-center gap-1 text-[11px] text-slate-600">
                  {METRICS.find((x) => x.key === k)?.kind === 'water' ? <Droplets className="size-3" aria-hidden="true" /> : null}
                  {METRICS.find((x) => x.key === k)?.short}
                </dt>
                <dd className="text-sm font-semibold tabular-nums">{fmtMetric(k, m.values[k])}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p className="mt-4 rounded-lg bg-slate-50 px-3 py-6 text-center text-sm text-slate-600">Live air and water readings appear here once sensors are installed in your home.</p>
      )}
    </div>
  )
}

function ClosingPreview({ content, mobile }: { content: OrganicPageContent; mobile: boolean }) {
  const c = content.closing
  return (
    <div className={cn('bg-gradient-to-br from-green-800 to-emerald-700 text-white', mobile ? 'p-6' : 'rounded-2xl p-8')}>
      <p className={cn('font-bold', mobile ? 'text-xl' : 'text-2xl')}>{c.title}</p>
      <p className="mt-2 max-w-2xl text-sm text-white/90">{c.text}</p>
      <div className={cn('mt-4 flex gap-2', mobile ? 'flex-col' : 'flex-wrap')}>
        <span className="rounded-lg bg-white px-4 py-2 text-center text-sm font-semibold text-green-900">{c.buttons[0].label}</span>
        <span className="rounded-lg border border-white/80 px-4 py-2 text-center text-sm font-semibold">{c.buttons[1].label}</span>
      </div>
    </div>
  )
}

export function OrganicPublicPreview({ content, mobile, counts }: { content: OrganicPageContent; mobile: boolean; counts: (types: PropertyType[]) => number | null }) {
  const tabs = content.tabs.filter((t) => t.visible)
  const [active, setActive] = useState(tabs[0]?.id ?? '')
  const activeTab = tabs.find((t) => t.id === active) ?? tabs[0]
  const cards = content.why.cards.filter((c) => c.visible)
  const features = content.wellness.features.filter((f) => f.visible)
  const pad = mobile ? 'px-5' : 'px-10'
  return (
    <div className="text-slate-900">
      <HeroPreview content={content} mobile={mobile} />
      <section className={cn(pad, 'py-8')} aria-label="Listings">
        <div className="flex gap-2 overflow-x-auto pb-2">
          {tabs.map((t) => {
            const n = counts(t.isAll ? ALL_TYPES : t.types)
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActive(t.id)}
                className={cn('flex shrink-0 items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm font-medium', activeTab?.id === t.id ? 'border-green-700 bg-green-700 text-white' : 'border-slate-200 bg-white text-slate-800')}
              >
                <span className="size-7 overflow-hidden rounded-full bg-green-100">{t.image && <img src={t.image} alt="" className="size-full object-cover" />}</span>
                {t.name}
                {n != null && <span className={cn('text-xs', activeTab?.id === t.id ? 'text-white/80' : 'text-slate-500')}>{n}</span>}
              </button>
            )
          })}
        </div>
        <div className={cn('mt-4 grid gap-4', mobile ? 'grid-cols-1' : 'grid-cols-3')}>
          {Array.from({ length: mobile ? 2 : 3 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-xl border border-slate-200">
              <div className="aspect-[4/3] bg-gradient-to-br from-green-100 to-emerald-50" />
              <div className="space-y-1.5 p-3">
                <div className="h-3 w-3/4 rounded bg-slate-200" />
                <div className="h-3 w-1/2 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {activeTab ? `${activeTab.name}: ${activeTab.isAll ? 'all types' : activeTab.types.map((t) => ORGANIC_TYPE_OPTIONS.find((o) => o.key === t)?.label).join(', ')}` : 'No tabs shown'}
        </p>
      </section>
      <section className={cn(pad, 'bg-green-50 py-10')}>
        <p className={cn('font-bold', mobile ? 'text-xl' : 'text-3xl')}>{content.why.title}</p>
        <p className="mt-2 max-w-2xl text-sm text-slate-700">{content.why.text}</p>
        <div className={cn('mt-6 grid gap-3', mobile ? 'grid-cols-1' : 'grid-cols-3')}>
          {cards.map((c) => (
            <div key={c.id} className="flex gap-3 rounded-xl bg-white p-4 shadow-sm">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-green-100 text-green-800">
                <DynIcon name={c.icon} className="size-5" />
              </span>
              <div>
                <p className="font-semibold">{c.title}</p>
                <p className="text-sm text-slate-600">{c.line}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className={cn(pad, 'py-10')}>
        <p className={cn('font-bold', mobile ? 'text-xl' : 'text-3xl')}>{content.wellness.title}</p>
        <p className="mt-2 max-w-2xl text-sm text-slate-700">{content.wellness.text}</p>
        <div className={cn('mt-6 grid items-start gap-6', mobile ? 'grid-cols-1' : 'grid-cols-[minmax(0,1fr)_380px]')}>
          <div className={cn('grid gap-4', mobile ? 'grid-cols-1' : 'grid-cols-2')}>
            {features.map((f) => (
              <div key={f.id} className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-green-700 text-white">
                  <DynIcon name={f.icon} className="size-4" />
                </span>
                <div>
                  <p className="font-semibold">{f.title}</p>
                  <p className="text-sm text-slate-600">{f.description}</p>
                </div>
              </div>
            ))}
          </div>
          <MonitorCardPreview content={content} />
        </div>
      </section>
      <section className={cn(!mobile && 'px-10 pb-10')}>
        <ClosingPreview content={content} mobile={mobile} />
      </section>
      <p className="flex items-center justify-center gap-1 border-t border-slate-100 py-3 text-xs text-slate-500">
        <Flag className="size-3" aria-hidden="true" /> Preview only — buttons are not clickable here
      </p>
    </div>
  )
}
