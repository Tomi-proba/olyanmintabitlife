import { useState } from 'react'
import { nextMonth } from '../engine/nextMonth'
import { createRng } from '../engine/rng'
import { type Decisions, type GameState, netWorth } from '../engine/state'
import { NetWorthChart } from './NetWorthChart'
import { SaveLoadPanel } from './SaveLoadPanel'
import { formatDate, formatHuf } from './formatters'

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
}

export function Dashboard({ state, onStateChange }: Props) {
  const [bondAllocationRatio, setBondAllocationRatio] = useState(0.5)

  function decisions(): Decisions {
    return { bondAllocationRatio }
  }

  function advanceMonths(count: number) {
    let current = state
    for (let i = 0; i < count; i++) {
      if (current.gameOver) break
      current = nextMonth(current, decisions(), createRng(current.rngState))
    }
    onStateChange(current)
  }

  const lastReport = state.history[state.history.length - 1]
  const monthlySurplus = state.career.netMonthlyIncomeHuf - state.livingCostHuf

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div>
          <strong>{formatDate(state.date)}</strong> &middot; {state.age} éves
        </div>
        <div>Nettó vagyon: {formatHuf(netWorth(state))}</div>
      </header>

      {state.gameOver && (
        <div className="game-over-banner">
          A szimuláció véget ért ({state.age} évesen). Életösszefoglaló a következő fázisban
          érkezik.
        </div>
      )}

      <section className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Havi nettó jövedelem</span>
          <span className="stat-value">{formatHuf(state.career.netMonthlyIncomeHuf)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Havi megélhetés</span>
          <span className="stat-value">{formatHuf(state.livingCostHuf)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Havi egyenleg</span>
          <span className={`stat-value ${monthlySurplus < 0 ? 'negative' : 'positive'}`}>
            {formatHuf(monthlySurplus)}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Készpénz</span>
          <span className="stat-value">{formatHuf(state.finances.cash)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Állampapír</span>
          <span className="stat-value">{formatHuf(state.finances.governmentBonds)}</span>
        </div>
      </section>

      <section className="decisions">
        <label>
          Többlet jövedelem állampapírba ({Math.round(bondAllocationRatio * 100)}%)
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={bondAllocationRatio}
            onChange={(e) => setBondAllocationRatio(Number(e.target.value))}
          />
        </label>
        <div className="time-controls">
          <button onClick={() => advanceMonths(1)} disabled={state.gameOver}>
            Következő hónap
          </button>
          <button onClick={() => advanceMonths(12)} disabled={state.gameOver}>
            Ugrás 1 évet
          </button>
        </div>
      </section>

      <section className="chart-section">
        <h3>Nettó vagyon alakulása</h3>
        <NetWorthChart history={state.history} />
      </section>

      {lastReport && (
        <section className="last-report">
          <h3>Legutóbbi havi riport — {formatDate(lastReport.date)}</h3>
          <ul>
            <li>Jövedelem: {formatHuf(lastReport.incomeHuf)}</li>
            <li>Állampapír kamat: {formatHuf(lastReport.bondInterestHuf)}</li>
            <li>Megélhetés: {formatHuf(lastReport.livingCostHuf)}</li>
            <li>Havi egyenleg: {formatHuf(lastReport.netCashFlowHuf)}</li>
          </ul>
        </section>
      )}

      <SaveLoadPanel state={state} onLoad={onStateChange} />
    </div>
  )
}
