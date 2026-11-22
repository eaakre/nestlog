import { useEffect, useRef } from 'react'

// Phones pause a web app's live connection when it leaves the foreground, so changes
// made meanwhile (e.g. your partner starting a timer) are never delivered. This reruns
// `refresh` when the app comes back, when the network returns, and every `intervalMs`
// while the app is open, so the screen is never more than a short interval behind.
export function useLiveRefresh(refresh: () => unknown, intervalMs = 45000) {
  const latest = useRef(refresh)
  latest.current = refresh

  useEffect(() => {
    let last = 0
    const run = () => {
      const now = Date.now()
      if (now - last < 2000) return // visibility + focus often fire together
      last = now
      void latest.current()
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') run()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', run)
    window.addEventListener('pageshow', run)
    window.addEventListener('online', run)
    const timer = window.setInterval(onVisible, intervalMs)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', run)
      window.removeEventListener('pageshow', run)
      window.removeEventListener('online', run)
      window.clearInterval(timer)
    }
  }, [intervalMs])
}
