import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { BellRing, Cpu, Eye, Leaf, Wind } from 'lucide-react'
import { aqiBand, organicApi, type OrganicOverview } from '@/api/adminOrganic'
import { Card } from '@/components/base/card'
import { cn } from '@/lib/utils'
import { ChangeTag } from './OrganicBits'

function Tile({
  icon: Icon,
  title,
  value,
  sub,
  tone,
  onClick,
  alert,
}: {
  icon: LucideIcon
  title: string
  value: ReactNode
  sub: ReactNode
  tone: string
  onClick: () => void
  alert?: boolean
}) {
  return (
    <button type="button" onClick={onClick} className="group h-full rounded-2xl text-left transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className={cn('flex h-full min-h-[124px] flex-col gap-3 rounded-2xl p-4 transition-shadow group-hover:shadow-md', alert && 'border-red-200')}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium text-slate-600">{title}</p>
          <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', tone)}>
            <Icon className="size-[18px]" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-auto">
          <p className="text-2xl font-bold leading-none tracking-tight tabular-nums">{value}</p>
          <p className={cn('mt-2 text-xs', alert ? 'font-medium text-red-700' : 'text-slate-600')}>{sub}</p>
        </div>
      </Card>
    </button>
  )
}

export function OverviewOrganicSection() {
  const navigate = useNavigate()
  const [d, setD] = useState<OrganicOverview | null>(null)

  useEffect(() => {
    let alive = true
    const load = () => organicApi.overview().then((x) => alive && setD(x)).catch(() => undefined)
    void load()
    const t = window.setInterval(load, 60_000)
    return () => {
      alive = false
      window.clearInterval(t)
    }
  }, [])

  const band = aqiBand(d?.avgIndoorAqi)

  return (
    <section className="space-y-3" aria-labelledby="organic-heading">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="organic-heading" className="flex items-center gap-2 font-semibold text-foreground">
            Organic & home monitoring <ChangeTag kind="new" />
          </h2>
          <p className="text-sm text-muted-foreground">Organic page traffic and leads, plus air & water sensors in monitored homes</p>
        </div>
      </div>
      <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Tile
          icon={Eye}
          tone="bg-green-50 text-green-800"
          title="Organic page visits"
          value={d ? d.pageVisits30d.toLocaleString('en-IN') : '—'}
          sub={d ? `Last 30 days · ${d.visitsChangePct >= 0 ? '+' : ''}${d.visitsChangePct}% vs previous 30` : ' '}
          onClick={() => navigate('/admin/content/organic')}
        />
        <Tile
          icon={Leaf}
          tone="bg-emerald-50 text-emerald-800"
          title="Organic leads"
          value={d?.leads ?? '—'}
          sub={d ? `${d.convertedPct}% converted (${d.converted})` : ' '}
          onClick={() => navigate('/admin/enquiries/callbacks?source=organic')}
        />
        <Tile
          icon={Cpu}
          tone="bg-sky-50 text-sky-800"
          title="Sensors online / offline"
          value={d ? `${d.sensorsOnline} / ${d.sensorsOffline}` : '—'}
          sub={d ? `${d.sensorsNeedService} need service · ${d.monitoredHomes} homes` : ' '}
          alert={Boolean(d && d.sensorsOffline > 0)}
          onClick={() => navigate('/admin/monitoring/devices')}
        />
        <Tile
          icon={BellRing}
          tone="bg-red-50 text-red-700"
          title="Open monitoring alerts"
          value={d?.openAlerts ?? '—'}
          sub={d ? (d.openAlerts ? 'Open or acknowledged, not yet resolved' : 'All readings in range') : ' '}
          alert={Boolean(d?.openAlerts)}
          onClick={() => navigate('/admin/monitoring/alerts')}
        />
        <Tile
          icon={Wind}
          tone="bg-teal-50 text-teal-800"
          title="Average indoor AQI"
          value={
            d?.avgIndoorAqi != null ? (
              <span className="inline-flex items-center gap-2">
                {d.avgIndoorAqi}
                <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: band?.color, color: band?.text }}>
                  {band?.label}
                </span>
              </span>
            ) : (
              '—'
            )
          }
          sub={d ? `Across ${d.monitoredHomes} monitored homes · now` : ' '}
          onClick={() => navigate('/admin/monitoring/readings')}
        />
      </div>
    </section>
  )
}
