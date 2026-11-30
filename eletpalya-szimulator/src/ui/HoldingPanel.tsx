import type { GameState } from '../engine/state'
import { CompanyPropertyBuyForm } from './CompanyPropertyBuyForm'
import { formatHuf } from './formatters'

export type HoldingDecisions = {
  dividendWithdrawalHuf: number
}

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
  decisions: HoldingDecisions
  onDecisionsChange: (decisions: HoldingDecisions) => void
}

export function HoldingPanel({ state, onStateChange, decisions, onDecisionsChange }: Props) {
  const holding = state.holding
  if (!holding) return null

  const lastReport = state.history[state.history.length - 1]
  const holdingProperties = state.properties.filter((p) => p.ownerType === 'holding')

  return (
    <div className="holding-panel">
      <h3>Holding — {holding.taxRegime === 'tao' ? 'TAO (9%)' : 'KIVA (10%)'}</h3>
      <p>Holding számla: {formatHuf(holding.cashHuf)}</p>
      <p>Tulajdonában lévő ingatlanok: {holdingProperties.length}</p>

      <CompanyPropertyBuyForm state={state} owner="holding" onStateChange={onStateChange} />

      <label>
        Osztalék felvétele személyes számlára (Ft/hó)
        <input
          type="number"
          min={0}
          step={10_000}
          value={decisions.dividendWithdrawalHuf}
          onChange={(e) => onDecisionsChange({ ...decisions, dividendWithdrawalHuf: Number(e.target.value) || 0 })}
        />
      </label>
      {lastReport?.holdingProfitHuf !== undefined && (
        <p>Előző havi adózott holding-nyereség: {formatHuf(lastReport.holdingProfitHuf)}</p>
      )}
      {lastReport?.holdingDividendNetHuf !== undefined && (
        <p>Előző havi nettó osztalék a holdingból: {formatHuf(lastReport.holdingDividendNetHuf)}</p>
      )}
    </div>
  )
}
