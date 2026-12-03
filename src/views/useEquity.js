import { useEffect, useRef, useState } from 'react'

export function useEquity() {
  const running = useRef(null)
  const [pending, setPending] = useState(false)
  useEffect(() => () => running.current?.terminate(), [])

  function calculate(input) {
    if (running.current) return Promise.reject(new Error('Hay un cálculo en curso.'))
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('../domain/equity.worker.js', import.meta.url), { type: 'module' })
      running.current = worker
      setPending(true)

      function finish() {
        worker.terminate()
        running.current = null
        setPending(false)
      }
      worker.onmessage = ({ data }) => {
        finish()
        if (data.error) reject(new Error(data.error))
        else resolve(data)
      }
      worker.onerror = () => {
        finish()
        reject(new Error('No se pudo abrir el motor de equity. Recarga Diego e inténtalo de nuevo.'))
      }
      worker.postMessage(input)
    })
  }
  return { calculate, pending }
}

export function equitySummary(report) {
  return [
    report.method === 'exact' ? 'Enumeración exacta' : 'Estimación Monte Carlo',
    'Equity ' + (report.equity * 100).toFixed(2) + '% · empate ' + (report.tie * 100).toFixed(2) + '%',
    report.trials + ' evaluaciones · ' + report.blocked + ' combinaciones bloqueadas',
    report.error != null && 'Error muestral aproximado (95 %): ±' + (report.error * 100).toFixed(2) + ' puntos porcentuales',
  ].filter(Boolean)
}
