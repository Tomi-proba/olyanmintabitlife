import {
  DRIVING_LICENSE_COST_HUF,
  LANGUAGE_STUDY_COST_HUF,
  MANAGEMENT_STUDY_COST_HUF,
  MAX_SKILL_LEVEL,
  PROGRAMMING_STUDY_COST_HUF,
  SALES_STUDY_COST_HUF,
} from '../config/skills'
import {
  obtainDrivingLicenseAction,
  studyLanguageAction,
  studyManagementAction,
  studyProgrammingAction,
  studySalesAction,
} from '../engine/actions'
import type { GameState } from '../engine/state'
import { formatHuf } from './formatters'

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
}

export function SkillsPanel({ state, onStateChange }: Props) {
  const { skills } = state

  return (
    <div className="skills-panel">
      <h3>Készségek</h3>

      <div className="skill-row">
        <span>Jogosítvány: {skills.drivingLicense ? 'megvan' : 'nincs meg'}</span>
        <button disabled={skills.drivingLicense} onClick={() => onStateChange(obtainDrivingLicenseAction(state))}>
          Jogosítvány megszerzése ({formatHuf(DRIVING_LICENSE_COST_HUF)})
        </button>
      </div>

      <div className="skill-row">
        <span>
          Nyelvtudás: {skills.languageLevel}/{MAX_SKILL_LEVEL}
        </span>
        <button
          disabled={skills.languageLevel >= MAX_SKILL_LEVEL}
          onClick={() => onStateChange(studyLanguageAction(state))}
        >
          Tanulás ({formatHuf(LANGUAGE_STUDY_COST_HUF)}) — diplomás karrier bér +3%/szint
        </button>
      </div>

      <div className="skill-row">
        <span>
          Értékesítés: {skills.salesLevel}/{MAX_SKILL_LEVEL}
        </span>
        <button
          disabled={skills.salesLevel >= MAX_SKILL_LEVEL}
          onClick={() => onStateChange(studySalesAction(state))}
        >
          Tanulás ({formatHuf(SALES_STUDY_COST_HUF)}) — vállalkozói bevétel +2%/szint
        </button>
      </div>

      <div className="skill-row">
        <span>
          Vezetői készség: {skills.managementLevel}/{MAX_SKILL_LEVEL}
        </span>
        <button
          disabled={skills.managementLevel >= MAX_SKILL_LEVEL}
          onClick={() => onStateChange(studyManagementAction(state))}
        >
          Tanulás ({formatHuf(MANAGEMENT_STUDY_COST_HUF)}) — Kft. tulajdonosi óraigény -4 óra/hó/szint
        </button>
      </div>

      <div className="skill-row">
        <span>
          Programozás: {skills.programmingLevel}/{MAX_SKILL_LEVEL}
        </span>
        <button
          disabled={skills.programmingLevel >= MAX_SKILL_LEVEL}
          onClick={() => onStateChange(studyProgrammingAction(state))}
        >
          Tanulás ({formatHuf(PROGRAMMING_STUDY_COST_HUF)}) — SaaS nettó bevétel +3%/szint
        </button>
      </div>
    </div>
  )
}
