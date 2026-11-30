// Discrete player actions: one-off decisions the player makes explicitly
// (start a training, register as a sole trader, ...), as opposed to the
// continuous monthly tick in nextMonth.ts. Each action is a pure function
// (state) -> newState, same purity contract as nextMonth.
import { TRADES, type TradeType } from '../config/trades'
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
