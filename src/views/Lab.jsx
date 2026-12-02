import { useEffect, useRef, useState } from 'react'
import { callMath } from '../domain/poker.js'
import { Card, Empty, Icon, PageHeading, TextField } from './ui.jsx'

function fileKey(file) {
  return JSON.stringify([file.name, file.size, file.lastModified])
}

function Replay({ hands, open }) {
  const [recording, setRecording] = useState(null)
  const [error, setError] = useState('')
  const [speed, setSpeed] = useState('1')
  const video = useRef(null)
  const url = useRef(null)

  useEffect(() => () => { if (url.current) URL.revokeObjectURL(url.current) }, [])

  function load(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (url.current) URL.revokeObjectURL(url.current)
    url.current = URL.createObjectURL(file)
    setError('')
    setRecording({ name: file.name, key: fileKey(file), src: url.current })
  }

  function seek(change) {
    const player = video.current
    if (!player || !Number.isFinite(player.duration)) return
    player.currentTime = Math.max(0, Math.min(player.duration, player.currentTime + change))
  }

  function keyboard(event) {
    if (event.target !== event.currentTarget) return
    if (event.key === 'ArrowLeft') { event.preventDefault(); seek(-5) }
    if (event.key === 'ArrowRight') { event.preventDefault(); seek(5) }
    if (event.key === ' ' && video.current) {
      event.preventDefault()
      if (video.current.paused) void video.current.play().catch(() => setError('No se pudo iniciar el video.'))
      else video.current.pause()
    }
  }

  const marks = recording ? hands.filter(({ payload }) => payload.videoKey === recording.key) : []
  return <Card title="Diego Replay" icon="sessions" className="replay-card">
    <label className="field"><span>Vincular una grabación local</span><input type="file" accept="video/*,.mkv" onChange={load} /></label>
    <p className="muted">El video se queda en tu dispositivo. Vuelve a elegir el mismo archivo para recuperar sus marcas.</p>
    {recording && <>
      <video ref={video} src={recording.src} controls playsInline preload="metadata"
        onLoadedMetadata={() => { video.current.playbackRate = Number(speed) }}
        onError={() => setError('El navegador no pudo reproducir ese archivo. Prueba con MP4 (H.264/AAC) o WebM compatible.')}
        onKeyDown={keyboard} aria-label="Grabación local" />
      <div className="button-row replay-controls">
        <button onClick={() => seek(-5)}>−5 s</button>
        <button onClick={() => seek(5)}>+5 s</button>
        <label className="speed">Velocidad <select value={speed} onChange={(event) => { setSpeed(event.target.value); video.current.playbackRate = Number(event.target.value) }}>
          {['0.5', '0.75', '1', '1.25', '1.5', '2'].map((value) => <option value={value} key={value}>{value}×</option>)}
        </select></label>
        <button className="primary" onClick={() => {
          if (!video.current || video.current.readyState < 1) {
            setError('Espera a que cargue la grabación para marcar el tiempo.')
            return
          }
          open('hand', { prefill: { videoKey: recording.key, videoName: recording.name, videoTime: video.current.currentTime } })
        }}>Registrar mano en este punto</button>
      </div>
      {marks.map(({ id, payload }) => <button className="text-button mark" key={id} onClick={() => {
        if (video.current?.readyState > 0) video.current.currentTime = Math.min(video.current.duration, payload.videoTime)
      }}>Ir a {payload.videoTime.toFixed(1)} s · {payload.position || payload.street}</button>)}
    </>}
    {error && <p className="error" role="alert">{error}</p>}
  </Card>
}

function PotOdds() {
  const [pot, setPot] = useState('')
  const [call, setCall] = useState('')
  const [equity, setEquity] = useState('')
  const result = pot !== '' && call !== '' ? callMath(Number(pot), Number(call), equity === '' ? null : Number(equity) / 100) : null
  return <Card title="Pot odds · Hold’em" icon="chart">
    <p className="muted">Ejercicio posterior a la sesión. Usa la misma unidad para el bote y el coste.</p>
    <div className="form-grid">
      <TextField label="Bote actual, incluida la apuesta rival" type="number" min="0" step="any" value={pot} onChange={(e) => setPot(e.target.value)} />
      <TextField label="Coste adicional de pagar" type="number" min="0.01" step="any" value={call} onChange={(e) => setCall(e.target.value)} />
      <TextField label="Equity supuesta (%, opcional)" type="number" min="0" max="100" step="any" value={equity} onChange={(e) => setEquity(e.target.value)} />
    </div>
    {result && <p role="status"><strong>Equity de equilibrio · {(result.requiredEquity * 100).toFixed(2)}%</strong>
      {result.ev != null && <><br />EV frente a foldear · {result.ev.toFixed(2)} unidades</>}</p>}
    <p className="subtle-line">Umbral = coste ÷ (bote actual + coste). EV = equity × bote final − coste. Supone showdown sin más apuestas, rake adicional ni ICM.</p>
    <details className="disclosure"><summary>Practicar con un ejemplo</summary>
      <p>El bote tiene 120 fichas y debes pagar 40. ¿Qué equity necesitas?</p>
      <details><summary>Ver solución</summary><p>40 ÷ 160 = 25%. Si tu equity fuese 30%, el call tendría EV de +8 fichas con estos supuestos.</p></details>
      <p className="subtle-line">Referencia · Michael Acevedo, <i>Modern Poker Theory</i>, apartado «Pot Odds and Outs».</p>
    </details>
  </Card>
}

export function Lab({ records, legacy, open }) {
  const [search, setSearch] = useState('')
  const [pendingOnly, setPendingOnly] = useState(false)
  const hands = records.filter(({ kind }) => kind === 'hand')
  const results = hands.filter(({ payload: item }) => {
    const haystack = [...(item.cards ?? []), item.street, item.note, item.position, ...(item.tags ?? [])].join(' ').toLowerCase()
    return (!pendingOnly || !item.reviewed) && haystack.includes(search.toLowerCase().trim())
  })
  const leaks = legacy?.filter(({ type }) => type === 'leak') ?? []
  return <>
    <PageHeading title="Laboratorio" subtitle="Revisa después de jugar." />
    <div className="dashboard-grid">
      <Replay hands={hands} open={open} />
      <Card title="Biblioteca de manos" icon="note" action={<button className="text-button" onClick={() => open('hand')}>Registrar mano</button>}>
        <TextField label="Buscar por carta, posición, etiqueta o nota" value={search} onChange={(event) => setSearch(event.target.value)} type="search" />
        <label className="check"><input type="checkbox" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} />Solo pendientes</label>
        {results.length ? <ul className="plain-list">{results.map((record) => {
          const item = record.payload
          return <li key={record.id}><button className="record-button" onClick={() => open('hand', { existing: record })}>
            <span><strong>{item.cards?.filter(Boolean).join(' ') || 'Mano'} · {item.street}</strong>
              <span className="note-preview">{[item.position, item.decision, item.note, ...item.tags].filter(Boolean).join(' · ')}</span></span>
            <span>{item.reviewed ? 'Revisada' : 'Pendiente'}</span>
          </button></li>
        })}</ul> : <Empty>Sin manos en esta selección.</Empty>}
      </Card>
      <PotOdds />
      {leaks.length > 0 && <Card title="Notas técnicas anteriores" icon="note">
        <details className="disclosure"><summary>Ver {leaks.length} notas</summary>
          <ul className="plain-list">{leaks.map((item) => <li key={item.id}><strong>{item.buyin} · {item.date}</strong><span>{item.note}</span></li>)}</ul>
        </details>
      </Card>}
    </div>
  </>
}
