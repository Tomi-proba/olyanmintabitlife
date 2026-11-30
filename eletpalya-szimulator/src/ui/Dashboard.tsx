import { useState } from 'react'
import { nextMonth } from '../engine/nextMonth'
import { createRng } from '../engine/rng'
import { type Decisions, type GameState, netWorth } from '../engine/state'
import { CompanyPanel, type CompanyDecisions } from './CompanyPanel'
import { NetWorthChart } from './NetWorthChart'
import { PropertiesPanel, type PropertyDecisions } from './PropertiesPanel'
import { SaveLoadPanel } from './SaveLoadPanel'
import { TradePanel } from './TradePanel'
import { formatDate, formatHuf } from './formatters'

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
}

export function Dashboard({ state, onStateChange }: Props) {
  const [bondAllocationRatio, setBondAllocationRatio] = useState(0.5)
  const [tradeDecisionsOverride, setTradeDecisionsOverride] = useState<{
    hourlyRateHuf: number
    allocatedHoursPerMonth: number
  } | null>(null)

  const resolvedTradeDecisions =
    tradeDecisionsOverride ??
    (state.trade?.stage === 'vallalkozo'
      ? { hourlyRateHuf: state.trade.hourlyRateHuf, allocatedHoursPerMonth: state.trade.allocatedHoursPerMonth }
      : { hourlyRateHuf: 0, allocatedHoursPerMonth: 0 })

  const [companyDecisions, setCompanyDecisions] = useState<CompanyDecisions>({
    hourlyRateHufByDepartment: {},
    dividendWithdrawalHuf: 0,
  })

  const [propertyDecisions, setPropertyDecisions] = useState<PropertyDecisions>({
    rentAskingByPropertyId: {},
  })

  function decisions(): Decisions {
    return {
      bondAllocationRatio,
      trade: state.trade?.stage === 'vallalkozo' ? resolvedTradeDecisions : undefined,
      company: state.company
        ? {
            hourlyRateHufByDepartment: companyDecisions.hourlyRateHufByDepartment as Partial<
              Record<string, number>
            >,
            dividendWithdrawalHuf: companyDecisions.dividendWithdrawalHuf,
          }
        : undefined,
      rentAskingByPropertyId: propertyDecisions.rentAskingByPropertyId,
    }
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
  const totalIncomeHuf = lastReport?.incomeHuf ?? state.career.netMonthlyIncomeHuf
  const monthlySurplus = totalIncomeHuf - state.livingCostHuf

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
          <span className="stat-label">
            Havi nettó jövedelem{state.trade?.stage === 'vallalkozo' || state.company ? ' (utolsó hónap)' : ''}
          </span>
          <span className="stat-value">{formatHuf(totalIncomeHuf)}</span>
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
            {lastReport.tradeEvent && <li>Esemény: {lastReport.tradeEvent}</li>}
            {lastReport.companyEvents?.map((event, i) => <li key={`c${i}`}>Esemény: {event}</li>)}
            {lastReport.propertyEvents?.map((event, i) => <li key={`p${i}`}>Esemény: {event}</li>)}
            {lastReport.rentalIncomeHuf !== undefined && (
              <li>Bruttó bérleti bevétel: {formatHuf(lastReport.rentalIncomeHuf)}</li>
            )}
            {lastReport.mortgagePaymentHuf !== undefined && (
              <li>Hiteltörlesztés: {formatHuf(lastReport.mortgagePaymentHuf)}</li>
            )}
          </ul>
        </section>
      )}

      {state.company ? (
        <CompanyPanel
          state={state}
          onStateChange={onStateChange}
          decisions={companyDecisions}
          onDecisionsChange={setCompanyDecisions}
        />
      ) : (
        <TradePanel
          state={state}
          onStateChange={onStateChange}
          tradeDecisions={resolvedTradeDecisions}
          onTradeDecisionsChange={setTradeDecisionsOverride}
        />
      )}

      <PropertiesPanel
        state={state}
        onStateChange={onStateChange}
        decisions={propertyDecisions}
        onDecisionsChange={setPropertyDecisions}
      />

      <SaveLoadPanel state={state} onLoad={onStateChange} />
    </div>
  )
}
