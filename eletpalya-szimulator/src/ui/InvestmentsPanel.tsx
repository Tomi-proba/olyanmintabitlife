import { useState } from 'react'
import { TBSZ_EXEMPT_AFTER_YEARS } from '../config/investments'
import { openTbszAction, withdrawEtfAction, withdrawTbszAction } from '../engine/actions'
import type { GameState } from '../engine/state'
import { formatHuf } from './formatters'

export type InvestmentDecisions = {
  etfContributionHuf: number
  tbszContributionHuf: number
}

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
  decisions: InvestmentDecisions
  onDecisionsChange: (decisions: InvestmentDecisions) => void
}

export function InvestmentsPanel({ state, onStateChange, decisions, onDecisionsChange }: Props) {
  const [etfWithdrawAmount, setEtfWithdrawAmount] = useState(0)
  const [tbszWithdrawAmount, setTbszWithdrawAmount] = useState(0)

  const { etfBalanceHuf, etfCostBasisHuf, tbszBalanceHuf, tbszCostBasisHuf, tbszOpenedDate } = state.finances
  const etfGainHuf = Math.max(0, etfBalanceHuf - etfCostBasisHuf)
  const tbszGainHuf = Math.max(0, tbszBalanceHuf - tbszCostBasisHuf)
  const tbszYearsHeld = tbszOpenedDate
    ? state.date.year - tbszOpenedDate.year + (state.date.month - tbszOpenedDate.month) / 12
    : 0
  const lastReport = state.history[state.history.length - 1]

  return (
    <div className="investments-panel">
      <h3>Befektetések</h3>
      {lastReport?.stockMarketReturn !== undefined && (
        <p>
          Tőzsdeindex havi hozama: {(lastReport.stockMarketReturn * 100).toFixed(1)}%
          {lastReport.stockMarketCrash ? ' — tőzsdei esés volt!' : ''}
        </p>
      )}

      <div className="investment-account">
        <h4>ETF/részvény (sima számla)</h4>
        <p>
          Egyenleg: {formatHuf(etfBalanceHuf)} &middot; Befizetett tőke: {formatHuf(etfCostBasisHuf)} &middot;
          Nem realizált nyereség: {formatHuf(etfGainHuf)}
        </p>
        <label>
          Havi befizetés (Ft)
          <input
            type="number"
            min={0}
            step={10_000}
            value={decisions.etfContributionHuf}
            onChange={(e) => onDecisionsChange({ ...decisions, etfContributionHuf: Number(e.target.value) || 0 })}
          />
        </label>
        <div className="withdraw-row">
          <label>
            Kivétel összege (Ft)
            <input
              type="number"
              min={0}
              step={10_000}
              value={etfWithdrawAmount}
              onChange={(e) => setEtfWithdrawAmount(Number(e.target.value) || 0)}
            />
          </label>
          <button
            onClick={() => {
              onStateChange(withdrawEtfAction(state, etfWithdrawAmount))
              setEtfWithdrawAmount(0)
            }}
          >
            Kivétel most (15% SZJA a nyereségre)
          </button>
        </div>
      </div>

      <div className="investment-account">
        <h4>TBSZ (Tartós Befektetési Számla)</h4>
        {!tbszOpenedDate ? (
          <>
            <p>
              A TBSZ-en {TBSZ_EXEMPT_AFTER_YEARS} év töretlen tartás után a teljes nyereség adómentes.
              Korábbi feltörés esetén a normál 15% SZJA érvényes.
            </p>
            <button onClick={() => onStateChange(openTbszAction(state))}>TBSZ megnyitása</button>
          </>
        ) : (
          <>
            <p>
              Egyenleg: {formatHuf(tbszBalanceHuf)} &middot; Befizetett tőke: {formatHuf(tbszCostBasisHuf)} &middot;
              Nem realizált nyereség: {formatHuf(tbszGainHuf)}
            </p>
            <p>
              Futamidő: {tbszYearsHeld.toFixed(1)} év{' '}
              {tbszYearsHeld >= TBSZ_EXEMPT_AFTER_YEARS ? '— adómentes a nyereség' : '— feltöréskor adóköteles lenne'}
            </p>
            <label>
              Havi befizetés (Ft)
              <input
                type="number"
                min={0}
                step={10_000}
                value={decisions.tbszContributionHuf}
                onChange={(e) =>
                  onDecisionsChange({ ...decisions, tbszContributionHuf: Number(e.target.value) || 0 })
                }
              />
            </label>
            <div className="withdraw-row">
              <label>
                Kivétel/feltörés összege (Ft)
                <input
                  type="number"
                  min={0}
                  step={10_000}
                  value={tbszWithdrawAmount}
                  onChange={(e) => setTbszWithdrawAmount(Number(e.target.value) || 0)}
                />
              </label>
              <button
                onClick={() => {
                  onStateChange(withdrawTbszAction(state, tbszWithdrawAmount))
                  setTbszWithdrawAmount(0)
                }}
              >
                Kivétel most
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
