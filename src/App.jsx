import { Memory, Archive } from './local/Memory.jsx'
import { useEffect, useState, lazy, Suspense } from 'react'
import { read, commit, write } from './local/store.js'
import { Day } from './local/Day.jsx'
import { Files } from './local/Files.jsx'
import { Icon } from './views/ui.jsx'
import { dateTimeAt } from './domain/dates.js'
import { Life } from './life/Life.jsx'
import './local/design.css'
const Poker = lazy(() => import('./local/Poker.jsx').then((m) => ({ default: m.Poker })))
const Editor = lazy(() => import('./views/Editors.jsx').then((m) => ({ default: m.Editor })))
const tabs = ['Hoy', 'Dinero', 'Póker', 'Más']
const spaces = ['Dinero', 'Universidad', 'Proyectos', 'Compras']
export default function App() {
  const [state, set] = useState(null)
  const [text, setText] = useState('')
  const [page, setPage] = useState('Hoy')
  const [currency, unit] = useState('MXN')
  const [stamp, tick] = useState(() => dateTimeAt())
  const [modal, show] = useState(null)
  const [error, warn] = useState('')
  const [today, clock] = stamp.split('T')
  useEffect(() => {
    const refresh = () => {
      tick(dateTimeAt())
      read()
        .then((data) => set((prev) => (prev && prev.serial > data.serial ? prev : data)))
        .catch(() => warn('No se pudo abrir el almacenamiento local.'))
    }
    refresh()
    const id = setInterval(() => tick(dateTimeAt()), 10000)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  if (!state) return <main role="status">{error}</main>
  function go(name, code) {
    unit(code || state.memory?.primary || 'MXN')
    setPage(name)
    window.scrollTo(0, 0)
  }
  async function update(fn) {
    set(await commit(state.serial, fn))
  }
  const save = (kind, payload, existing) => update((s) => write(s, kind, payload, existing))
  const records = state.records.filter((r) => !r.payload.voided)
  const rows = records
    .filter((r) => r.payload.lifeV1)
    .map((r) => ({ ...r.payload.lifeV1, id: r.id, revision: r.revision }))
  const settings = records.find((x) => x.kind === 'settings')?.payload ?? {
    opening:
      state.legacySettings?.base_capital?.poker != null
        ? Math.round(Number(state.legacySettings.base_capital.poker) * 100)
        : null,
    reserve: 0,
  }
  const open = (kind, context = {}) => show({ kind, context })
  const memory = state.memory || {}
  const notes = records.filter(
    (x) =>
      x.kind === 'journal' && !x.payload.lifeV1 && !x.payload.personalDocument && !x.payload.healthType,
  )
  const active = tabs.includes(page) ? page : 'Más'
  return (
    <div className="studio">
      <main key={page}>
        {active === 'Más' && page !== 'Más' && (
          <button className="back" onClick={() => go('Más')}>
            ‹ Más
          </button>
        )}
        {page === 'Hoy' && (
          <Day {...{ today, clock, records, rows, save, go, memory, update, text, setText }} />
        )}
        {page === 'Memoria' && <Memory {...{ memory, rows, update }} />}
        {page === 'Cronología' && <Archive records={records} legacy={state.legacySessions} />}
        {spaces.includes(page) && (
          <Life
            {...{ memory, records, update }}
            rows={rows}
            today={today}
            available
            initial={page === 'Dinero' && currency === 'USD' ? 'USD' : page}
            save={(x, data) =>
              save(
                'journal',
                {
                  day: data.day || records.find((r) => r.id === x.id)?.payload.day || today,
                  lifeV1: {
                    ...data,
                    type: x.type,
                    ...(x.monthly && data.group === 'Suscripción'
                      ? { monthly: true, ...(x.due === data.due && x.anchor ? { anchor: x.anchor } : {}) }
                      : {}),
                  },
                },
                x.id ? x : null,
              )
            }
          />
        )}
        {page === 'Más' && (
          <>
            <h1>Más</h1>
            {['Cronología', 'Diario', 'Proyectos', 'Universidad', 'Compras', 'Memoria', 'Respaldos'].map(
              (name) => (
                <button key={name} className="row" onClick={() => go(name)}>
                  {name}
                  <span>›</span>
                </button>
              ),
            )}
          </>
        )}
        {page === 'Diario' && (
          <>
            <h1>Diario</h1>
            <button className="add" onClick={() => open('journal')}>
              ＋ Escribir
            </button>
            {notes.map((n) => (
              <button key={n.id} className="row note" onClick={() => open('journal', { existing: n })}>
                {n.payload.day}
                <span>{n.payload.note?.slice(0, 85)}</span>
              </button>
            ))}
          </>
        )}
        {page === 'Respaldos' && (
          <>
            <h1>Respaldos</h1>
            <Files {...{ state, update, today }} />
          </>
        )}
        <Suspense fallback={<p>Abriendo…</p>}>
          {page === 'Póker' && <Poker {...{ state, settings, today, open, records }} />}
          {modal && (
            <Editor
              {...modal}
              {...{ today, records, save, settings }}
              active
              close={(_, next) => show(next ? { kind: modal.kind, context: {} } : null)}
              minimize={() => show(null)}
            />
          )}
        </Suspense>
      </main>
      <nav className="dock">
        {tabs.map((name, i) => (
          <button key={name} aria-current={active === name ? 'page' : undefined} onClick={() => go(name)}>
            {i === 3 ? <b aria-hidden="true">•••</b> : <Icon name={['home', 'wallet', 'chart'][i]} />}
            {name}
          </button>
        ))}
      </nav>
    </div>
  )
}
