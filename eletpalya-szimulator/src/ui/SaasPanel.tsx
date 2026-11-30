import { SAAS_PRICE_PER_CUSTOMER_HUF } from '../config/saas'
import { convertSaasToFullTimeAction, sellSaasAction, startSaasAction } from '../engine/actions'
import { saasSaleValueHuf } from '../engine/saas'
import type { GameState } from '../engine/state'
import { formatHuf } from './formatters'

export type SaasDecisions = {
  marketingBudgetHuf: number
}

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
  decisions: SaasDecisions
  onDecisionsChange: (decisions: SaasDecisions) => void
}

export function SaasPanel({ state, onStateChange, decisions, onDecisionsChange }: Props) {
  const saas = state.saas

  if (!saas) {
    return (
      <div className="saas-panel">
        <h3>Szoftveres mellékvállalkozás</h3>
        <p>
          Egy havidíjas B2B szoftvertermék fejlesztésébe kezdhetsz — először néhány hónapig
          fejlesztesz, utána jöhetnek az ügyfelek.
        </p>
        <button onClick={() => onStateChange(startSaasAction(state))}>Fejlesztés indítása</button>
      </div>
    )
  }

  if (saas.stage === 'fejlesztes') {
    return (
      <div className="saas-panel">
        <h3>SaaS — fejlesztés alatt</h3>
        <p>
          Hátralévő idő: {saas.monthsRemaining} hónap &middot; Termékminőség:{' '}
          {Math.round(saas.qualityScore)}/100
        </p>
      </div>
    )
  }

  const lastReport = state.history[state.history.length - 1]
  const saleValueHuf = saasSaleValueHuf(saas)

  return (
    <div className="saas-panel">
      <h3>SaaS — elindult ({saas.isFullTime ? 'főállásban' : 'mellékállásban'})</h3>
      <p>
        Ügyfelek: {Math.round(saas.customerCount)} &middot; Ár/ügyfél:{' '}
        {formatHuf(SAAS_PRICE_PER_CUSTOMER_HUF)}/hó &middot; Minőség: {Math.round(saas.qualityScore)}/100
      </p>
      <label>
        Havi marketingköltés (Ft)
        <input
          type="number"
          min={0}
          step={10_000}
          value={decisions.marketingBudgetHuf}
          onChange={(e) => onDecisionsChange({ ...decisions, marketingBudgetHuf: Number(e.target.value) || 0 })}
        />
      </label>
      {lastReport?.saasMrrHuf !== undefined && <p>Előző havi MRR: {formatHuf(lastReport.saasMrrHuf)}</p>}
      {lastReport?.saasNetIncomeHuf !== undefined && (
        <p>Előző havi nettó eredmény: {formatHuf(lastReport.saasNetIncomeHuf)}</p>
      )}
      <div className="saas-actions">
        {!saas.isFullTime && (
          <button onClick={() => onStateChange(convertSaasToFullTimeAction(state))}>
            Teljes idejűvé tétel
          </button>
        )}
        <button className="danger" onClick={() => onStateChange(sellSaasAction(state))}>
          Eladás (becsült érték: {formatHuf(saleValueHuf)})
        </button>
      </div>
    </div>
  )
}
