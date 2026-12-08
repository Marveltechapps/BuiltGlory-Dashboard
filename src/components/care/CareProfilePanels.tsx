import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Globe2, HeartHandshake, ImagePlus, Images, Lock, RefreshCw, Sparkles, Star, Tag, Trash2 } from 'lucide-react'
import {
  LISTING_STATUS_LABELS,
  aiSampleCount,
  type GalleryPhoto,
  type ListingStatus,
  type PropertyCare,
  type PropertyGallery,
  type UserCare,
} from '@/api/adminCare'
import { cn } from '@/lib/utils'
import { COUNTRIES } from './EnquirySellPanels'
import { CareCard, Field, Pill, Segmented, Switch, filesToDataUrls, inputClass, selectClass, uid, useToast } from './CareUi'
import { useCareRecord, useStaff } from './careStore'

/* -------------------------------------------------------------------------- */
/* Properties › status, flags, senior access note, admin-only lister          */
/* -------------------------------------------------------------------------- */

export function PropertyListingPanel({ propertyId, isUpcoming, isNegotiable }: { propertyId: string; isUpcoming?: boolean; isNegotiable?: boolean }) {
  const { record: care, save, ready } = useCareRecord<PropertyCare>('properties', propertyId)
  if (!ready) return null
  const status: ListingStatus = care.listingStatus ?? (isUpcoming ? 'upcoming' : 'for_sale')
  const lister = care.lister ?? { name: '', type: 'owner' as const, phone: '', note: '' }

  return (
    <CareCard icon={Tag} tone="blue" title="Listing details" subtitle="Status and flags shown on the website and app">
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-slate-600">Status</p>
        <Segmented<ListingStatus>
          label="Listing status"
          value={status}
          onChange={(listingStatus) => void save({ listingStatus })}
          options={(Object.keys(LISTING_STATUS_LABELS) as ListingStatus[]).map((k) => ({ key: k, label: LISTING_STATUS_LABELS[k] }))}
        />
      </div>
      <Switch id={`vf-${propertyId}`} checked={care.verified ?? false} onChange={(verified) => void save({ verified })} label="Verified" description="Shows the Verified badge." />
      <Switch id={`ng-${propertyId}`} checked={care.negotiable ?? Boolean(isNegotiable)} onChange={(negotiable) => void save({ negotiable })} label="Negotiable" description="Shows “Price negotiable”." />
      <Switch
        id={`sf-${propertyId}`}
        checked={Boolean(care.seniorFriendly)}
        onChange={(seniorFriendly) => void save({ seniorFriendly })}
        label={
          <span className="inline-flex items-center gap-1.5">
            <HeartHandshake className="size-4 text-purple-700" aria-hidden="true" /> Senior-friendly
          </span>
        }
        description="Appears in the Senior Citizen category."
      />
      {care.seniorFriendly && (
        <Field label="Access note" htmlFor={`an-${propertyId}`} hint="Shown on cards, e.g. “Lift · hospital 1.2 km”.">
          <input id={`an-${propertyId}`} className={inputClass} value={care.accessNote ?? ''} placeholder="Lift · hospital 1.2 km" maxLength={60} onChange={(e) => void save({ accessNote: e.target.value })} />
        </Field>
      )}

      <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/60 p-4">
        <p className="flex items-center gap-2 text-sm font-medium text-amber-950">
          <Lock className="size-4" aria-hidden="true" /> Original lister · admin only
        </p>
        <p className="text-xs text-amber-900">The public site always says “Listed by Builtglory”.</p>
        <div className="grid gap-3 @md:grid-cols-[1fr_140px]">
          <Field label="Seller or builder" htmlFor={`ls-n-${propertyId}`}>
            <input id={`ls-n-${propertyId}`} className={inputClass} value={lister.name} onChange={(e) => void save({ lister: { ...lister, name: e.target.value } })} />
          </Field>
          <Field label="Type" htmlFor={`ls-t-${propertyId}`}>
            <select id={`ls-t-${propertyId}`} className={selectClass} value={lister.type} onChange={(e) => void save({ lister: { ...lister, type: e.target.value as typeof lister.type } })}>
              <option value="owner">Owner</option>
              <option value="builder">Builder</option>
              <option value="developer">Developer</option>
              <option value="agent">Agent</option>
            </select>
          </Field>
        </div>
        <Field label="Contact" htmlFor={`ls-p-${propertyId}`}>
          <input id={`ls-p-${propertyId}`} className={inputClass} value={lister.phone} onChange={(e) => void save({ lister: { ...lister, phone: e.target.value } })} />
        </Field>
      </div>
    </CareCard>
  )
}

/* -------------------------------------------------------------------------- */
/* Properties › photo gallery (cover, exterior, interior)                     */
/* -------------------------------------------------------------------------- */

type Section = 'exterior' | 'interior'

function PhotoTile({
  photo,
  label,
  onReplace,
  onRemove,
  onMove,
  onMakeCover,
  canLeft,
  canRight,
  large,
}: {
  photo: GalleryPhoto
  label: string
  onReplace: () => void
  onRemove?: () => void
  onMove?: (dir: -1 | 1) => void
  onMakeCover?: () => void
  canLeft?: boolean
  canRight?: boolean
  large?: boolean
}) {
  return (
    <figure className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className={cn('relative bg-muted', large ? 'aspect-[16/9]' : 'aspect-[4/3]')}>
        <img src={photo.url} alt={label} className="size-full object-cover" />
        {photo.aiSample && (
          <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-400 px-1.5 py-0.5 text-[11px] font-semibold text-amber-950">
            <Sparkles className="size-3" aria-hidden="true" /> AI sample
          </span>
        )}
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-1 px-2 py-1.5">
        <span className="min-w-0 truncate text-xs font-medium text-slate-700" title={photo.name}>
          {label}
        </span>
        <span className="flex shrink-0 gap-1">
          {onMove && (
            <>
              <button type="button" aria-label={`Move ${label} left`} title="Move left" disabled={!canLeft} onClick={() => onMove(-1)} className="rounded-md border border-border bg-card p-1.5 text-slate-700 hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-border disabled:hover:text-slate-700">
                <ArrowLeft className="size-3.5" />
              </button>
              <button type="button" aria-label={`Move ${label} right`} title="Move right" disabled={!canRight} onClick={() => onMove(1)} className="rounded-md border border-border bg-card p-1.5 text-slate-700 hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-border disabled:hover:text-slate-700">
                <ArrowRight className="size-3.5" />
              </button>
            </>
          )}
          {onMakeCover && (
            <button type="button" aria-label={`Make ${label} the cover`} title="Make cover" onClick={onMakeCover} className="rounded-md border border-border bg-card p-1.5 text-slate-700 hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-border disabled:hover:text-slate-700">
              <Star className="size-3.5" />
            </button>
          )}
          <button type="button" aria-label={`Replace ${label}`} title="Replace" onClick={onReplace} className="rounded-md border border-border bg-card p-1.5 text-slate-700 hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-border disabled:hover:text-slate-700">
            <RefreshCw className="size-3.5" />
          </button>
          {onRemove && (
            <button type="button" aria-label={`Remove ${label}`} title="Remove" onClick={onRemove} className="rounded-md border border-border bg-card p-1.5 text-red-700 hover:border-red-300">
              <Trash2 className="size-3.5" />
            </button>
          )}
        </span>
      </figcaption>
    </figure>
  )
}

export function PropertyGalleryPanel({ propertyId, fallbackPhotos }: { propertyId: string; fallbackPhotos?: string[] }) {
  const { record: care, save, ready } = useCareRecord<PropertyCare>('properties', propertyId)
  const fileRef = useRef<HTMLInputElement>(null)
  const [target, setTarget] = useState<{ section: 'cover' | Section; index: number; mode: 'replace' | 'add' } | null>(null)
  const [toastNode, toast] = useToast()
  if (!ready) return null
  const g: PropertyGallery = care.gallery ?? {
    cover: fallbackPhotos?.[0] ? { id: 'c0', url: fallbackPhotos[0], name: 'cover', aiSample: true } : null,
    exterior: (fallbackPhotos ?? []).slice(1, 3).map((u, i) => ({ id: `e${i}`, url: u, name: `exterior-${i + 1}`, aiSample: true })),
    interior: (fallbackPhotos ?? []).slice(3).map((u, i) => ({ id: `i${i}`, url: u, name: `interior-${i + 1}`, aiSample: true })),
  }
  const ai = aiSampleCount(g)
  const total = (g.cover ? 1 : 0) + g.exterior.length + g.interior.length
  const saveG = (next: PropertyGallery, msg?: string) => {
    void save({ gallery: next })
    if (msg) toast(msg)
  }
  const pick = (section: 'cover' | Section, index: number, mode: 'replace' | 'add') => {
    setTarget({ section, index, mode })
    fileRef.current?.click()
  }
  const move = (section: Section, i: number, dir: -1 | 1) => {
    const list = [...g[section]]
    ;[list[i], list[i + dir]] = [list[i + dir]!, list[i]!]
    saveG({ ...g, [section]: list })
  }

  return (
    <CareCard
      icon={Images}
      tone="teal"
      title="Photo gallery"
      subtitle={`${total} photos · cover, exterior and interior`}
      actions={ai > 0 ? <Pill tone="amber" icon={Sparkles}>{ai} AI sample{ai > 1 ? 's' : ''} to replace</Pill> : <Pill tone="green">All real photos</Pill>}
    >
      {toastNode}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        aria-label="Choose photos"
        onChange={async (e) => {
          const files = e.target.files
          if (!files?.length || !target) return
          const urls = await filesToDataUrls(files, 1200)
          const made = urls.map((url, i) => ({ id: uid('P'), url, name: files[i]?.name ?? 'photo.jpg', aiSample: false }))
          if (target.section === 'cover') saveG({ ...g, cover: made[0]! }, 'Cover photo replaced')
          else if (target.mode === 'add') saveG({ ...g, [target.section]: [...g[target.section], ...made] }, `${made.length} photo(s) added`)
          else saveG({ ...g, [target.section]: g[target.section].map((p, i) => (i === target.index ? made[0] : p)) }, 'Photo replaced')
          e.target.value = ''
          setTarget(null)
        }}
      />
      {ai > 0 && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Photos marked <strong>AI sample</strong> were generated for the demo listing. Replace each one with a real photo before publishing.
        </p>
      )}
      <div className="space-y-5">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Cover photo</p>
          <div className="max-w-md">
          {g.cover ? (
            <PhotoTile photo={g.cover} label="Cover" large onReplace={() => pick('cover', 0, 'replace')} />
          ) : (
            <button type="button" onClick={() => pick('cover', 0, 'replace')} className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-border text-sm text-slate-600 hover:border-primary hover:text-primary">
              <ImagePlus className="size-6" aria-hidden="true" /> Add cover photo
            </button>
          )}
          </div>
        </div>
        <div className="space-y-5">
          {(['exterior', 'interior'] as Section[]).map((section) => (
            <div key={section} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {section === 'exterior' ? 'Exterior' : 'Interior'} · {g[section].length}
                </p>
                <button type="button" onClick={() => pick(section, -1, 'add')} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                  <ImagePlus className="size-3.5" aria-hidden="true" /> Add
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 @md:grid-cols-3 @2xl:grid-cols-4">
                {g[section].map((p, i) => (
                  <PhotoTile
                    key={p.id}
                    photo={p}
                    label={`${section === 'exterior' ? 'Exterior' : 'Interior'} ${i + 1}`}
                    canLeft={i > 0}
                    canRight={i < g[section].length - 1}
                    onMove={(dir) => move(section, i, dir)}
                    onReplace={() => pick(section, i, 'replace')}
                    onRemove={() => saveG({ ...g, [section]: g[section].filter((_, j) => j !== i) }, 'Photo removed')}
                    onMakeCover={() => saveG({ ...g, cover: p, [section]: g.cover ? g[section].map((x, j) => (j === i ? g.cover! : x)) : g[section].filter((_, j) => j !== i) }, 'Cover updated')}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </CareCard>
  )
}

/* -------------------------------------------------------------------------- */
/* Users › signup role, NRI, country, senior tag, advisor / RM                 */
/* -------------------------------------------------------------------------- */

export function UserCarePanel({ userId, userType, country }: { userId: string; userType?: string; country?: string }) {
  const { record: care, save, ready } = useCareRecord<UserCare>('users', userId)
  const people = useStaff(['senior_advisor', 'nri_rm', 'advisor'])
  if (!ready) return null
  const isNri = care.nri ?? (userType === 'nri' || userType === 'pio')
  const role = care.signupRole ?? (isNri ? 'nri' : 'buyer')
  const countryValue = care.country ?? country ?? ''

  return (
    <CareCard icon={Tag} tone="purple" title="Role & tags" subtitle="Set at signup in the app">
      <Field label="Role chosen at signup" htmlFor={`sr-${userId}`}>
        <select
          id={`sr-${userId}`}
          className={selectClass}
          value={role}
          onChange={(e) => {
            const signupRole = e.target.value as UserCare['signupRole']
            void save({ signupRole, nri: signupRole === 'nri' ? true : care.nri })
          }}
        >
          <option value="buyer">Buyer</option>
          <option value="seller">Seller</option>
          <option value="nri">NRI</option>
        </select>
      </Field>
      <Switch
        id={`ut-n-${userId}`}
        checked={isNri}
        onChange={(nri) => void save({ nri, country: nri ? countryValue || 'United Arab Emirates' : care.country })}
        label={
          <span className="inline-flex items-center gap-1.5">
            <Globe2 className="size-4 text-blue-700" aria-hidden="true" /> NRI
          </span>
        }
      />
      {isNri && (
        <Field label="Country of residence" htmlFor={`ut-c-${userId}`}>
          <select id={`ut-c-${userId}`} className={selectClass} value={countryValue} onChange={(e) => void save({ country: e.target.value })}>
            <option value="">Select country</option>
            {[...new Set([countryValue, ...COUNTRIES.map((c) => c.name)].filter(Boolean))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
      )}
      <Switch
        id={`ut-s-${userId}`}
        checked={Boolean(care.senior)}
        onChange={(senior) => void save({ senior })}
        label={
          <span className="inline-flex items-center gap-1.5">
            <HeartHandshake className="size-4 text-purple-700" aria-hidden="true" /> Senior citizen
          </span>
        }
      />
      {(care.senior || isNri) && (
        <Field label={isNri ? 'Relationship Manager / advisor' : 'Senior advisor'} htmlFor={`ut-a-${userId}`}>
          <select id={`ut-a-${userId}`} className={selectClass} value={care.advisorId ?? ''} onChange={(e) => void save({ advisorId: e.target.value || null })}>
            <option value="">Not assigned</option>
            {people
              .filter((p) => (isNri ? true : p.role !== 'nri_rm'))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.role === 'nri_rm' ? 'Relationship Manager' : p.role === 'senior_advisor' ? 'Senior advisor' : 'Advisor'}
                </option>
              ))}
          </select>
        </Field>
      )}
      {isNri && (
        <Link to="/admin/nri/contracts" className="inline-block text-sm font-medium text-primary hover:underline">
          View maintenance contracts →
        </Link>
      )}
    </CareCard>
  )
}

/* -------------------------------------------------------------------------- */
/* Small chips for list rows                                                  */
/* -------------------------------------------------------------------------- */

export function UserCareTags({ userId }: { userId: string; compact?: boolean }) {
  const { record: care } = useCareRecord<UserCare>('users', userId)
  if (!care.senior && !care.nri) return null
  return (
    <span className="mt-0.5 flex flex-wrap items-center gap-1">
      {care.nri && <Pill tone="blue">NRI{care.country ? ` · ${care.country}` : ''}</Pill>}
      {care.senior && <Pill tone="purple">Senior</Pill>}
    </span>
  )
}

export function PropertyCareChips({ propertyId }: { propertyId: string }) {
  const { record: care } = useCareRecord<PropertyCare>('properties', propertyId)
  const ai = aiSampleCount(care.gallery)
  if (!care.seniorFriendly && !care.verified && !ai && care.listingStatus !== 'upcoming') return null
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {care.verified && <Pill tone="green">Verified</Pill>}
      {care.listingStatus === 'upcoming' && <Pill tone="slate">Upcoming launch</Pill>}
      {care.seniorFriendly && <Pill tone="purple">Senior-friendly</Pill>}
      {ai > 0 && (
        <Pill tone="amber" icon={Sparkles}>
          {ai} AI
        </Pill>
      )}
    </span>
  )
}
