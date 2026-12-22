import { weekTotals } from '../domain/planning.js'
import {
  tournamentStats,
  ledger,
  usd,
  financialHistory,
  financeWindow,
  TRANSACTIONS,
} from '../domain/finance.js'
import { FinanceChart } from '../views/FinanceChart.jsx'
export function Poker({ state, records, settings, today, open }) {
  const model = ledger(settings, records, state.legacySessions, state.financialHistory)
  const series = financialHistory(model.events, settings.opening, financeWindow(today, 'all', model.events))
  const existing = records.find((r) => r.kind === 'settings')
  const minutes = weekTotals(
    today,
    [],
    records.filter((x) => x.kind === 'session'),
  ).poker.actual
  const stats = tournamentStats(records.filter((r) => r.kind === 'tournament').map((r) => r.payload))
  const history = records
    .filter((x) => ['transaction', 'session', 'tournament'].includes(x.kind))
    .sort((a, b) => String(b.payload.day).localeCompare(String(a.payload.day)))
  return (
    <>
      <h1>Póker</h1>
      <section className="poker-total">
        <small>Bankroll · USD</small>
        {model.balance == null ? (
          <button className="row" onClick={() => open('settings', { capitalOnly: true, existing })}>
            Capital inicial <span>＋</span>
          </button>
        ) : (
          <h2>{usd(model.balance)}</h2>
        )}
        {series && model.events.length > 0 && (
          <details>
            <summary>Evolución</summary>
            <FinanceChart series={series} mode="balance" resolution="movements" open={open} />
          </details>
        )}
        {model.events.length > 0 && (
          <p>
            Juego {usd(model.totals.play)} · En curso {usd(model.totals.exposure)}
          </p>
        )}
      </section>
      {settings.pauseUntil >= today && <p>Pausa voluntaria hasta {settings.pauseUntil}</p>}
      {settings.limit > 0 && (
        <p>
          {Math.round(minutes)} de {settings.limit} min esta semana
        </p>
      )}
      {settings.moneyLimit > 0 && model.totals.exposure >= settings.moneyLimit && (
        <p>Alcanzaste el límite de entradas simultáneas.</p>
      )}
      {settings.reserve > 0 && model.balance != null && model.balance <= settings.reserve && (
        <p>Has alcanzado tu reserva.</p>
      )}
      <div className="life-controls">
        <button onClick={() => open('tournament')}>＋ Torneo</button>
        <button onClick={() => open('transaction')}>Movimiento</button>
        <button onClick={() => open('session')}>Sesión</button>
      </div>
      {model.balance != null && (
        <button className="row" onClick={() => open('settings', { existing, prefill: settings })}>
          Capital y límites<span>›</span>
        </button>
      )}
      {stats.completed > 0 && (
        <details>
          <summary>Resultados · {stats.completed} torneos</summary>
          <p>
            {stats.entries} entradas · {usd(stats.invested)} invertidos · {usd(stats.awards)} cobrados
          </p>
          <p>
            Neto {usd(stats.profit)} · ROI {stats.roi == null ? '—' : (stats.roi * 100).toFixed(1) + '%'}
          </p>
        </details>
      )}
      {history.map((r) => (
        <button
          className="row"
          key={r.id}
          onClick={() =>
            open(r.kind, { existing: r, finishing: r.kind === 'tournament' && !r.payload.completed })
          }
        >
          <div>
            {r.payload.title ||
              TRANSACTIONS[r.payload.type] ||
              (r.kind === 'session' ? 'Sesión' : 'Torneo')}
            <small>
              {r.payload.archived ? 'Archivado · ' : ''}
              {r.payload.day}
            </small>
          </div>
          <span>
            {r.kind === 'tournament' && !r.payload.completed
              ? 'Pendiente'
              : usd(model.events.filter((e) => e.record?.id === r.id).reduce((n, e) => n + e.balance, 0))}
          </span>
        </button>
      ))}
      {state.legacySessions.length > 0 && (
        <details>
          <summary>Historial anterior</summary>
          {state.legacySessions.map((r) => (
            <p key={r.id}>
              {r.date} · {r.type} · {r.amount}
            </p>
          ))}
        </details>
      )}
    </>
  )
}
