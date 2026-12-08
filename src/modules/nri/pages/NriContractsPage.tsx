import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, Globe2, Search, SearchX } from 'lucide-react'
import {
  BILLING_CYCLE,
  NRI_FLOW,
  NRI_SERVICE_SHORT,
  NRI_STATUS_LABEL,
  NRI_STATUS_TONE,
  careApi,
  quoteTotals,
  type NriContract,
} from '@/api/adminCare'
import { Badge } from '@/components/base/badge'
import { Button } from '@/components/base/button'
import { Card, CardContent } from '@/components/base/card'
import { Pill, fmtDate, inr } from '@/components/care/CareUi'
import { useStaff } from '@/components/care/careStore'
import { cn } from '@/lib/utils'

type Filter = 'all' | 'quotes' | 'accepted' | 'keys_handed_over' | 'active' | 'paused_ended'

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'quotes', label: 'Quote pending / sent' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'keys_handed_over', label: 'Keys handed over' },
  { key: 'active', label: 'Active' },
  { key: 'paused_ended', label: 'Paused / Ended' },
]

function matches(c: NriContract, f: Filter) {
  if (f === 'all') return true
  if (f === 'quotes') return c.status === 'quote_pending' || c.status === 'quote_sent'
  if (f === 'paused_ended') return c.status === 'paused' || c.status === 'ended'
  return c.status === f
}

export function NriContractsPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [rows, setRows] = useState<NriContract[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [rm, setRm] = useState('all')
  const [filter, setFilter] = useState<Filter>((params.get('status') as Filter) || 'all')
  const rms = useStaff('nri_rm')

  const load = () => {
    setLoading(true)
    setError('')
    careApi
      .contracts()
      .then((d) => setRows(d ?? []))
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load contracts'))
      .finally(() => setLoading(false))
  }
  useEffect(load, [])

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.key, rows.filter((r) => matches(r, f.key)).length])), [rows])
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter(
      (r) =>
        matches(r, filter) &&
        (rm === 'all' || r.rmId === rm) &&
        (!q || [r.id, r.ownerName, r.country, r.property.title, r.property.city].join(' ').toLowerCase().includes(q)),
    )
  }, [rows, filter, rm, search])

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 pb-24">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-semibold tracking-tight">Maintenance contracts</h2>
          <Badge className="bg-muted text-muted-foreground">{rows.length} contracts</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs lg:w-64 lg:flex-none">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search contracts"
              placeholder="Search owner, country, property..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-input pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <label htmlFor="nri-rm-filter" className="sr-only">
            Filter by Relationship Manager
          </label>
          <select id="nri-rm-filter" value={rm} onChange={(e) => setRm(e.target.value)} className="h-9 rounded-lg border border-border bg-card px-3 text-sm">
            <option value="all">All RMs</option>
            {rms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-border" role="tablist" aria-label="Status">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              'shrink-0 border-b-2 px-4 py-2 text-sm font-medium transition-colors',
              filter === f.key ? 'border-primary text-primary' : 'border-transparent text-slate-600 hover:text-foreground',
            )}
          >
            {f.label} ({counts[f.key] ?? 0})
          </button>
        ))}
      </div>

      {loading && (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg bg-card" />
          ))}
        </div>
      )}

      {!loading && error && (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center">
            <AlertCircle className="mb-4 size-12 text-destructive/70" />
            <h3 className="text-lg font-semibold">Could not load contracts</h3>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
            <Button className="mt-4" onClick={load}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {!loading && !error && filtered.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center py-16 text-center">
            {rows.length ? <SearchX className="mb-4 size-14 text-muted-foreground/40" /> : <Globe2 className="mb-4 size-14 text-muted-foreground/40" />}
            <h3 className="text-lg font-semibold">{rows.length ? 'No matching contracts' : 'No contracts yet'}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {rows.length ? 'Try another status or search.' : 'Contracts are created from NRI buy enquiries that choose Buy + Maintenance.'}
            </p>
          </CardContent>
        </Card>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[980px] border-collapse">
            <thead className="bg-muted">
              <tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-600">
                <th className="px-4 py-3">Contract</th>
                <th className="px-4 py-3">Property</th>
                <th className="px-4 py-3">NRI owner</th>
                <th className="px-4 py-3">Services</th>
                <th className="px-4 py-3">Relationship Manager</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Charge</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const t = quoteTotals(c.quote)
                return (
                  <tr
                    key={c.id}
                    tabIndex={0}
                    onClick={() => navigate(`/admin/nri/contracts/${c.id}`)}
                    onKeyDown={(e) => e.key === 'Enter' && navigate(`/admin/nri/contracts/${c.id}`)}
                    className="cursor-pointer border-b border-border text-sm transition-colors last:border-0 hover:bg-sidebar-accent focus-visible:bg-sidebar-accent focus-visible:outline-none"
                  >
                    <td className="px-4 py-3">
                      <p className="whitespace-nowrap font-medium text-primary">{c.id}</p>
                      <p className="whitespace-nowrap text-xs text-slate-600">{fmtDate(c.createdAt)}</p>
                    </td>
                    <td className="min-w-[200px] max-w-[260px] px-4 py-3">
                      <p className="line-clamp-1 font-medium" title={c.property.title}>
                        {c.property.title}
                      </p>
                      <p className="text-xs text-slate-600">
                        {c.property.city} · {c.property.sizeSqft.toLocaleString('en-IN')} sq ft
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="whitespace-nowrap font-medium">{c.ownerName}</p>
                      <p className="text-xs text-slate-600">{c.country}</p>
                    </td>
                    <td className="max-w-[260px] px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {c.services.slice(0, 4).map((s) => (
                          <span key={s} className="rounded bg-muted px-1.5 py-0.5 text-xs text-slate-700">
                            {NRI_SERVICE_SHORT[s]}
                          </span>
                        ))}
                        {c.services.length > 4 && <span className="rounded bg-muted px-1.5 py-0.5 text-xs text-slate-700">+{c.services.length - 4}</span>}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{rms.find((x) => x.id === c.rmId)?.name ?? <span className="text-red-700">Not assigned</span>}</td>
                    <td className="px-4 py-3">
                      <Pill tone={NRI_STATUS_TONE[c.status]}>{NRI_STATUS_LABEL[c.status]}</Pill>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {c.quote ? (
                        <>
                          <p className="font-medium">{inr(t.total)}</p>
                          <p className="text-xs text-slate-600">per {BILLING_CYCLE[c.quote.billingCycle].unit} incl. GST</p>
                        </>
                      ) : (
                        <span className="text-xs text-slate-600">Not quoted</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-slate-600">Status: {NRI_FLOW.map((s) => s.label).join(' → ')} → Paused / Ended</p>
    </div>
  )
}
