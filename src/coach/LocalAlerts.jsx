import { useState } from 'react'
import { LocalNotifications } from '@capacitor/local-notifications'

export function LocalAlerts() {
  const [status, setStatus] = useState('')
  async function refresh(action) {
    try {
      if (action === 'test') {
        const permission = await LocalNotifications.requestPermissions()
        if (permission.display !== 'granted') throw new Error('Permiso de notificaciones desactivado.')
        await LocalNotifications.schedule({ notifications: [{
          id: 91001, title: 'Diego', body: 'Terminó el aviso de prueba.',
          schedule: { at: new Date(Date.now() + 15000) },
        }] })
      } else if (action === 'cancel') {
        await LocalNotifications.cancel({ notifications: [{ id: 91001 }] })
      }
      const { notifications } = await LocalNotifications.getPending()
      const { display } = await LocalNotifications.checkPermissions()
      setStatus('Permiso: ' + display + ' · Pendientes: ' + notifications.length)
    } catch (error) { setStatus(error.message) }
  }
  return <section className="coach-section"><h2>Avisos locales del iPhone</h2>
    <button onClick={() => refresh()}>Consultar permisos y pendientes</button>
    <button onClick={() => refresh('test')}>Probar aviso en 15 segundos</button>
    <button onClick={() => refresh('cancel')}>Cancelar prueba</button>
    <p role="status">{status}</p></section>
}
