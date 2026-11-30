import {
  CAREER_LEVELS,
  CAREER_LEVEL_ORDER,
  CORPORATE_CAREER_WEEKLY_HOURS,
  JOB_SWITCH_RAISE_RANGE,
  JOB_SWITCH_UNEMPLOYMENT_CHANCE,
  LAYOFF_BASE_CHANCE_PER_MONTH,
  LAYOFF_LOW_PERFORMANCE_MULTIPLIER,
  LAYOFF_LOW_PERFORMANCE_THRESHOLD,
  PERFORMANCE_DRIFT_RANGE,
  PROMOTION_CHANCE_GIVEN_ELIGIBLE,
  type CareerLevel,
} from '../config/career'
import { rngChance, rngRange, type Rng } from './rng'
import { grossToNetEmploymentIncome } from './tax'

export type CorporateCareerState = {
  level: CareerLevel
  grossWageHuf: number
  monthsAtLevel: number
  performanceScore: number // 0-100
  isUnemployed: boolean
  unemploymentMonthsRemaining: number
}

export function startCorporateCareer(rng: Rng): CorporateCareerState {
  const def = CAREER_LEVELS.junior
  return {
    level: 'junior',
    grossWageHuf: Math.round(rngRange(rng, def.grossWageRangeHuf[0], def.grossWageRangeHuf[1])),
    monthsAtLevel: 0,
    performanceScore: 50,
    isUnemployed: false,
    unemploymentMonthsRemaining: 0,
  }
}

export type CorporateCareerMonthResult = {
  next: CorporateCareerState
  netWageHuf: number
  event?: string
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function advanceCorporateCareer(
  state: CorporateCareerState,
  age: number,
  rng: Rng,
): CorporateCareerMonthResult {
  if (state.isUnemployed) {
    const unemploymentMonthsRemaining = state.unemploymentMonthsRemaining - 1
    if (unemploymentMonthsRemaining <= 0) {
      const next = { ...state, isUnemployed: false, unemploymentMonthsRemaining: 0, monthsAtLevel: 0 }
      return {
        next,
        netWageHuf: grossToNetEmploymentIncome(next.grossWageHuf, age).netHuf,
        event: 'Új állást találtál.',
      }
    }
    return { next: { ...state, unemploymentMonthsRemaining }, netWageHuf: 0 }
  }

  const performanceScore = clamp(state.performanceScore + rngRange(rng, ...PERFORMANCE_DRIFT_RANGE), 0, 100)
  const monthsAtLevel = state.monthsAtLevel + 1

  const layoffChance =
    LAYOFF_BASE_CHANCE_PER_MONTH *
    (performanceScore < LAYOFF_LOW_PERFORMANCE_THRESHOLD ? LAYOFF_LOW_PERFORMANCE_MULTIPLIER : 1)
  if (rngChance(rng, layoffChance)) {
    return {
      next: {
        ...state,
        performanceScore,
        monthsAtLevel,
        isUnemployed: true,
        unemploymentMonthsRemaining: 2,
      },
      netWageHuf: 0,
      event: 'Elbocsátottak a munkahelyedről.',
    }
  }

  const def = CAREER_LEVELS[state.level]
  const canPromote =
    monthsAtLevel >= def.minMonthsBeforePromotion && performanceScore >= def.minPerformanceForPromotion
  if (canPromote && rngChance(rng, PROMOTION_CHANCE_GIVEN_ELIGIBLE)) {
    const nextLevel = CAREER_LEVEL_ORDER[CAREER_LEVEL_ORDER.indexOf(state.level) + 1]
    if (nextLevel) {
      const nextDef = CAREER_LEVELS[nextLevel]
      const grossWageHuf = Math.round(rngRange(rng, nextDef.grossWageRangeHuf[0], nextDef.grossWageRangeHuf[1]))
      return {
        next: {
          level: nextLevel,
          grossWageHuf,
          monthsAtLevel: 0,
          performanceScore,
          isUnemployed: false,
          unemploymentMonthsRemaining: 0,
        },
        netWageHuf: grossToNetEmploymentIncome(grossWageHuf, age).netHuf,
        event: `Előléptetés: mostantól ${nextDef.label.toLowerCase()} vagy.`,
      }
    }
  }

  return {
    next: { ...state, performanceScore, monthsAtLevel },
    netWageHuf: grossToNetEmploymentIncome(state.grossWageHuf, age).netHuf,
  }
}

export function switchJob(state: CorporateCareerState, age: number, rng: Rng): CorporateCareerMonthResult {
  if (rngChance(rng, JOB_SWITCH_UNEMPLOYMENT_CHANCE)) {
    return {
      next: { ...state, isUnemployed: true, unemploymentMonthsRemaining: 2, monthsAtLevel: 0 },
      netWageHuf: 0,
      event: 'A váltás közben átmenetileg állás nélkül maradtál.',
    }
  }
  const raiseFactor = 1 + rngRange(rng, JOB_SWITCH_RAISE_RANGE[0], JOB_SWITCH_RAISE_RANGE[1])
  const grossWageHuf = Math.round(state.grossWageHuf * raiseFactor)
  return {
    next: { ...state, grossWageHuf, monthsAtLevel: 0 },
    netWageHuf: grossToNetEmploymentIncome(grossWageHuf, age).netHuf,
    event: 'Állást váltottál, béremeléssel.',
  }
}

export type CareerLike = { label: string; netMonthlyIncomeHuf: number; weeklyHours: number }

export function careerStateToCareerLike(career: CorporateCareerState, age: number): CareerLike {
  if (career.isUnemployed) {
    return { label: 'Állás nélkül (munkakeresés)', netMonthlyIncomeHuf: 0, weeklyHours: 0 }
  }
  return {
    label: CAREER_LEVELS[career.level].label,
    netMonthlyIncomeHuf: grossToNetEmploymentIncome(career.grossWageHuf, age).netHuf,
    weeklyHours: CORPORATE_CAREER_WEEKLY_HOURS,
  }
}
