import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { CalendarClock, FileText, Globe2, HeartHandshake, Home, ListOrdered } from 'lucide-react'
import { SELL_JOURNEY_LABEL, careApi, type CareOverview, type SellJourneyStatus } from '@/api/adminCare'
import { Card } from '@/components/base/card'
import { cn } from '@/lib/utils'
import { CareAlertBanner } from './CareListBits'

const SELL_ORDER: SellJourneyStatus[] = ['draft', 'in_review', 'offer_due', 'offer_sent', 'sold', 'withdrawn']
const BAR: Record<SellJourneyStatus, string> = {
  draft: 'bg-slate-300',
  in_review: 'bg-blue-500',
  offer_due: 'bg-amber-400',
  offer_sent: 'bg-purple-500',
  sold: 'bg-green-600',
  withdrawn: 'bg-red-400',
}

function Tile({
  icon: Icon,
  title,
  value,
  sub,
  tone,
  onClick,
  alert,
  className,
  children,
}: {
  icon: LucideIcon
  title: string
  value?: ReactNode
  sub?: ReactNode
  tone: string
  onClick: () => void
  alert?: boolean
  className?: string
  children?: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('group h-full rounded-2xl text-left transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', className)}
    >
      <Card className={cn('flex h-full min-h-[124px] flex-col gap-3 rounded-2xl p-4 transition-shadow group-hover:shadow-md', alert && 'border-red-200')}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium text-slate-600">{title}</p>
          <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', tone)}>
            <Icon className="size-[18px]" aria-hidden="true" />
          </span>
        </div>
        {children ?? (
          <div className="mt-auto">
            <p className="text-2xl font-bold leading-none tracking-tight">{value}</p>
            {sub && <p className={cn('mt-2 text-xs', alert ? 'font-medium text-red-700' : 'text-slate-600')}>{sub}</p>}
          </div>
        )}
      </Card>
    </button>
  )
}

export function OverviewCareSection() {
  const navigate = useNavigate()
  const [d, setD] = useState<CareOverview | null>(null)

  useEffect(() => {
    let alive = true
    const load = () => careApi.overview().then((x) => alive && setD(x)).catch(() => undefined)
    void load()
    const t = window.setInterval(load, 60_000)
    return () => {
      alive = false
      window.clearInterval(t)
    }
  }, [])

  const statuses = SELL_ORDER.filter((k) => (d?.sellByStatus[k] ?? 0) > 0)

  return (
    <section className="space-y-3" aria-labelledby="care-heading">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="care-heading" className="font-semibold text-foreground">
            NRI, Senior & Sell
          </h2>
          <p className="text-sm text-muted-foreground">Enquiries, maintenance contracts, senior requests and the sell journey</p>
        </div>
        {d && d.breaches > 0 && (
          <button type="button" onClick={() => navigate('/admin/settings/sla')} className="text-sm font-medium text-red-700 hover:underline">
            {d.breaches} overdue · {d.escalated} escalated{d.managerName ? ` to ${d.managerName}` : ''} →
          </button>
        )}
      </div>

      <CareAlertBanner kinds={['senior_callback', 'enquiry_callback', 'sell_callback', 'offer_due']} title="Response times" />

      <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile
          icon={Globe2}
          tone="bg-blue-50 text-blue-700"
          title="NRI enquiries"
          value={d?.nriEnquiries.count ?? '—'}
          sub={d ? `${d.nriEnquiries.sharePct}% chose Buy + Maintenance (${d.nriEnquiries.buyMaintenance})` : ' '}
          onClick={() => navigate('/admin/enquiries/buy?nri=1')}
        />
        <Tile
          icon={FileText}
          tone="bg-amber-50 text-amber-700"
          title="Quotes pending"
          value={d?.quotesPending ?? '—'}
          sub="Quote pending or sent, not yet accepted"
          onClick={() => navigate('/admin/nri/contracts?status=quotes')}
        />
        <Tile
          icon={Home}
          tone="bg-green-50 text-green-700"
          title="Active maintenance contracts"
          value={d?.activeContracts ?? '—'}
          sub="Keys handed over and running"
          onClick={() => navigate('/admin/nri/contracts?status=active')}
        />
        <Tile
          icon={HeartHandshake}
          tone="bg-purple-50 text-purple-700"
          title="Senior requests"
          value={d?.senior.requests ?? '—'}
          sub={d ? (d.senior.pastResponse ? `${d.senior.pastResponse} past the 30-min response time` : 'All answered on time') : ' '}
          alert={Boolean(d?.senior.pastResponse)}
          onClick={() => navigate('/admin/enquiries/callbacks?source=senior')}
        />
        <Tile icon={ListOrdered} tone="bg-sky-50 text-sky-700" title="Sell requests by status" className="sm:col-span-2 lg:col-span-3" onClick={() => navigate('/admin/enquiries/sell')}>
          <div className="mt-auto space-y-3">
            <p className="text-2xl font-bold leading-none tracking-tight">
              {d?.sellTotal ?? '—'}
              <span className="ml-2 text-sm font-normal text-slate-600">incl. drafts</span>
            </p>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
              {statuses.map((k) => (
                <span key={k} className={cn('h-full', BAR[k])} style={{ width: `${((d?.sellByStatus[k] ?? 0) / Math.max(1, d?.sellTotal ?? 1)) * 100}%` }} />
              ))}
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
              {statuses.map((k) => (
                <li key={k} className="inline-flex items-center gap-1.5">
                  <span className={cn('size-2 rounded-full', BAR[k])} aria-hidden="true" />
                  {SELL_JOURNEY_LABEL[k]} <span className="font-semibold">{d?.sellByStatus[k]}</span>
                </li>
              ))}
            </ul>
          </div>
        </Tile>
        <Tile
          icon={CalendarClock}
          tone="bg-teal-50 text-teal-700"
          title="Average days to sell"
          value={d?.avgDaysToSell != null ? `${d.avgDaysToSell} days` : '—'}
          sub={d ? `Across ${d.soldCount} sold to Builtglory` : ' '}
          onClick={() => navigate('/admin/enquiries/sell?journey=sold')}
        />
      </div>
    </section>
  )
}
