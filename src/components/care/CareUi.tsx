import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Check, Clock, X } from 'lucide-react'
import type { PillTone } from '@/api/adminCare'
import { Card } from '@/components/base/card'
import { cn } from '@/lib/utils'
import { useNow } from './careStore'

/* ---------- formatting ---------- */

export function inr(amount: number | null | undefined) {
  const n = Number(amount ?? 0)
  return `₹${n.toLocaleString('en-IN')}`
}

export function inrShort(amount: number) {
  if (amount >= 10_000_000) return `₹${(amount / 10_000_000).toFixed(amount % 10_000_000 ? 2 : 0)} Cr`
  if (amount >= 100_000) return `₹${(amount / 100_000).toFixed(1)} L`
  return inr(amount)
}

export function fmtDate(value: string | null | undefined) {
  if (!value) return '—'
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function fmtDateTime(value: string | null | undefined) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

export function fmtMonth(value: string) {
  const d = new Date(`${value}-01T00:00:00`)
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
}

export function duration(ms: number) {
  const abs = Math.abs(ms)
  const m = Math.round(abs / 60_000)
  if (m < 60) return `${Math.max(1, m)}m`
  const h = Math.floor(m / 60)
  if (h < 48) return `${h}h ${m % 60 ? `${m % 60}m` : ''}`.trim()
  return `${Math.floor(h / 24)}d ${h % 24 ? `${h % 24}h` : ''}`.trim()
}

/** Coarser duration for tight table cells: 45m, 21h, 3d. */
export function durationShort(ms: number) {
  const m = Math.round(Math.abs(ms) / 60_000)
  if (m < 60) return `${Math.max(1, m)}m`
  const h = Math.round(m / 60)
  return h < 48 ? `${h}h` : `${Math.round(h / 24)}d`
}

export function timeAgo(value: string | null | undefined) {
  if (!value) return '—'
  return `${duration(Date.now() - new Date(value).getTime())} ago`
}

export function todayIso() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

export function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 90 + 10)}`
}

/* ---------- primitives ---------- */

const TONES: Record<PillTone, string> = {
  slate: 'bg-slate-100 text-slate-700',
  blue: 'bg-blue-100 text-blue-800',
  green: 'bg-green-100 text-green-800',
  amber: 'bg-amber-100 text-amber-900',
  red: 'bg-red-100 text-red-800',
  purple: 'bg-purple-100 text-purple-800',
  teal: 'bg-teal-100 text-teal-800',
}

const ICON_TONES: Record<PillTone, string> = {
  slate: 'bg-slate-100 text-slate-700',
  blue: 'bg-blue-50 text-blue-700',
  green: 'bg-green-50 text-green-700',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-700',
  purple: 'bg-purple-50 text-purple-700',
  teal: 'bg-teal-50 text-teal-700',
}

export function Pill({
  tone = 'slate',
  children,
  className,
  icon: Icon,
}: {
  tone?: PillTone
  children: ReactNode
  className?: string
  icon?: LucideIcon
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium',
        TONES[tone],
        className,
      )}
    >
      {Icon && <Icon className="size-3" aria-hidden="true" />}
      {children}
    </span>
  )
}

export function NewTag() {
  return (
    <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
      New
    </span>
  )
}

export function CareCard({
  icon: Icon,
  tone = 'blue',
  title,
  subtitle,
  actions,
  children,
  className,
  bodyClassName,
  id,
}: {
  icon?: LucideIcon
  tone?: PillTone
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  children?: ReactNode
  className?: string
  bodyClassName?: string
  id?: string
}) {
  return (
    <Card className={cn('overflow-hidden', className)} id={id}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex min-w-0 items-start gap-3">
          {Icon && (
            <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', ICON_TONES[tone])}>
              <Icon className="size-[18px]" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h3 className="text-base font-semibold leading-6">{title}</h3>
            {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children !== undefined && <div className={cn('@container space-y-4 p-5', bodyClassName)}>{children}</div>}
    </Card>
  )
}

export const inputClass =
  'h-9 w-full rounded-lg border border-border bg-input px-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60'
export const selectClass = cn(inputClass, 'bg-card pr-8')
export const textareaClass =
  'w-full rounded-lg border border-border bg-input px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20'

export function Field({
  label,
  hint,
  children,
  className,
  htmlFor,
}: {
  label: ReactNode
  hint?: ReactNode
  children: ReactNode
  className?: string
  htmlFor?: string
}) {
  return (
    <div className={cn('min-w-0 space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-xs font-medium text-slate-600">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function KV({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-slate-600">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-foreground">{children}</dd>
    </div>
  )
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
  id,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: ReactNode
  description?: ReactNode
  disabled?: boolean
  id?: string
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p id={id ? `${id}-label` : undefined} className="text-sm font-medium">
          {label}
        </p>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id ? `${id}-label` : undefined}
        aria-label={id ? undefined : typeof label === 'string' ? label : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50',
          checked ? 'bg-primary' : 'bg-slate-300',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform',
            checked ? 'left-[22px]' : 'left-0.5',
          )}
        />
      </button>
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  size = 'md',
}: {
  value: T
  options: { key: T; label: ReactNode }[]
  onChange: (v: T) => void
  label: string
  size?: 'sm' | 'md'
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full flex-wrap gap-1 rounded-lg bg-muted p-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            'rounded-md font-medium transition-colors',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
            value === o.key ? 'bg-card text-foreground shadow-sm' : 'text-slate-600 hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Tabs<T extends string>({
  value,
  tabs,
  onChange,
  label,
}: {
  value: T
  tabs: { key: T; label: ReactNode; count?: number; tone?: 'red' }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={value === t.key}
          onClick={() => onChange(t.key)}
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 border-b-2 px-4 py-2 text-sm font-medium transition-colors',
            value === t.key ? 'border-primary text-primary' : 'border-transparent text-slate-600 hover:text-foreground',
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span
              className={cn(
                'rounded-full px-1.5 text-xs',
                t.tone === 'red' && t.count > 0 ? 'bg-red-100 text-red-700' : 'bg-muted text-slate-600',
              )}
            >
              {t.count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

/** Live SLA countdown. Stops when `doneAt` is set. */
export function SlaChip({
  startAt,
  windowMs,
  doneAt,
  compact,
}: {
  startAt: string | null | undefined
  windowMs: number
  doneAt?: string | null
  compact?: boolean
}) {
  const now = useNow(15_000)
  if (!startAt) return null
  const due = new Date(startAt).getTime() + windowMs
  if (doneAt) {
    const took = new Date(doneAt).getTime() - new Date(startAt).getTime()
    const met = new Date(doneAt).getTime() <= due
    return (
      <Pill tone={met ? 'green' : 'amber'} icon={met ? Check : Clock}>
        {met ? `Met · ${compact ? durationShort(took) : duration(took)}` : `Late ${compact ? durationShort(new Date(doneAt).getTime() - due) : `by ${duration(new Date(doneAt).getTime() - due)}`}`}
      </Pill>
    )
  }
  const left = due - now
  if (left <= 0) {
    return (
      <Pill tone="red" icon={Clock} className="animate-pulse">
        {compact ? `Overdue ${durationShort(left)}` : `SLA overdue by ${duration(left)}`}
      </Pill>
    )
  }
  const risk = left < windowMs * 0.34
  return (
    <Pill tone={risk ? 'amber' : 'green'} icon={Clock}>
      {compact ? `${durationShort(left)} left` : `${duration(left)} left of ${duration(windowMs)}`}
    </Pill>
  )
}

export function Stepper<T extends string>({
  steps,
  current,
  onSelect,
  terminal,
}: {
  steps: { key: T; label: string }[]
  current: T
  onSelect?: (key: T) => void
  terminal?: { label: string; tone: 'red' | 'slate' } | null
}) {
  const idx = steps.findIndex((s) => s.key === current)
  return (
    <ol className="flex w-full items-start overflow-x-auto pb-1" aria-label="Progress">
      {steps.map((s, i) => {
        const done = idx > i || (idx === i && i === steps.length - 1)
        const active = idx === i && !done
        const content = (
          <>
            <span
              className={cn(
                'flex size-7 items-center justify-center rounded-full border-2 text-xs font-semibold',
                done && 'border-primary bg-primary text-white',
                active && 'border-primary bg-card text-primary',
                !done && !active && 'border-slate-300 bg-card text-slate-500',
                terminal && active && (terminal.tone === 'red' ? 'border-red-500 text-red-600' : 'border-slate-500'),
              )}
            >
              {done ? <Check className="size-3.5" aria-hidden="true" /> : terminal && active ? <X className="size-3.5" /> : i + 1}
            </span>
            <span
              className={cn(
                'mt-1.5 block max-w-[92px] text-center text-[11px] leading-tight sm:text-xs',
                active ? 'font-semibold text-foreground' : 'text-slate-600',
              )}
            >
              {terminal && active ? terminal.label : s.label}
            </span>
          </>
        )
        return (
          <li key={s.key} className="relative flex min-w-[52px] flex-1 flex-col items-center">
            {i > 0 && (
              <span
                aria-hidden="true"
                className={cn('absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2', idx >= i ? 'bg-primary' : 'bg-slate-200')}
              />
            )}
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(s.key)}
                className="relative z-[1] flex flex-col items-center rounded-md px-1 focus-visible:outline-2 focus-visible:outline-ring"
                aria-current={active ? 'step' : undefined}
              >
                {content}
              </button>
            ) : (
              <span className="relative z-[1] flex flex-col items-center px-1" aria-current={active ? 'step' : undefined}>
                {content}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export function EmptyNote({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-slate-600">
      <p>{children}</p>
      {action}
    </div>
  )
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const show = useCallback((m: string) => {
    setMsg(m)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(null), 2600)
  }, [])
  const node = msg ? (
    <div
      role="status"
      className="fixed bottom-24 right-6 z-[60] rounded-lg bg-foreground px-4 py-2 text-sm text-white shadow-lg"
    >
      {msg}
    </div>
  ) : null
  return [node, show] as const
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <button type="button" aria-label="Close dialog" className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'relative max-h-[90vh] w-full overflow-y-auto rounded-xl border border-border bg-card shadow-xl',
          wide ? 'max-w-2xl' : 'max-w-md',
        )}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h3 className="font-semibold">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-slate-600 hover:bg-muted">
            <X className="size-4" />
          </button>
        </div>
        <div className="space-y-4 p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-border px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

/** Reads image files, downsizes them and returns small JPEG data URLs (safe for the demo store). */
export async function filesToDataUrls(files: FileList | File[], maxSide = 960): Promise<string[]> {
  const list = Array.from(files).filter((f) => f.type.startsWith('image/'))
  return Promise.all(
    list.map(
      (file) =>
        new Promise<string>((resolve) => {
          const url = URL.createObjectURL(file)
          const img = new Image()
          img.onload = () => {
            const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
            const canvas = document.createElement('canvas')
            canvas.width = Math.round(img.width * scale)
            canvas.height = Math.round(img.height * scale)
            canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
            URL.revokeObjectURL(url)
            resolve(canvas.toDataURL('image/jpeg', 0.72))
          }
          img.onerror = () => resolve(url)
          img.src = url
        }),
    ),
  )
}
