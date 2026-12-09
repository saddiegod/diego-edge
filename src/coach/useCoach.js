import { useEffect, useState } from 'react'
import { changeDraft, readTimer } from '../data/cache.js'

export function useCoach(owner) {
  const key = 'coach:' + owner
  const [session, setSession] = useState(undefined)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const refresh = () =>
      readTimer(key)
        .then((v) => {
          if (active) setSession(v ?? null)
        })
        .catch(() => setError('No se pudo leer el temporizador local.'))
    void refresh()
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [key])
  async function put(value) {
    const next = await changeDraft(key, (previous) => {
      if (previous?.id !== session?.id || previous?.version !== session?.version)
        throw new Error('Otra pestaña cambió el temporizador. Vuelve a abrir Coach.')
      return { ...value, version: (previous?.version ?? 0) + 1 }
    })
    setSession(next)
  }
  return { session, put, clear: () => setSession(null), error, setError }
}
