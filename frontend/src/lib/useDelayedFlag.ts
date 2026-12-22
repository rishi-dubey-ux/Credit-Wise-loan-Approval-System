import { useEffect, useState } from 'react'

/** How long a backend request may take before we explain that the server is waking up. */
export const WAKE_NOTICE_DELAY_MS = 4_000

/**
 * True once `active` has stayed true for `delayMs`; false again as soon as it turns off.
 * Used to show "waking up the server" only when a request is genuinely slow.
 */
export function useDelayedFlag(active: boolean, delayMs: number = WAKE_NOTICE_DELAY_MS): boolean {
  const [elapsed, setElapsed] = useState(false)
  useEffect(() => {
    if (!active) return
    const id = window.setTimeout(() => setElapsed(true), delayMs)
    return () => {
      window.clearTimeout(id)
      setElapsed(false)
    }
  }, [active, delayMs])
  return active && elapsed
}
