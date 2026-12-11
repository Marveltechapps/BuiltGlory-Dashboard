import { useEffect, useState } from 'react'
import { Button } from '@/components/base/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/base/card'
import { formatAdminApiError, readAdminSession } from '@/api/admin'
import { formatPrice, listAdminPayments, verifyAdminPayment, type AdminPayment } from '@/api/adminSales'

/**
 * Token payments the buyer submitted before the deal reached Token Payment (possible with older apps).
 * They can only be rejected here; verifying one needs the deal confirmed and moved to Token Payment first.
 */
export function EarlyTokenPaymentNotice({ dealId, refreshKey }: { dealId: string; refreshKey?: number }) {
  const [payments, setPayments] = useState<AdminPayment[]>([])
  const [rejecting, setRejecting] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const session = readAdminSession()
    if (!session?.accessToken) return
    let cancelled = false
    void listAdminPayments(session.accessToken, { dealId, type: 'token', status: 'pending', limit: 20, sort: 'newest' })
      .then((result) => {
        if (!cancelled) setPayments(result.data.filter((payment) => payment.status === 'pending'))
      })
      .catch(() => {
        if (!cancelled) setPayments([])
      })
    return () => {
      cancelled = true
    }
  }, [dealId, refreshKey])

  if (payments.length === 0) return null

  const reject = async (paymentId: string) => {
    const notes = reason.trim()
    if (!notes) {
      setError('Enter a rejection reason. The buyer sees it.')
      return
    }
    const session = readAdminSession()
    if (!session?.accessToken) {
      setError('Admin session expired. Please sign in again.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await verifyAdminPayment(session.accessToken, paymentId, { decision: 'rejected', notes })
      setPayments((current) => current.filter((payment) => payment.id !== paymentId))
      setRejecting(null)
      setReason('')
    } catch (err) {
      setError(formatAdminApiError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="mb-6 border-amber-300 bg-amber-50">
      <CardHeader>
        <CardTitle className="text-amber-900">Token payment submitted before Token Payment</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-amber-900">
          The buyer submitted this payment while the deal had not reached Token Payment. It is not verified and has
          not changed the deal or the property. To accept it, confirm the deal and move it to Token Payment, then
          verify it there. Otherwise reject it with a reason.
        </p>
        {payments.map((payment) => (
          <div key={payment.id} className="space-y-2 rounded-md border border-amber-200 bg-white p-3">
            <p className="font-medium text-foreground">
              {formatPrice(payment.amount)} · {payment.method || 'unknown method'} · {payment.referenceId}
            </p>
            <p className="text-muted-foreground">
              Submitted {new Date(payment.submittedAt || payment.createdAt).toLocaleString('en-IN')} · Pending
              verification
              {payment.transactionReference ? ` · Ref ${payment.transactionReference}` : ''}
            </p>
            {rejecting === payment.id ? (
              <div className="space-y-2">
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason shown to the buyer *"
                  className="w-full rounded-md border border-border bg-input px-3 py-2 text-sm"
                />
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="destructive" disabled={busy} onClick={() => void reject(payment.id)}>
                    Confirm rejection
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      setRejecting(null)
                      setReason('')
                      setError(null)
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <Button type="button" size="sm" variant="outline" onClick={() => setRejecting(payment.id)}>
                Reject payment
              </Button>
            )}
          </div>
        ))}
        {error && <p className="text-xs text-red-600">{error}</p>}
      </CardContent>
    </Card>
  )
}
