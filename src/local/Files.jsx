import { useState } from 'react'
import { backup, merge, unpack } from './store.js'
import { exportJson } from '../data/export.js'
export function Files({ state, update, today }) {
  const [notice, set] = useState('')
  async function restore(event) {
    const file = event.target.files[0]
    if (!file) return
    event.target.value = ''
    try {
      const incoming = await unpack(JSON.parse(await file.text()))
      const next = merge(state, incoming)
      const amount =
        next.records.length +
        next.legacySessions.length -
        state.records.length -
        state.legacySessions.length
      if (!confirm('¿Combinar este respaldo? ' + amount + ' registros y sesiones nuevos.')) return
      await update(() => next)
      set('Respaldo restaurado.')
    } catch (e) {
      set(e instanceof SyntaxError ? 'Archivo JSON inválido.' : e.message)
    }
  }
  return (
    <>
      <button
        className="row"
        onClick={async () => {
          try {
            exportJson(await backup(state), today)
          } catch (e) {
            set(e.message)
          }
        }}
      >
        Exportar respaldo <span>JSON ↓</span>
      </button>
      <label className="row file">
        Importar respaldo <span>Archivos ↑</span>
        <input type="file" accept=".json,application/json" onChange={restore} />
      </label>
      <p className="fine">
        Solo en este dispositivo. Guarda el JSON en Archivos antes de borrar datos de Safari o cambiar de
        teléfono. Contiene tus datos sin cifrar.
      </p>
      {notice && <p role="status">{notice}</p>}
    </>
  )
}
