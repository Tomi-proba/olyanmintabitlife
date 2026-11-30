// Discrete player actions: one-off decisions the player makes explicitly
// (start a training, register as a sole trader, ...), as opposed to the
// continuous monthly tick in nextMonth.ts. Each action is a pure function
// (state) -> newState, same purity contract as nextMonth.
import { MIN_FOUNDING_CAPITAL_HUF, PROCESS_INVESTMENT_COST_HUF } from '../config/company'
import { TRADES, type TradeType } from '../config/trades'
import {
  emptyDepartment,
  foundCompany,
  hireForeman,
  investInProcesses,
  startRecruiting,
} from './company'
import type { CorporateTaxRegime } from './tax'
import { canBecomeSoleTrader, startSoleTrader, startTradeTraining, type TrainingFormat } from './trade'
import type { GameState } from './state'

export function startTradeTrainingAction(
  state: GameState,
  trade: TradeType,
  format: TrainingFormat,
): GameState {
  const def = TRADES[trade]
  const tuitionCostHuf = def.isTrainingFree ? 0 : (def.tuitionFeeHuf ?? 0)
  return {
    ...state,
    finances: { ...state.finances, cash: state.finances.cash - tuitionCostHuf },
    trade: startTradeTraining(trade, format),
  }
}

export function startSoleTraderAction(state: GameState, isFullTime: boolean): GameState {
  if (!state.trade || state.trade.stage !== 'alkalmazott' || !canBecomeSoleTrader(state.trade)) {
    return state
  }
  const trade = startSoleTrader(state.trade.trade, isFullTime, state.trade.xp)
  const career = isFullTime
    ? { label: 'Teljes idejű vállalkozó', netMonthlyIncomeHuf: 0, weeklyHours: 0 }
    : state.career
  return { ...state, trade, career }
}

export function quitTradeAction(state: GameState): GameState {
  return { ...state, trade: undefined }
}

export function foundCompanyAction(state: GameState, taxRegime: CorporateTaxRegime): GameState {
  if (
    !state.trade ||
    state.trade.stage !== 'vallalkozo' ||
    !state.trade.isFullTime ||
    state.finances.cash < MIN_FOUNDING_CAPITAL_HUF
  ) {
    return state
  }
  const company = foundCompany(state.trade.trade, taxRegime, state.trade.reputationScore, state.trade.hourlyRateHuf)
  return {
    ...state,
    finances: { ...state.finances, cash: state.finances.cash - MIN_FOUNDING_CAPITAL_HUF },
    trade: undefined,
    company,
    career: { label: 'Kft. tulajdonos-ügyvezető', netMonthlyIncomeHuf: 0, weeklyHours: 0 },
  }
}

export function hireEmployeeAction(state: GameState, trade: TradeType): GameState {
  if (!state.company) return state
  const existing = state.company.departments[trade] ?? emptyDepartment(trade)
  const department = startRecruiting(existing, trade)
  return {
    ...state,
    company: { ...state.company, departments: { ...state.company.departments, [trade]: department } },
  }
}

export function hireForemanAction(state: GameState, trade: TradeType): GameState {
  if (!state.company) return state
  const existing = state.company.departments[trade]
  if (!existing) return state
  return {
    ...state,
    company: {
      ...state.company,
      departments: { ...state.company.departments, [trade]: hireForeman(existing) },
    },
  }
}

export function investInProcessesAction(state: GameState, trade: TradeType): GameState {
  if (!state.company || state.finances.cash < PROCESS_INVESTMENT_COST_HUF) return state
  const existing = state.company.departments[trade]
  if (!existing) return state
  return {
    ...state,
    finances: { ...state.finances, cash: state.finances.cash - PROCESS_INVESTMENT_COST_HUF },
    company: {
      ...state.company,
      departments: { ...state.company.departments, [trade]: investInProcesses(existing) },
    },
  }
}
