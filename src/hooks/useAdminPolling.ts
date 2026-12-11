import { useEffect, useRef } from 'react'

type UseAdminPollingOptions = {
  enabled?: boolean
  intervalMs?: number
  pause?: boolean
  refresh: () => Promise<void> | void
}

export function useAdminPolling({
  enabled = true,
  intervalMs = 15000,
  pause = false,
  refresh,
}: UseAdminPollingOptions) {
  const refreshRef = useRef(refresh)
  const inFlightRef = useRef(false)
  const failureCountRef = useRef(0)

  useEffect(() => {
    refreshRef.current = refresh
  }, [refresh])

  useEffect(() => {
    if (!enabled) return

    let timer: number | undefined
    let cancelled = false

    const run = async () => {
      if (cancelled || document.hidden || pause || inFlightRef.current) return
      inFlightRef.current = true
      try {
        await refreshRef.current()
        failureCountRef.current = 0
      } catch {
        failureCountRef.current += 1
      } finally {
        inFlightRef.current = false
      }
    }

    const schedule = () => {
      window.clearTimeout(timer)
      if (cancelled || document.hidden || pause) return
      const delay = Math.min(intervalMs * 2 ** failureCountRef.current, 60000)
      timer = window.setTimeout(() => {
        void run().finally(schedule)
      }, delay)
    }

    const onVisibility = () => {
      if (document.hidden) {
        window.clearTimeout(timer)
        return
      }
      void run().finally(schedule)
    }

    const onOnline = () => {
      failureCountRef.current = 0
      void run().finally(schedule)
    }

    if (!document.hidden && !pause) {
      schedule()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', onOnline)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('online', onOnline)
    }
  }, [enabled, intervalMs, pause])
}

/**
 * Next record after a background refresh, keeping the previous object for every top-level field whose content
 * did not change. Stage forms re-seed from sub-objects (e.g. `deal.fullPayment`), so unchanged ones must keep
 * their identity or an unrelated update would wipe what the admin is filling in.
 */
export function mergeRefreshedRecord<T extends object>(current: T | null, next: T): T {
  if (!current) return next
  if (JSON.stringify(current) === JSON.stringify(next)) return current
  const merged = { ...next } as Record<string, unknown>
  const previous = current as Record<string, unknown>
  for (const key of Object.keys(merged)) {
    const value = merged[key]
    if (value !== null && typeof value === 'object' && JSON.stringify(value) === JSON.stringify(previous[key])) {
      merged[key] = previous[key]
    }
  }
  return merged as T
}

export function useFormEditingActive() {
  const editingRef = useRef(false)

  useEffect(() => {
    const isFormTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false
      const tag = target.tagName
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
    }
    const onFocusIn = (event: FocusEvent) => {
      editingRef.current = isFormTarget(event.target)
    }
    const onFocusOut = () => {
      window.setTimeout(() => {
        editingRef.current = isFormTarget(document.activeElement)
      }, 0)
    }
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    return () => {
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
    }
  }, [])

  return editingRef
}
