import type { Department } from '../../engine/company'
import type { GameState } from '../../engine/state'

export function fmt(hufAmount: number): string {
  return `${Math.round(hufAmount).toLocaleString('hu-HU')} Ft`
}

export function clampStat(value: number): number {
  return Math.max(0, Math.min(100, value))
}

export function adjustRelationship(state: GameState, delta: number): GameState {
  return { ...state, player: { ...state.player, relationship: clampStat(state.player.relationship + delta) } }
}

export function adjustEnergy(state: GameState, delta: number): GameState {
  return { ...state, player: { ...state.player, energy: clampStat(state.player.energy + delta) } }
}

export function adjustCash(state: GameState, deltaHuf: number): GameState {
  return { ...state, finances: { ...state.finances, cash: state.finances.cash + deltaHuf } }
}

// A reasonable proxy for "current active income level" - events run after
// nextMonth has already settled the month, so the most recent report's
// figure is the best available signal (rather than re-deriving it from
// scratch, which only nextMonth itself can really do).
export function currentActiveIncomeHuf(state: GameState): number {
  const last = state.history[state.history.length - 1]
  return last?.activeIncomeHuf ?? state.career.netMonthlyIncomeHuf
}

export function isSoleTrader(state: GameState): boolean {
  return state.trade?.stage === 'vallalkozo'
}

export function soleTraderReputationScore(state: GameState): number {
  return state.trade?.stage === 'vallalkozo' ? state.trade.reputationScore : 0
}

export function hasCompanyEmployees(state: GameState): boolean {
  if (!state.company) return false
  return Object.values(state.company.departments).some((d) => (d?.employees.length ?? 0) > 0)
}

export function anyDepartmentWithEmployees(state: GameState): Department | undefined {
  if (!state.company) return undefined
  return Object.values(state.company.departments).find(
    (d): d is Department => (d?.employees.length ?? 0) > 0,
  )
}

export function personalPropertyCount(state: GameState): number {
  return state.properties.filter((p) => p.ownerType === 'personal').length
}

export function personalRentalProperties(state: GameState) {
  return state.properties.filter((p) => p.ownerType === 'personal' && p.isRental && p.isOccupied)
}
