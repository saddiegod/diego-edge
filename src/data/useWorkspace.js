import { useCallback, useEffect, useRef, useState } from 'react'
import { queueWrites, readSnapshot, readWrites, removeWrite, writeSnapshot } from './cache.js'
import { fetchSnapshot, sendWrite } from './repository.js'

export function useWorkspace(owner) {
  const [snapshot, setSnapshot] = useState(null)
  const [pending, setPending] = useState([])
  const [conflicts, setConflicts] = useState({})
  const [status, setStatus] = useState('Cargando tus datos…')
  const [loaded, setLoaded] = useState(false)
  const trigger = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let currentSnapshot = null
    let running = false
    let rerun = false
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('diego:' + owner) : null

    async function synchronize() {
      if (signal.aborted) return
      if (running) {
        rerun = true
        return
      }
      running = true
      try {
        if (!currentSnapshot) {
          currentSnapshot = await readSnapshot(owner)
          if (!signal.aborted && currentSnapshot) setSnapshot(currentSnapshot)
        }
        const writes = await readWrites(owner)
        if (signal.aborted) return
        setPending(writes)
        if (!navigator.onLine) {
          setStatus('Sin conexión')
          return
        }
        setStatus('Sincronizando…')
        const rejected = {}
        let writeError = null
        for (const write of writes.sort((a, b) => a.queuedAt - b.queuedAt)) {
          try {
            const saved = await sendWrite(write, signal)
            if (signal.aborted) return
            if (saved) {
              await removeWrite(write.p_mutation)
              if (currentSnapshot?.records) {
                currentSnapshot = {
                  ...currentSnapshot,
                  records: [...currentSnapshot.records.filter((record) => record.id !== saved.id), saved],
                }
                await writeSnapshot(owner, currentSnapshot)
                if (!signal.aborted) setSnapshot(currentSnapshot)
              }
            } else {
              rejected[write.p_mutation] = {
                conflict: true,
                message: 'Tu cambio no se aplicó porque hay una versión diferente en la nube.',
              }
            }
          } catch (error) {
            if (error.rejected) {
              rejected[write.p_mutation] = { conflict: false, message: 'La base rechazó este registro. Puedes exportarlo antes de quitarlo.' }
              continue
            }
            writeError = error.message
            break
          }
        }
        if (signal.aborted) return
        const fresh = await fetchSnapshot(owner, signal, currentSnapshot ?? {})
        const remaining = await readWrites(owner)
        if (signal.aborted) return
        currentSnapshot = fresh
        setSnapshot(fresh)
        setPending(remaining)
        setConflicts(rejected)
        setStatus(writeError || remaining.length ? 'Cambios pendientes de sincronizar' :
          Object.keys(fresh.errors).length ? 'Datos parcialmente disponibles' : 'Sincronizado')
        await writeSnapshot(owner, fresh)
      } catch {
        if (!signal.aborted) setStatus('No se pudo acceder a la sincronización o al almacenamiento local')
      } finally {
        running = false
        if (!signal.aborted) {
          setLoaded(true)
          if (rerun) {
            rerun = false
            void synchronize()
          }
        }
      }
    }

    const refreshVisible = () => {
      if (document.visibilityState === 'visible') void synchronize()
    }
    trigger.current = (broadcast) => {
      if (broadcast) channel?.postMessage('refresh')
      return synchronize()
    }
    void synchronize()
    if (channel) channel.onmessage = () => void synchronize()
    window.addEventListener('online', synchronize)
    window.addEventListener('offline', synchronize)
    document.addEventListener('visibilitychange', refreshVisible)
    const interval = setInterval(refreshVisible, 45000)
    return () => {
      controller.abort()
      channel?.close()
      window.removeEventListener('online', synchronize)
      window.removeEventListener('offline', synchronize)
      document.removeEventListener('visibilitychange', refreshVisible)
      clearInterval(interval)
      trigger.current = null
    }
  }, [owner])

  const saveBatch = useCallback(async (entries) => {
    if (!entries.length) return
    const writes = entries.map(({ kind, payload, existing }) => ({
      owner, p_id: existing?.id ?? crypto.randomUUID(), p_kind: kind, p_payload: payload,
      p_revision: existing?.revision ?? 0, p_mutation: crypto.randomUUID(), queuedAt: Date.now(),
    }))
    await queueWrites(writes)
    setPending(items => [...items, ...writes])
    void trigger.current?.(true)
  }, [owner])

  const save = useCallback((kind, payload, existing) => saveBatch([{ kind, payload, existing }]), [saveBatch])

  const discard = useCallback(async (mutation) => {
    await removeWrite(mutation)
    setPending((items) => items.filter((item) => item.p_mutation !== mutation))
    void trigger.current?.(true)
  }, [])

  const refresh = useCallback(() => trigger.current?.(), [])
  return { snapshot, pending, conflicts, loaded, status, save, saveBatch, refresh, discard }
}
