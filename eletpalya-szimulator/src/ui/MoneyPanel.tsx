import { useState } from 'react'
import {
  CASINO_MAX_BET_HUF,
  CASINO_MIN_BET_HUF,
  CASINO_PAYOUT_MULTIPLIER,
  CASINO_WIN_CHANCE,
} from '../config/casino'
import { SPECULATIVE_INVESTMENT_WIN_CHANCE, SPECULATIVE_INVESTMENT_WIN_MULTIPLIER } from '../config/events'
import { PERSONAL_LOAN_ANNUAL_RATE, PERSONAL_LOAN_MAX_HUF, PERSONAL_LOAN_TERM_YEARS } from '../config/personalLoan'
import { playCasinoAction, speculativeInvestAction, takePersonalLoanAction } from '../engine/actions'
import type { GameState } from '../engine/state'
import { formatHuf } from './formatters'

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
}

export function MoneyPanel({ state, onStateChange }: Props) {
  const [loanAmountHuf, setLoanAmountHuf] = useState(1_000_000)
  const [speculativeAmountHuf, setSpeculativeAmountHuf] = useState(100_000)
  const [casinoBetHuf, setCasinoBetHuf] = useState(CASINO_MIN_BET_HUF)
  const isAddicted = state.eventFlags.includes('jatekfuggo')

  return (
    <div className="money-panel">
      <h3>Pénz</h3>

      <div className="personal-loan-section">
        <h4>Személyi hitel</h4>
        <p>
          {(PERSONAL_LOAN_ANNUAL_RATE * 100).toFixed(0)}%/év &middot; max. {formatHuf(PERSONAL_LOAN_MAX_HUF)} &middot;{' '}
          {PERSONAL_LOAN_TERM_YEARS} év futamidő
        </p>
        <label>
          Felvenni kívánt összeg (Ft)
          <input
            type="number"
            min={0}
            max={PERSONAL_LOAN_MAX_HUF}
            step={100_000}
            value={loanAmountHuf}
            onChange={(e) => setLoanAmountHuf(Number(e.target.value) || 0)}
          />
        </label>
        <button onClick={() => onStateChange(takePersonalLoanAction(state, loanAmountHuf))}>Hitel felvétele</button>
      </div>

      <div className="speculative-section">
        <h4>Spekulatív befektetés</h4>
        <p>
          Nyerési esély: {(SPECULATIVE_INVESTMENT_WIN_CHANCE * 100).toFixed(0)}% &middot; Nyeremény:{' '}
          {SPECULATIVE_INVESTMENT_WIN_MULTIPLIER}x
        </p>
        <label>
          Befektetett összeg (Ft)
          <input
            type="number"
            min={0}
            max={state.finances.cash}
            step={10_000}
            value={speculativeAmountHuf}
            onChange={(e) => setSpeculativeAmountHuf(Number(e.target.value) || 0)}
          />
        </label>
        <button onClick={() => onStateChange(speculativeInvestAction(state, speculativeAmountHuf))}>
          Befektetés
        </button>
      </div>

      <div className="casino-section">
        <h4>Kaszinó</h4>
        <p>
          Piros/fekete rulett &middot; Nyerési esély: {(CASINO_WIN_CHANCE * 100).toFixed(1)}% &middot; Nyeremény:{' '}
          {CASINO_PAYOUT_MULTIPLIER}x
        </p>
        {isAddicted && (
          <p className="warning-text">
            A visszajelzéseid alapján már nehezen bírod abbahagyni a kaszinózást - fontolj meg egy szünetet.
          </p>
        )}
        <label>
          Tét (Ft)
          <input
            type="number"
            min={CASINO_MIN_BET_HUF}
            max={CASINO_MAX_BET_HUF}
            step={5_000}
            value={casinoBetHuf}
            onChange={(e) => setCasinoBetHuf(Number(e.target.value) || 0)}
          />
        </label>
        <button
          disabled={casinoBetHuf < CASINO_MIN_BET_HUF || casinoBetHuf > state.finances.cash}
          onClick={() => onStateChange(playCasinoAction(state, casinoBetHuf))}
        >
          Pörgetés ({formatHuf(casinoBetHuf)})
        </button>
        <p className="hint-text">Eddigi kaszinójátékok száma: {state.casinoPlaysCount}</p>
      </div>
    </div>
  )
}
