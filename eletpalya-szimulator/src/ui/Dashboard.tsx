import { useState } from 'react'
import { ALL_EVENTS } from '../content/events'
import { advanceMonth } from '../engine/eventEngine'
import { createRng } from '../engine/rng'
import { type Decisions, type GameState, netWorth } from '../engine/state'
import { CareerPanel } from './CareerPanel'
import { CompanyPanel, type CompanyDecisions } from './CompanyPanel'
import { EventCard } from './EventCard'
import { FeedPanel } from './FeedPanel'
import { HealthPanel } from './HealthPanel'
import { HoldingPanel, type HoldingDecisions } from './HoldingPanel'
import { InvestmentsPanel, type InvestmentDecisions } from './InvestmentsPanel'
import { LifeSummaryPanel } from './LifeSummaryPanel'
import { LifestylePanel } from './LifestylePanel'
import { MoneyPanel } from './MoneyPanel'
import { NetWorthChart } from './NetWorthChart'
import { PropertiesPanel, type PropertyDecisions } from './PropertiesPanel'
import { RelationshipPanel } from './RelationshipPanel'
import { SaasPanel, type SaasDecisions } from './SaasPanel'
import { SaveLoadPanel } from './SaveLoadPanel'
import { SkillsPanel } from './SkillsPanel'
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
    transferToHoldingHuf: 0,
    marketingBudgetHufByDepartment: {},
    etfContributionHuf: 0,
    bondContributionHuf: 0,
  })

  const [holdingDecisions, setHoldingDecisions] = useState<HoldingDecisions>({
    dividendWithdrawalHuf: 0,
  })

  const [propertyDecisions, setPropertyDecisions] = useState<PropertyDecisions>({
    rentAskingByPropertyId: {},
  })

  const [investmentDecisions, setInvestmentDecisions] = useState<InvestmentDecisions>({
    etfContributionHuf: 0,
    tbszContributionHuf: 0,
  })

  const [saasDecisions, setSaasDecisions] = useState<SaasDecisions>({ marketingBudgetHuf: 0 })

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
            transferToHoldingHuf: companyDecisions.transferToHoldingHuf,
            marketingBudgetHufByDepartment: companyDecisions.marketingBudgetHufByDepartment as Partial<
              Record<string, number>
            >,
            etfContributionHuf: companyDecisions.etfContributionHuf,
            bondContributionHuf: companyDecisions.bondContributionHuf,
          }
        : undefined,
      holding: state.holding ? { dividendWithdrawalHuf: holdingDecisions.dividendWithdrawalHuf } : undefined,
      rentAskingByPropertyId: propertyDecisions.rentAskingByPropertyId,
      etfContributionHuf: investmentDecisions.etfContributionHuf,
      tbszContributionHuf: investmentDecisions.tbszContributionHuf,
      saasMarketingBudgetHuf: saasDecisions.marketingBudgetHuf,
    }
  }

  const hasPendingEvents = state.pendingEvents.length > 0

  function handleAdvanceMonth() {
    if (state.gameOver || hasPendingEvents) return
    onStateChange(advanceMonth(state, decisions(), createRng(state.rngState), ALL_EVENTS))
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

      {state.gameOver && <LifeSummaryPanel state={state} />}

      {hasPendingEvents && <EventCard state={state} onStateChange={onStateChange} />}

      <section className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Fő állás</span>
          <span className="stat-value">{state.career.label}</span>
        </div>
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
        <div className="stat-card">
          <span className="stat-label">Energia</span>
          <span className="stat-value">{Math.round(state.player.energy)}/100</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Kapcsolatok</span>
          <span className="stat-value">{Math.round(state.player.relationship)}/100</span>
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
          <button onClick={handleAdvanceMonth} disabled={state.gameOver || hasPendingEvents}>
            Következő hónap
          </button>
          {hasPendingEvents && <span className="warning-text">Előbb döntsd el a fenti eseményt.</span>}
        </div>
      </section>

      <FeedPanel state={state} />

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
            {lastReport.stockMarketReturn !== undefined && (
              <li>
                Tőzsdeindex havi hozama: {(lastReport.stockMarketReturn * 100).toFixed(1)}%
                {lastReport.stockMarketCrash ? ' (esés)' : ''}
              </li>
            )}
            {lastReport.holdingProfitHuf !== undefined && (
              <li>Holding adózott nyereség: {formatHuf(lastReport.holdingProfitHuf)}</li>
            )}
            {lastReport.careerEvent && <li>Esemény: {lastReport.careerEvent}</li>}
            {lastReport.saasEvent && <li>Esemény: {lastReport.saasEvent}</li>}
            {lastReport.relationshipEvent && <li>Esemény: {lastReport.relationshipEvent}</li>}
            {lastReport.pensionStarted && <li>Esemény: Nyugdíjba mentél.</li>}
          </ul>
        </section>
      )}

      <RelationshipPanel state={state} onStateChange={onStateChange} />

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

      <CareerPanel state={state} onStateChange={onStateChange} />

      <SkillsPanel state={state} onStateChange={onStateChange} />

      <LifestylePanel state={state} onStateChange={onStateChange} />

      <HealthPanel state={state} onStateChange={onStateChange} />

      <MoneyPanel state={state} onStateChange={onStateChange} />

      <SaasPanel
        state={state}
        onStateChange={onStateChange}
        decisions={saasDecisions}
        onDecisionsChange={setSaasDecisions}
      />

      {state.holding && (
        <HoldingPanel
          state={state}
          onStateChange={onStateChange}
          decisions={holdingDecisions}
          onDecisionsChange={setHoldingDecisions}
        />
      )}

      <PropertiesPanel
        state={state}
        onStateChange={onStateChange}
        decisions={propertyDecisions}
        onDecisionsChange={setPropertyDecisions}
      />

      <InvestmentsPanel
        state={state}
        onStateChange={onStateChange}
        decisions={investmentDecisions}
        onDecisionsChange={setInvestmentDecisions}
      />

      <SaveLoadPanel state={state} onLoad={onStateChange} />
    </div>
  )
}
