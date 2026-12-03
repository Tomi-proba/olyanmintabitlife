import { DOCTOR_CHECKUP_COST_HUF, EXERCISE_ACTION_ENERGY_COST } from '../config/health'
import { doctorCheckupAction, exerciseAction } from '../engine/actions'
import type { GameState } from '../engine/state'
import { formatHuf } from './formatters'

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
}

export function HealthPanel({ state, onStateChange }: Props) {
  const { fitnessLevel } = state.health

  return (
    <div className="health-panel">
      <h3>Egészség</h3>
      <p>Fittségi szint: {Math.round(fitnessLevel)}/100</p>
      <div className="health-actions">
        <button disabled={state.player.energy < EXERCISE_ACTION_ENERGY_COST} onClick={() => onStateChange(exerciseAction(state))}>
          Edzés most (-{EXERCISE_ACTION_ENERGY_COST} energia, +fittség)
        </button>
        <button onClick={() => onStateChange(doctorCheckupAction(state))}>
          Orvosi kivizsgálás ({formatHuf(DOCTOR_CHECKUP_COST_HUF)}, +fittség)
        </button>
      </div>
      <p className="hint-text">
        Magasabb fittségi szint csökkenti a betegség és a kiégés esélyét.
      </p>
    </div>
  )
}
