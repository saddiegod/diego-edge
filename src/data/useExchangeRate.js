import { useEffect, useState } from 'react'

const key = 'diego:USD-MXN:v1'
export function useExchangeRate(enabled) {
  const [rate, setRate] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
  })
  useEffect(() => {
    if (!enabled) return
    let controller
    async function refresh() {
      controller?.abort()
      controller = new AbortController()
      try {
        const response = await fetch('https://api.frankfurter.dev/v1/latest?base=USD&symbols=MXN', {
          signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
        })
        if (!response.ok) return
        const { date, rates } = await response.json()
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(rates?.MXN) || rates.MXN <= 0) return
        const next = { date, mxn: rates.MXN }
        setRate(next)
        localStorage.setItem(key, JSON.stringify(next))
      } catch {
        // Preserve the last available rate.
      }
    }
    void refresh()
    window.addEventListener('online', refresh)
    return () => {
      controller?.abort()
      window.removeEventListener('online', refresh)
    }
  }, [enabled])
  return rate
}
