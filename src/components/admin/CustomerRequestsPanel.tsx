import { useCallback, useEffect, useState } from 'react'
import { Badge } from '@/components/base/badge'
import { Button } from '@/components/base/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/base/card'
import { formatAdminApiError, readAdminSession } from '@/api/admin'
import {
  cancelAdminCustomerRequest,
  createAdminCustomerRequest,
  listAdminCustomerRequests,
  reviewAdminCustomerRequest,
  type CustomerRequest,
  type CustomerRequestEntityType,
  type CustomerRequestItemKind,
  type CustomerRequestStatus,
  type NewCustomerRequestItem,
} from '@/api/adminCustomerRequests'
import { getAdminDocumentReadUrl } from '@/api/adminUsers'

export interface CustomerRequestsPanelProps {
  entityType: CustomerRequestEntityType
  entityId: string
  /** "buyer" or "seller", used in copy. */
  customerLabel: string
  /** Bumped when the server reports a change to this record; reloads the requests. */
  refreshKey?: number
}

const KIND_LABELS: Record<CustomerRequestItemKind, string> = {
  text: 'Text answer',
  number: 'Number',
  date: 'Date',
  document: 'Document upload',
  media: 'Photos / video',
}

const STATUS_BADGE: Record<CustomerRequestStatus, 'pending' | 'blue' | 'responded' | 'red' | 'default'> = {
  pending: 'pending',
  submitted: 'blue',
  verified: 'responded',
  rejected: 'red',
  cancelled: 'default',
}

const STATUS_LABEL: Record<CustomerRequestStatus, string> = {
  pending: 'Waiting for customer',
  submitted: 'Needs review',
  verified: 'Verified',
  rejected: 'Resubmission requested',
  cancelled: 'Cancelled',
}

const emptyItem = (): NewCustomerRequestItem => ({ label: '', kind: 'document', required: true, helpText: '' })

/** Ask the buyer/seller for specific details or files, then verify or reject what they submit. */
export function CustomerRequestsPanel({ entityType, entityId, customerLabel, refreshKey = 0 }: CustomerRequestsPanelProps) {
  const [requests, setRequests] = useState<CustomerRequest[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [composing, setComposing] = useState(false)
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [items, setItems] = useState<NewCustomerRequestItem[]>([emptyItem()])

  const load = useCallback(async () => {
    const session = readAdminSession()
    if (!session?.accessToken || !entityId) return
    try {
      setRequests(await listAdminCustomerRequests(session.accessToken, entityType, entityId))
      setError(null)
    } catch (err) {
      setError(formatAdminApiError(err, 'Could not load requests.'))
    }
  }, [entityId, entityType])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  const run = async (action: (token: string) => Promise<unknown>) => {
    const session = readAdminSession()
    if (!session?.accessToken || busy) return false
    setBusy(true)
    try {
      await action(session.accessToken)
      await load()
      return true
    } catch (err) {
      setError(formatAdminApiError(err, 'Request failed.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  const submitNew = async () => {
    const cleanItems = items
      .map((item) => ({ ...item, label: item.label.trim(), helpText: item.helpText?.trim() || undefined }))
      .filter((item) => item.label)
    if (!title.trim() || cleanItems.length === 0) {
      setError('Add a title and at least one item to request.')
      return
    }
    const ok = await run((token) =>
      createAdminCustomerRequest(token, {
        entityType,
        entityId,
        title: title.trim(),
        ...(message.trim() ? { message: message.trim() } : {}),
        items: cleanItems,
      }),
    )
    if (ok) {
      setComposing(false)
      setTitle('')
      setMessage('')
      setItems([emptyItem()])
    }
  }

  const review = (requestId: string, key: string, decision: 'verified' | 'rejected') => {
    let note: string | undefined
    if (decision === 'rejected') {
      note = window.prompt(`Tell the ${customerLabel} what to fix`)?.trim()
      if (!note) return
    }
    void run((token) => reviewAdminCustomerRequest(token, requestId, [{ key, decision, ...(note ? { note } : {}) }]))
  }

  const cancel = (requestId: string) => {
    if (!window.confirm('Cancel this request? The customer will no longer see it.')) return
    void run((token) => cancelAdminCustomerRequest(token, requestId))
  }

  const openDocument = async (documentId: string) => {
    const session = readAdminSession()
    if (!session?.accessToken) return
    try {
      const { readUrl } = await getAdminDocumentReadUrl(session.accessToken, documentId)
      if (readUrl) window.open(readUrl, '_blank', 'noopener')
    } catch (err) {
      setError(formatAdminApiError(err, 'Could not open the file.'))
    }
  }

  const updateItem = (index: number, patch: Partial<NewCustomerRequestItem>) =>
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)))

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle>Requests to {customerLabel}</CardTitle>
        {!composing && (
          <Button type="button" size="sm" variant="outline" onClick={() => setComposing(true)}>
            + Request details / documents
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        {composing && (
          <div className="space-y-2 rounded-lg border border-border p-3">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What do you need? e.g. Loan sanction details *"
              className="h-9 w-full rounded-md border border-border bg-input px-3 text-sm"
            />
            <textarea
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Note to the ${customerLabel} (optional)`}
              className="w-full rounded-md border border-border bg-input px-3 py-2 text-sm"
            />
            {items.map((item, index) => (
              <div key={index} className="grid gap-2 rounded-md bg-muted/40 p-2 sm:grid-cols-[1fr_auto_auto_auto]">
                <input
                  value={item.label}
                  onChange={(e) => updateItem(index, { label: e.target.value })}
                  placeholder="Field or document name *"
                  className="h-9 rounded-md border border-border bg-input px-3 text-sm"
                />
                <select
                  value={item.kind}
                  onChange={(e) => updateItem(index, { kind: e.target.value as CustomerRequestItemKind })}
                  className="h-9 rounded-md border border-border bg-input px-2 text-sm"
                >
                  {(Object.keys(KIND_LABELS) as CustomerRequestItemKind[]).map((kind) => (
                    <option key={kind} value={kind}>
                      {KIND_LABELS[kind]}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1 text-xs">
                  <input
                    type="checkbox"
                    checked={item.required}
                    onChange={(e) => updateItem(index, { required: e.target.checked })}
                  />
                  Required
                </label>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={items.length === 1}
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                >
                  Remove
                </Button>
                <input
                  value={item.helpText ?? ''}
                  onChange={(e) => updateItem(index, { helpText: e.target.value })}
                  placeholder="Hint for the customer (optional)"
                  className="h-8 rounded-md border border-border bg-input px-3 text-xs sm:col-span-4"
                />
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setItems((prev) => [...prev, emptyItem()])}>
                + Add item
              </Button>
              <Button type="button" size="sm" disabled={busy} onClick={() => void submitNew()}>
                Send to {customerLabel}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setComposing(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {requests.length === 0 && !composing && (
          <p className="text-sm text-muted-foreground">No requests sent to the {customerLabel} yet.</p>
        )}

        {requests.map((request) => (
          <div key={request.id} className="space-y-2 rounded-lg border border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium">{request.title}</p>
                <p className="text-xs text-muted-foreground">
                  {request.referenceId} · {new Date(request.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={STATUS_BADGE[request.status]}>{STATUS_LABEL[request.status]}</Badge>
                {request.status !== 'verified' && request.status !== 'cancelled' && (
                  <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => cancel(request.id)}>
                    Cancel
                  </Button>
                )}
              </div>
            </div>
            {request.message && <p className="text-sm text-muted-foreground">{request.message}</p>}
            <ul className="space-y-2">
              {request.items.map((item) => (
                <li key={item.key} className="rounded-md bg-muted/40 p-2 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <span className="font-medium">{item.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {' '}
                        · {KIND_LABELS[item.kind]}
                        {item.required ? '' : ' · optional'}
                        {item.submissionCount > 1 ? ` · ${item.submissionCount} submissions` : ''}
                      </span>
                    </span>
                    <Badge variant={STATUS_BADGE[item.status]}>{item.status}</Badge>
                  </div>
                  {item.value && <p className="mt-1">{item.value}</p>}
                  {item.documentIds.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-2">
                      {item.documentIds.map((documentId, index) => (
                        <button
                          key={documentId}
                          type="button"
                          className="text-xs text-primary hover:underline"
                          onClick={() => void openDocument(documentId)}
                        >
                          Open file {index + 1}
                        </button>
                      ))}
                    </div>
                  )}
                  {item.reviewNote && item.status === 'rejected' && (
                    <p className="mt-1 text-xs text-red-700">Rejected: {item.reviewNote}</p>
                  )}
                  {item.status === 'submitted' && request.status !== 'cancelled' && (
                    <div className="mt-2 flex gap-2">
                      <Button type="button" size="sm" disabled={busy} onClick={() => review(request.id, item.key, 'verified')}>
                        Verify
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => review(request.id, item.key, 'rejected')}
                      >
                        Reject
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
