import { useEffect, useRef, useState } from 'react'
import { readTimer, writeTimer } from './cache.js'

export function useTimer(owner) {
  const [state, setState] = useState(null)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const busy = useRef(false)
  useEffect(() => {
    let cancelled = false
    readTimer(owner).then((saved) => {
      if (!cancelled) { setState(saved ?? null); setReady(true) }
    }).catch(() => {
      if (!cancelled) setError('El almacenamiento del cronómetro no está disponible.')
    })
    return () => { cancelled = true }
  }, [owner])
  async function update(next) {
    if (!ready || busy.current) return false
    busy.current = true
    try {
      await writeTimer(owner, next)
      setState(next)
      setError('')
      return true
    } catch {
      setError('No se pudo guardar el estado del cronómetro.')
      return false
    } finally {
      busy.current = false
    }
  }
  return { state, error, ready, update }
}

