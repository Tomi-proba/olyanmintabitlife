import { useState } from 'react'
import { CAREER_LEVELS } from '../config/career'
import { SIDE_GIGS, type SideGigType } from '../config/sidegigs'
import {
  quitCorporateCareerAction,
  requestRaiseAction,
  startCorporateCareerAction,
  startSideGigAction,
  stopSideGigAction,
  switchJobAction,
  workOvertimeAction,
} from '../engine/actions'
import type { GameState } from '../engine/state'
import { formatHuf } from './formatters'

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
}

export function CareerPanel({ state, onStateChange }: Props) {
  const [sideGigType, setSideGigType] = useState<SideGigType>('online_elado')
  const [sideGigHours, setSideGigHours] = useState(5)
  const { corporateCareer, monthsUntilGraduation } = state

  const sideGigSection = (
    <div className="side-gig-section">
      <h4>Mellékállás</h4>
      {state.sideGig ? (
        <p>
          {SIDE_GIGS[state.sideGig.type].label} — {state.sideGig.hoursPerWeek} óra/hét (
          {formatHuf(SIDE_GIGS[state.sideGig.type].netHourlyRateHuf)}/óra)
          <button onClick={() => onStateChange(stopSideGigAction(state))}>Leállítás</button>
        </p>
      ) : (
        <div className="side-gig-picker">
          <select value={sideGigType} onChange={(e) => setSideGigType(e.target.value as SideGigType)}>
            {(Object.keys(SIDE_GIGS) as SideGigType[]).map((type) => (
              <option key={type} value={type}>
                {SIDE_GIGS[type].label} ({formatHuf(SIDE_GIGS[type].netHourlyRateHuf)}/óra
                {SIDE_GIGS[type].requiresDrivingLicense ? ', jogosítvány kell' : ''})
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={SIDE_GIGS[sideGigType].maxWeeklyHours}
            value={sideGigHours}
            onChange={(e) => setSideGigHours(Number(e.target.value) || 0)}
          />
          <button onClick={() => onStateChange(startSideGigAction(state, sideGigType, sideGigHours))}>
            Mellékállás indítása
          </button>
        </div>
      )}
    </div>
  )

  if (!corporateCareer) {
    if (monthsUntilGraduation > 0) {
      return (
        <div className="career-panel">
          <h3>Diplomás karrier</h3>
          <p>Még {monthsUntilGraduation} hónap van hátra a BGE diplomáig.</p>
          {state.parentalSupportHuf > 0 && (
            <p className="hint-text">
              Szülői támogatás: {formatHuf(state.parentalSupportHuf)}/hó - a diplomáig jár, utána
              automatikusan megszűnik.
            </p>
          )}
          {sideGigSection}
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
        <button onClick={() => onStateChange(workOvertimeAction(state))}>Túlóra vállalása most</button>
        {sideGigSection}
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
          <div className="career-actions">
            <button onClick={() => onStateChange(switchJobAction(state))}>
              Állásváltás (jellemzően béremeléssel)
            </button>
            <button onClick={() => onStateChange(requestRaiseAction(state))}>Fizetésemelés kérése</button>
            <button onClick={() => onStateChange(workOvertimeAction(state))}>Túlóra vállalása most</button>
            <button className="danger" onClick={() => onStateChange(quitCorporateCareerAction(state))}>
              Felmondás
            </button>
          </div>
        </>
      )}
      {sideGigSection}
    </div>
  )
}
