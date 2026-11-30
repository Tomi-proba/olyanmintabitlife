import { CAREER_LEVELS } from '../config/career'
import { startCorporateCareerAction, switchJobAction } from '../engine/actions'
import type { GameState } from '../engine/state'
import { formatHuf } from './formatters'

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
}

export function CareerPanel({ state, onStateChange }: Props) {
  const { corporateCareer, monthsUntilGraduation } = state

  if (!corporateCareer) {
    if (monthsUntilGraduation > 0) {
      return (
        <div className="career-panel">
          <h3>Diplomás karrier</h3>
          <p>Még {monthsUntilGraduation} hónap van hátra a BGE diplomáig.</p>
        </div>
      )
    }
    return (
      <div className="career-panel">
        <h3>Diplomás karrier</h3>
        <p>
          Megvan a diplomád — elkezdhetsz egy pénzügyi/kontrolling/elemzői karriert junior
          szinten.
        </p>
        <button onClick={() => onStateChange(startCorporateCareerAction(state))}>
          Junior állás elfogadása
        </button>
      </div>
    )
  }

  const levelDef = CAREER_LEVELS[corporateCareer.level]

  return (
    <div className="career-panel">
      <h3>Diplomás karrier — {levelDef.label}</h3>
      {corporateCareer.isUnemployed ? (
        <p className="warning-text">
          Jelenleg állás nélkül vagy, {corporateCareer.unemploymentMonthsRemaining} hónap múlva
          találsz újat.
        </p>
      ) : (
        <>
          <p>
            Nettó bér: {formatHuf(state.career.netMonthlyIncomeHuf)}/hó &middot; Teljesítmény:{' '}
            {Math.round(corporateCareer.performanceScore)}/100 &middot; {corporateCareer.monthsAtLevel}.
            hónap ezen a szinten
          </p>
          <button onClick={() => onStateChange(switchJobAction(state))}>
            Állásváltás (jellemzően béremeléssel)
          </button>
        </>
      )}
    </div>
  )
}
