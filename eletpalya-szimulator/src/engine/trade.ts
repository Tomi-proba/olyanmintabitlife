import {
  MAX_SKILL_LEVEL,
  MONTHS_AS_EMPLOYEE_BEFORE_SOLE_TRADER_ELIGIBLE,
  SOLO_BASE_CAPACITY_HOURS,
  SOLO_BASE_DEMAND_HOURS,
  SOLO_CAPACITY_HOURS_PER_SKILL_LEVEL,
  SOLO_FIXED_COSTS_HUF,
  TRADES,
  XP_LEVEL_SCALE,
  type TradeType,
} from '../config/trades'
import type { Rng } from './rng'
import { calculateFlatRateTax } from './tax'

export type TrainingFormat = 'teljes_ido' | 'esti_hetvegi'

export type TradeTrainingState = {
  stage: 'kepzes'
  trade: TradeType
  format: TrainingFormat
  monthsRemaining: number
}

export type TradeEmployeeState = {
  stage: 'segéd' | 'alkalmazott'
  trade: TradeType
  xp: number
  monthsInStage: number
}

export type SoleTraderState = {
  stage: 'vallalkozo'
  trade: TradeType
  isFullTime: boolean
  xp: number
  reputationScore: number // 0-100
  hourlyRateHuf: number
  allocatedHoursPerMonth: number
}

export type TradeState = TradeTrainingState | TradeEmployeeState | SoleTraderState

export function skillLevelFromXp(xp: number): number {
  let level = 1
  while (level < MAX_SKILL_LEVEL && xp >= (level + 1) ** 2 * XP_LEVEL_SCALE) {
    level++
  }
  return level
}

export function startTradeTraining(trade: TradeType, format: TrainingFormat): TradeTrainingState {
  const def = TRADES[trade]
  const monthsRemaining =
    format === 'teljes_ido' ? def.trainingMonthsFullTime : def.trainingMonthsEveningWeekend
  return { stage: 'kepzes', trade, format, monthsRemaining }
}

export function startSoleTrader(
  trade: TradeType,
  isFullTime: boolean,
  previousXp: number,
): SoleTraderState {
  const def = TRADES[trade]
  return {
    stage: 'vallalkozo',
    trade,
    isFullTime,
    xp: previousXp,
    reputationScore: 40, // starts below neutral: no track record yet
    hourlyRateHuf: Math.round(def.marketHourlyRateHuf * 0.85), // beginners underprice themselves
    allocatedHoursPerMonth: isFullTime ? 140 : 40,
  }
}

export function canBecomeSoleTrader(trade: TradeEmployeeState): boolean {
  return trade.stage === 'alkalmazott' && trade.monthsInStage >= MONTHS_AS_EMPLOYEE_BEFORE_SOLE_TRADER_ELIGIBLE
}

// Advances training by one month. Returns either the still-training state,
// or the freshly graduated 'segéd' state once training completes.
export function advanceTraining(state: TradeTrainingState): TradeTrainingState | TradeEmployeeState {
  const monthsRemaining = state.monthsRemaining - 1
  if (monthsRemaining <= 0) {
    return { stage: 'segéd', trade: state.trade, xp: 0, monthsInStage: 0 }
  }
  return { ...state, monthsRemaining }
}

// XP needed for a segéd -> alkalmazott promotion. ASSUMPTION: equivalent to
// reaching skill level 2 under the same curve used for sole traders.
const QUALIFIED_PROMOTION_XP = 2 ** 2 * XP_LEVEL_SCALE

export type EmployeeMonthResult = {
  next: TradeEmployeeState
  netWageHuf: number
  promoted: boolean
}

// Hours worked per month as a full-time employed tradesperson.
// ASSUMPTION: standard ~40h/week full-time job.
export const TRADE_EMPLOYMENT_WEEKLY_HOURS = 40

export function advanceEmployee(state: TradeEmployeeState): EmployeeMonthResult {
  const def = TRADES[state.trade]
  const xpGained = 160 // steady on-the-job learning while employed
  const xp = state.xp + xpGained
  const monthsInStage = state.monthsInStage + 1

  if (state.stage === 'segéd' && xp >= QUALIFIED_PROMOTION_XP) {
    return {
      next: { stage: 'alkalmazott', trade: state.trade, xp, monthsInStage: 0 },
      netWageHuf: def.qualifiedEmployeeNetWageHuf,
      promoted: true,
    }
  }

  const netWageHuf = state.stage === 'segéd' ? def.apprenticeNetWageHuf : def.qualifiedEmployeeNetWageHuf
  return { next: { ...state, xp, monthsInStage }, netWageHuf, promoted: false }
}

export type SoleTraderMonthResult = {
  next: SoleTraderState
  billableHours: number
  revenueHuf: number
  materialAndToolCostHuf: number
  fixedCostsHuf: number
  tax: ReturnType<typeof calculateFlatRateTax>
  // Cash that actually reaches the player after taxes AND real costs
  // (materials, tools, insurance, bookkeeping) - what nextMonth should add
  // to cash. Not the same as tax.netIncomeHuf, which is only post-tax.
  netIncomeHuf: number
  hadQualityMistake: boolean
}

export function advanceSoleTrader(
  state: SoleTraderState,
  monthIndex0to11: number,
  rng: Rng,
): SoleTraderMonthResult {
  const def = TRADES[state.trade]
  const skillLevel = skillLevelFromXp(state.xp)
  const seasonality = def.seasonalityByMonth[monthIndex0to11]

  const priceRatio = state.hourlyRateHuf / def.marketHourlyRateHuf
  // Underpricing drives demand up, overpricing drives it down - a gentle
  // power curve so the effect is noticeable but not a cliff.
  const priceDemandFactor = clamp(1 / priceRatio ** 1.3, 0.2, 2.2)
  const reputationFactor = 0.6 + state.reputationScore * 0.008 // 0.6 .. 1.4

  const demandHours = SOLO_BASE_DEMAND_HOURS * seasonality * reputationFactor * priceDemandFactor
  const maxCapacityHours = SOLO_BASE_CAPACITY_HOURS + skillLevel * SOLO_CAPACITY_HOURS_PER_SKILL_LEVEL
  const billableHours = Math.max(0, Math.min(demandHours, state.allocatedHoursPerMonth, maxCapacityHours))

  // A beginner makes more mistakes (redo work for free) - the chance falls
  // as skill rises.
  const mistakeChance = Math.max(0, 0.25 - skillLevel * 0.045)
  const hadQualityMistake = rng.next() < mistakeChance
  const effectiveHours = hadQualityMistake ? billableHours * 0.85 : billableHours

  const revenueHuf = effectiveHours * state.hourlyRateHuf
  const materialAndToolCostHuf = billableHours * def.materialAndToolCostPerHourHuf
  const fixedCostsHuf = SOLO_FIXED_COSTS_HUF[state.trade]
  // Átalányadó taxes GROSS revenue via a deemed cost ratio (see tax.ts) -
  // real costs below are not separately tax-deductible, they only reduce
  // the cash that actually lands in the player's pocket.
  const tax = calculateFlatRateTax(revenueHuf, state.isFullTime)
  const netIncomeHuf = tax.netIncomeHuf - materialAndToolCostHuf - fixedCostsHuf

  // Reputation drifts: good, well-matched jobs build it slowly; being
  // overloaded (demand far exceeds what could be delivered, usually from
  // underpricing) or making mistakes erodes it.
  const overloadPenalty = demandHours > maxCapacityHours * 1.3 ? 1.5 : 0
  const mistakePenalty = hadQualityMistake ? 2 : 0
  const skillBonus = 0.4 * skillLevel
  const reputationDelta = skillBonus - overloadPenalty - mistakePenalty
  const reputationScore = clamp(state.reputationScore + reputationDelta, 0, 100)

  const xpGained = effectiveHours * 1.1
  const xp = state.xp + xpGained

  return {
    next: { ...state, reputationScore, xp },
    billableHours,
    revenueHuf,
    materialAndToolCostHuf,
    fixedCostsHuf,
    tax,
    netIncomeHuf,
    hadQualityMistake,
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export type CareerLike = { label: string; netMonthlyIncomeHuf: number; weeklyHours: number }

export type TradeMonthResult = {
  trade: TradeState | undefined
  career: CareerLike
  tradeIncomeHuf: number
  tradeEvent?: string
}

// Orchestrates the trade track's monthly step (training -> employment ->
// sole trader) and reports back any change to the player's main job
// (career) plus any extra income from a sole-trader business. Called from
// nextMonth; kept here so all trade-specific logic lives in one module.
export function advanceTradeForMonth(
  trade: TradeState | undefined,
  career: CareerLike,
  decisions: { hourlyRateHuf: number; allocatedHoursPerMonth: number } | undefined,
  monthIndex0to11: number,
  rng: Rng,
): TradeMonthResult {
  if (!trade) {
    return { trade: undefined, career, tradeIncomeHuf: 0 }
  }

  switch (trade.stage) {
    case 'kepzes': {
      const next = advanceTraining(trade)
      if (next.stage === 'segéd') {
        const def = TRADES[next.trade]
        return {
          trade: next,
          career: {
            label: `Segéd (${def.label})`,
            netMonthlyIncomeHuf: def.apprenticeNetWageHuf,
            weeklyHours: TRADE_EMPLOYMENT_WEEKLY_HOURS,
          },
          tradeIncomeHuf: 0,
          tradeEvent: `Képzés kész — segédként dolgozol tovább: ${def.label.toLowerCase()}.`,
        }
      }
      return { trade: next, career, tradeIncomeHuf: 0 }
    }

    case 'segéd':
    case 'alkalmazott': {
      const result = advanceEmployee(trade)
      const def = TRADES[trade.trade]
      const newCareer: CareerLike = {
        label: `${result.next.stage === 'alkalmazott' ? 'Alkalmazott szerelő' : 'Segéd'} (${def.label})`,
        netMonthlyIncomeHuf: result.netWageHuf,
        weeklyHours: TRADE_EMPLOYMENT_WEEKLY_HOURS,
      }
      return {
        trade: result.next,
        career: newCareer,
        tradeIncomeHuf: 0,
        tradeEvent: result.promoted ? 'Előléptetés: mostantól képzett alkalmazott szerelő vagy.' : undefined,
      }
    }

    case 'vallalkozo': {
      const effectiveDecisions = decisions ?? {
        hourlyRateHuf: trade.hourlyRateHuf,
        allocatedHoursPerMonth: trade.allocatedHoursPerMonth,
      }
      const withDecisions: SoleTraderState = { ...trade, ...effectiveDecisions }
      const result = advanceSoleTrader(withDecisions, monthIndex0to11, rng)
      return {
        trade: result.next,
        career,
        tradeIncomeHuf: result.netIncomeHuf,
        tradeEvent: result.hadQualityMistake
          ? 'Hibás munka — ingyen javítás, kicsit csorbult a hírneved.'
          : undefined,
      }
    }
  }
}
