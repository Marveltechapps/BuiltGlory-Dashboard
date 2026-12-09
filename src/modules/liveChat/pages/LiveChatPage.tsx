import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MessageCircle, Phone, RefreshCw, Search, Send } from 'lucide-react'
import { Badge } from '@/components/base/badge'
import { Button } from '@/components/base/button'
import {
  REPLY_TEMPLATES,
  addAdminSupportTicketResponse,
  closeAdminSupportTicket,
  listAdminSupportTickets,
  mapSupportTicket,
  markAdminSupportTicketRead,
  reopenAdminSupportTicket,
  type SupportTicket,
  type TicketStatus,
} from '@/api/adminSupport'
import { readAdminSession } from '@/api/admin'
import { bindToast, handleCall } from '@/lib/adminActions'
import { sendSupportMessage, useSupportRealtime } from '@/lib/realtime'
import type { Raw } from '@/lib/raw'
import { cn } from '@/lib/utils'

type StatusFilter = 'all' | 'open' | 'in_progress' | 'resolved' | 'closed'

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'closed', label: 'Closed' },
]

function initials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase() || '?'
}

function formatTime(iso: string | null) {
  if (!iso) return ''
  const date = new Date(iso)
  const diff = Date.now() - date.getTime()
  if (diff < 60_000) return 'Just now'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`
  if (diff < 86_400_000) {
    return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  }
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

function statusTone(status: TicketStatus) {
  if (status === 'open') return 'bg-blue-100 text-blue-700'
  if (status === 'in_progress') return 'bg-amber-100 text-amber-800'
  if (status === 'resolved') return 'bg-green-100 text-green-700'
  return 'bg-muted text-muted-foreground'
}

function sortChats(rows: SupportTicket[]) {
  return [...rows].sort((a, b) => {
    const aTime = new Date(a.lastMessageAt || a.updatedAt || a.createdAt).getTime()
    const bTime = new Date(b.lastMessageAt || b.updatedAt || b.createdAt).getTime()
    return bTime - aTime
  })
}

export function LiveChatPage() {
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [chats, setChats] = useState<SupportTicket[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [mobileShowConversation, setMobileShowConversation] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [messageText, setMessageText] = useState('')
  const [sending, setSending] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const toastApi = useMemo(() => bindToast(setToast), [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const upsertChat = useCallback((ticket: SupportTicket) => {
    if (ticket.channel !== 'live_chat') return
    setChats((prev) => {
      const index = prev.findIndex((row) => row.id === ticket.id || row.referenceId === ticket.referenceId)
      const next = index >= 0 ? prev.map((row, i) => (i === index ? ticket : row)) : [ticket, ...prev]
      return sortChats(next)
    })
  }, [])

  const loadChats = useCallback(async (preferId?: string | null, opts?: { silent?: boolean }) => {
    const session = readAdminSession()
    if (!session?.accessToken) {
      setLoadError('Your admin session has expired. Please log in again.')
      setChats([])
      setSelectedId(null)
      setLoading(false)
      return
    }

    if (!opts?.silent) {
      setLoading(true)
      setLoadError(null)
    }
    try {
      const result = await listAdminSupportTickets(session.accessToken, {
        channel: 'live_chat',
        limit: 100,
        sort: 'newest',
      })
      const sorted = sortChats(result.data)
      setChats(sorted)
      setSelectedId((current) => {
        if (preferId && sorted.some((row) => row.id === preferId || row.referenceId === preferId)) {
          return sorted.find((row) => row.id === preferId || row.referenceId === preferId)?.id ?? null
        }
        if (current && sorted.some((row) => row.id === current)) return current
        return sorted[0]?.id ?? null
      })
    } catch (error) {
      if (!opts?.silent) {
        setLoadError(error instanceof Error ? error.message : 'Unable to load live chats.')
        setChats([])
        setSelectedId(null)
      }
    } finally {
      if (!opts?.silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadChats()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadChats])

  const onRealtimeTicket = useCallback(
    (raw: Raw) => {
      try {
        upsertChat(mapSupportTicket(raw))
      } catch {
        void loadChats(selectedId, { silent: true })
      }
    },
    [loadChats, selectedId, upsertChat],
  )

  useSupportRealtime(selectedId ?? undefined, onRealtimeTicket)

  // Soft poll so inbox stays fresh even if the socket drops.
  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadChats(selectedId, { silent: true })
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [loadChats, selectedId])

  const selected = useMemo(
    () => chats.find((row) => row.id === selectedId) ?? null,
    [chats, selectedId],
  )

  const unreadTotal = useMemo(
    () => chats.reduce((sum, row) => sum + (row.unreadAgentCount || 0), 0),
    [chats],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return chats.filter((row) => {
      const matchesStatus = statusFilter === 'all' || row.status === statusFilter
      const matchesSearch =
        !q ||
        row.userName.toLowerCase().includes(q) ||
        row.phone.toLowerCase().includes(q) ||
        row.referenceId.toLowerCase().includes(q) ||
        row.lastMessage.toLowerCase().includes(q) ||
        row.subject.toLowerCase().includes(q)
      return matchesStatus && matchesSearch
    })
  }, [chats, search, statusFilter])

  const selectChat = async (id: string) => {
    setSelectedId(id)
    setMobileShowConversation(true)
    const session = readAdminSession()
    const ticket = chats.find((row) => row.id === id)
    if (!session?.accessToken || !ticket || ticket.unreadAgentCount <= 0) return
    try {
      const updated = await markAdminSupportTicketRead(session.accessToken, id)
      upsertChat(updated)
    } catch {
      // Keep the selection even if read receipts fail.
    }
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [selected?.responses.length, selectedId])

  const sendReply = async () => {
    if (!selected || !messageText.trim() || sending) return
    const session = readAdminSession()
    if (!session?.accessToken) {
      toastApi.error('Your admin session has expired. Please log in again.')
      return
    }

    const text = messageText.trim()
    setSending(true)
    try {
      let updated: SupportTicket
      try {
        const raw = await sendSupportMessage(selected.id, text)
        updated = mapSupportTicket(raw)
      } catch {
        updated = await addAdminSupportTicketResponse(session.accessToken, selected.id, { message: text })
      }
      upsertChat(updated)
      setMessageText('')
    } catch (error) {
      toastApi.error(error instanceof Error ? error.message : 'Unable to send reply')
    } finally {
      setSending(false)
    }
  }

  const toggleClose = async () => {
    if (!selected) return
    const session = readAdminSession()
    if (!session?.accessToken) {
      toastApi.error('Your admin session has expired. Please log in again.')
      return
    }
    try {
      const updated =
        selected.status === 'closed' || selected.status === 'resolved'
          ? await reopenAdminSupportTicket(session.accessToken, selected.id)
          : await closeAdminSupportTicket(session.accessToken, selected.id)
      upsertChat(updated)
      toastApi.success(updated.status === 'closed' ? 'Chat closed' : 'Chat reopened')
    } catch (error) {
      toastApi.error(error instanceof Error ? error.message : 'Unable to update chat')
    }
  }

  const transcript = useMemo(() => {
    if (!selected) return []
    const opening = selected.description.trim() || selected.subject.trim()
    const rows: Array<{ id: string; author: string; message: string; at: string; mine: boolean }> = []
    if (opening) {
      rows.push({
        id: `${selected.id}-opening`,
        author: selected.userName || 'Customer',
        message: opening,
        at: selected.createdAt,
        mine: false,
      })
    }
    for (const response of selected.responses) {
      rows.push({
        id: response.id,
        author: response.author || (response.responderType === 'admin' ? 'Admin' : selected.userName),
        message: response.message,
        at: response.at,
        mine: response.responderType === 'admin',
      })
    }
    return rows
  }, [selected])

  return (
    <div className="flex h-[calc(100vh-7.5rem)] min-h-[520px] overflow-hidden rounded-xl border border-border bg-white">
      <aside
        className={cn(
          'w-full border-r border-border md:w-[340px] md:shrink-0',
          mobileShowConversation ? 'hidden md:flex md:flex-col' : 'flex flex-col',
        )}
      >
        <div className="border-b border-border p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-base font-semibold text-foreground">Live Chat</h1>
              <p className="text-xs text-muted-foreground">
                Web App + Customer App · {unreadTotal} unread
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadChats(selectedId)}
              disabled={loading}
            >
              <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
            </Button>
          </div>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, phone, chat id…"
              className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none ring-offset-background focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => setStatusFilter(filter.key)}
                className={cn(
                  'rounded-full px-2.5 py-1 text-[11px] font-medium',
                  statusFilter === filter.key
                    ? 'bg-foreground text-background'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80',
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading && !chats.length ? (
            <p className="p-4 text-sm text-muted-foreground">Loading live chats…</p>
          ) : loadError ? (
            <p className="p-4 text-sm text-destructive">{loadError}</p>
          ) : filtered.length === 0 ? (
            <div className="grid place-items-center gap-2 p-8 text-center">
              <MessageCircle className="size-8 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">No live chats yet</p>
              <p className="text-xs text-muted-foreground">
                Chats started from the Web App or Customer App appear here.
              </p>
            </div>
          ) : (
            filtered.map((chat) => {
              const active = chat.id === selectedId
              return (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => void selectChat(chat.id)}
                  className={cn(
                    'flex w-full items-start gap-3 border-b border-border px-4 py-3 text-left transition',
                    active ? 'bg-muted/70' : 'hover:bg-muted/40',
                  )}
                >
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                    {initials(chat.userName || 'C')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {chat.userName || 'Customer'}
                      </p>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {formatTime(chat.lastMessageAt || chat.updatedAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {chat.lastMessage || chat.subject || 'New live chat'}
                    </p>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <Badge className={cn('text-[10px]', statusTone(chat.status))}>{chat.status}</Badge>
                      {chat.unreadAgentCount > 0 && (
                        <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          {chat.unreadAgentCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              )
            })
          )}
        </div>
      </aside>

      <section
        className={cn(
          'min-w-0 flex-1 flex-col',
          mobileShowConversation ? 'flex' : 'hidden md:flex',
        )}
      >
        {!selected ? (
          <div className="grid flex-1 place-items-center gap-2 p-8 text-center">
            <MessageCircle className="size-10 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">Select a live chat</p>
            <p className="max-w-sm text-xs text-muted-foreground">
              Customer messages from Web App and Android/iOS land in this inbox in real time.
            </p>
          </div>
        ) : (
          <>
            <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div className="min-w-0">
                <button
                  type="button"
                  className="mb-1 text-xs font-medium text-brand-700 md:hidden"
                  onClick={() => setMobileShowConversation(false)}
                >
                  ← Back to inbox
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-sm font-semibold text-foreground">
                    {selected.userName || 'Customer'}
                  </h2>
                  <Badge className={cn('text-[10px]', statusTone(selected.status))}>
                    {selected.status}
                  </Badge>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {selected.referenceId}
                  {selected.phone ? ` · ${selected.phone}` : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {selected.phone && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleCall(selected.phone, toastApi)}
                  >
                    <Phone className="size-3.5" />
                    Call
                  </Button>
                )}
                <Button type="button" variant="outline" size="sm" onClick={() => void toggleClose()}>
                  {selected.status === 'closed' || selected.status === 'resolved' ? 'Reopen' : 'Close'}
                </Button>
              </div>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-4">
              {transcript.map((row) => (
                <div
                  key={row.id}
                  className={cn('flex', row.mine ? 'justify-end' : 'justify-start')}
                >
                  <div
                    className={cn(
                      'max-w-[80%] rounded-2xl px-3.5 py-2.5 shadow-sm',
                      row.mine
                        ? 'rounded-br-md bg-slate-900 text-white'
                        : 'rounded-bl-md bg-white text-foreground',
                    )}
                  >
                    <p className="text-[11px] font-medium opacity-70">{row.author}</p>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{row.message}</p>
                    <p className={cn('mt-1 text-[10px]', row.mine ? 'text-white/70' : 'text-muted-foreground')}>
                      {formatTime(row.at)}
                    </p>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <footer className="border-t border-border bg-white p-3">
              <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
                {REPLY_TEMPLATES.map((template) => (
                  <button
                    key={template}
                    type="button"
                    onClick={() => setMessageText(template)}
                    className="shrink-0 rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground hover:bg-muted"
                  >
                    {template.slice(0, 42)}…
                  </button>
                ))}
              </div>
              <div className="flex items-end gap-2">
                <textarea
                  value={messageText}
                  onChange={(event) => setMessageText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      void sendReply()
                    }
                  }}
                  rows={2}
                  placeholder="Reply to customer…"
                  disabled={selected.status === 'closed'}
                  className="min-h-[64px] flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none ring-offset-background focus:ring-2 focus:ring-ring disabled:opacity-60"
                />
                <Button
                  type="button"
                  size="sm"
                  className="h-10 px-3"
                  disabled={!messageText.trim() || sending || selected.status === 'closed'}
                  onClick={() => void sendReply()}
                >
                  <Send className="size-3.5" />
                  Send
                </Button>
              </div>
            </footer>
          </>
        )}
      </section>

      {toast && (
        <div className="pointer-events-none fixed bottom-4 right-4 z-50 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  )
}
