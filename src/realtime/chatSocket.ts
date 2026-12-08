import { io, type Socket } from 'socket.io-client'
import { socketOrigin } from '@/lib/runtimeConfig'
import { mapSupportTicket, type SupportTicket } from '@/api/adminSupport'

type RawEntity = Record<string, unknown>
type Ack<T> = ({ ok: true } & T) | { ok: false; error?: string }

type ServerToClientEvents = {
  'support:ticket_updated': (payload: { ticket: RawEntity }) => void
  'support:message:new': (payload: {
    ticketId: string
    message?: string
    clientMessageId?: string | null
    senderType?: string
    ticket: RawEntity
  }) => void
  'support:message:read': (payload: {
    ticketId: string
    readerType?: string
    unreadCustomerCount?: number
    unreadAgentCount?: number
  }) => void
  'support:chat:status': (payload: {
    ticketId: string
    status?: string
    unreadCustomerCount?: number
    unreadAgentCount?: number
  }) => void
}

type ClientToServerEvents = {
  'support:join': (
    payload: { ticketId: string },
    ack?: (payload: Ack<{ ticket: RawEntity }>) => void,
  ) => void
  'support:leave': (
    payload: { ticketId: string },
    ack?: (payload: Ack<Record<string, never>>) => void,
  ) => void
  'support:send': (
    payload: { ticketId: string; message: string; clientMessageId?: string },
    ack?: (payload: Ack<{ ticket: RawEntity }>) => void,
  ) => void
  'support:read': (
    payload: { ticketId: string },
    ack?: (payload: Ack<{ ticket: RawEntity }>) => void,
  ) => void
}

export type AdminChatSocket = Socket<ServerToClientEvents, ClientToServerEvents>
export type SupportTicketAck = Ack<{ ticket: SupportTicket }>

/** Same Socket.IO origin as the rest of the app (VITE_SOCKET_URL / VITE_API_URL, else same-origin via /socket.io). */
function chatServerUrl() {
  return socketOrigin()
}

export function mapSupportTicketPayload(ticket: RawEntity): SupportTicket {
  return mapSupportTicket(ticket)
}

export function createAdminChatSocket(accessToken: string): AdminChatSocket {
  return io(`${chatServerUrl()}/chat`, {
    auth: { token: accessToken },
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: 12,
    reconnectionDelay: 800,
    reconnectionDelayMax: 5000,
    timeout: 15000,
  })
}

export function normalizeSupportTicketAck(payload: Ack<{ ticket: RawEntity }>): SupportTicketAck {
  if (!payload.ok) return payload
  return { ok: true, ticket: mapSupportTicketPayload(payload.ticket) }
}
