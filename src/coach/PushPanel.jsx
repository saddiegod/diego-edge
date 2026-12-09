import { Capacitor } from '@capacitor/core'
import { LocalAlerts } from './LocalAlerts.jsx'
import { useState } from 'react'
import { instantAt } from '../domain/dates.js'
import { publicKey, pushAvailable, subscribe, schedule, cancel, listJobs, revoke } from './push.js'
export function PushPanel({ owner }) {
  const [notice, setNotice] = useState(''),
    [jobs, setJobs] = useState([]),
    [busy, setBusy] = useState(false)
  async function run(fn, msg) {
    setBusy(true)
    try {
      await fn()
      setJobs(await listJobs(owner))
      setNotice(msg)
    } catch (e) {
      setNotice(e.message)
    } finally {
      setBusy(false)
    }
  }
  if (Capacitor.getPlatform() === "ios") return <LocalAlerts />
  return (
    <section className="coach-section">
      <h2>Avisos del dispositivo</h2>
      {!pushAvailable() ? (
        <p>
          {!publicKey
            ? 'El envío Web Push está pendiente de configuración en este despliegue.'
            : 'Este navegador no ofrece Web Push aquí. En iPhone abre la PWA instalada desde la pantalla de inicio.'}
        </p>
      ) : (
        <>
          <p>Permiso: {Notification.permission}. Los avisos muestran un texto discreto.</p>
          <fieldset className="coach-fields" disabled={busy}>
            <button onClick={() => run(() => subscribe(owner), 'Dispositivo suscrito.')}>
              Activar este dispositivo
            </button>
            <form
              className="coach-fields"
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                void run(
                  () => schedule(owner, crypto.randomUUID(), instantAt(f.get('when')), f.get('category')),
                  'Recordatorio programado.',
                )
              }}
            >
              <label>
                Recordatorio
                <select name="category">
                  {['Descanso', 'Entrenamiento', 'Agenda', 'Concentración'].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                Fecha y hora de Ciudad de México
                <input type="datetime-local" name="when" required />
              </label>
              <button>Programar aviso</button>
            </form>
            <button
              onClick={() =>
                run(
                  () => schedule(owner, crypto.randomUUID(), Date.now() + 5000, 'Prueba'),
                  'Prueba en la cola del servidor.',
                )
              }
            >
              Enviar prueba
            </button>
            <button onClick={() => run(async () => {}, 'Lista actualizada.')}>
              Consultar recordatorios
            </button>
            <button onClick={() => run(() => revoke(owner), 'Dispositivo revocado.')}>
              Revocar este dispositivo
            </button>
          </fieldset>
          <ul>
            {jobs.map((j) => (
              <li key={j.id}>
                {j.category} ·{' '}
                {new Date(j.due_at).toLocaleString('es-MX', { timeZone: 'America/Mexico_City' })} CDMX ·{' '}
                {j.status}
                {j.status === 'pending' && (
                  <button onClick={() => run(() => cancel(owner, j.id), 'Recordatorio cancelado.')}>
                    Cancelar
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  )
}
