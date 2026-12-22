import { useMemo, useState } from 'react'
import { documentIds, routineId, withOccurrence } from '../domain/personal.js'
import { LayoutDialog, ProfileDialog, RoutineDialog } from './PersonalDialogs.jsx'
import { OccurrenceDialog, PersonalAgenda } from './PersonalAgenda.jsx'
import { Today } from './Today.jsx'

export function PersonalSpace({ lifeRows, session, page, today, records, rawRecords, documents, pending, saveBatch, model, open, navigate, initialView, initialDialog, settings, conflicts }) {
  const [dialog, setDialog] = useState(() => initialDialog ? {kind: initialDialog, documents, day: today} : null)
  const [notice, setNotice] = useState('')
  const queued = new Set(pending.map(item => item.p_id))
  // Personal views can show locally queued edits immediately. The financial model
  // continues to read only confirmed rows. Rejected writes remain in Settings.
  const visible = useMemo(() => {
    const activities = new Map(records.map(row => [row.id, row]))
    const forms = { ...documents }
    for (const write of pending) {
      if (conflicts[write.p_mutation]) continue
      const row = { id: write.p_id, kind: write.p_kind, payload: write.p_payload, revision: write.p_revision }
      if (row.kind === 'activity') activities.set(row.id, row)
      if (row.kind === 'journal' && documentIds[row.payload.personalDocument] === row.id) forms[row.payload.personalDocument] = row
    }
    return { records: Array.from(activities.values()), documents: forms }
  }, [records, documents, pending, conflicts])
  function show(kind, day = today) {
    if (!rawRecords) { setNotice('Conecta tu cuenta para cargar los registros.'); return }
    if (queued.has(documentIds[kind])) { setNotice('Este registro espera confirmación. Puedes consultar la cola en Configuración.'); return }
    setNotice('')
    setDialog({ kind, day, documents: visible.documents })
  }
  const close = () => setDialog(null)
  async function write(entries) {
    if (!rawRecords) throw new Error('Conecta tu cuenta antes de guardar.')
    if (entries.some(e => queued.has(e.existing?.id))) throw new Error('Hay un cambio pendiente para este registro. Consulta Configuración.')
    await saveBatch(entries)
    setNotice('')
  }
  function documentWrite(key, data) {
    const previous = dialog.documents[key]
    if (previous && previous.revision === 0) throw new Error('Espera la confirmación de la plantilla y vuelve a abrirla.')
    return { kind: 'journal', payload: { personalDocument: key, data, day: previous?.payload.day ?? today,
      note: key === 'profile' ? 'Ficha de perfil privado' : key === 'layout' ? 'Preferencias de Hoy' : 'Plantilla de rutina' },
      existing: previous ?? { id: documentIds[key], revision: 0 } }
  }
  const commit = (key, data) => write([documentWrite(key, data)])
  async function apply(key, value, day, stored) {
    const entries = []
    if (JSON.stringify(stored) !== JSON.stringify(value)) entries.push(documentWrite(key, value))
    for (const [i, step] of value.steps.entries()) {
      const id = await routineId(key, day, step.slot)
      if (rawRecords.some(r => r.id === id) || queued.has(id)) continue
      entries.push({ kind: 'activity', existing: { id, revision: 0 },
        payload: { title: step.title, category: step.category, time: step.time, planned: step.planned, priority: step.priority,
          routineKey: key, routineIndex: i, day, completed: {}, repeat: false, habit: false } })
    }
    if (!entries.length) { setNotice('Esta rutina ya está aplicada a la fecha elegida.'); return }
    await write(entries)
  }
  const persist = (record, payload) => write([{ kind: record.kind, payload, existing: record }])
  const detail = entry => setDialog({ kind: 'occurrence', entry })
  async function update(e, patch) {
    try { await persist(e.record, withOccurrence(e.record.payload, e.source, patch)) }
    catch (err) { setNotice(err.message) }
  }
  const props = { today, records: visible.records, open, detail, update, pending: queued }
  return <>
    {notice && <p role="status" className="notice">{notice}</p>}
    {page === 'home' ? <Today lifeRows={lifeRows} session={session} {...props} {...{ documents: visible.documents, model, navigate, show }} /> :
      <PersonalAgenda {...props} initialView={initialView} settings={settings} routine={day => show('routine', day)} />}
    {dialog?.kind === 'routine' && <RoutineDialog {...{ documents: dialog.documents, day: dialog.day, commit, apply, close }} />}
    {dialog?.kind === 'profile' && <ProfileDialog data={dialog.documents.profile?.payload.data} {...{ commit, close }} />}
    {dialog?.kind === 'layout' && <LayoutDialog data={dialog.documents.layout?.payload.data} {...{ commit, close }} />}
    {dialog?.kind === 'occurrence' && <OccurrenceDialog entry={dialog.entry} {...{ open, close, persist, pending: queued }} />}
  </>
}
