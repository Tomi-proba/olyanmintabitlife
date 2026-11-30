import {
  GOVERNMENT_BOND_ANNUAL_RATE,
  SIMULATION_START_AGE,
  SIMULATION_START_YEAR,
  STARTING_RENT_HUF,
} from '../config/economy'
import type { DistrictId } from '../config/realEstate'
import type { CompanyState } from './company'
import type { Loan } from './mortgage'
import { currentPropertyValue, initialMarketState, type MarketState, type Property } from './property'
import { createRng } from './rng'
import type { TradeState } from './trade'

export type GameDate = {
  year: number
  month: number // 1-12
}

export type PlayerStats = {
  energy: number // 0-100, burnout risk below ~20
  relationship: number // 0-100, friends/family closeness
}

export type Finances = {
  cash: number
  governmentBonds: number
  etf: number
  tbsz: number
}

// Phase 1 only has the "gyakornok" career stage; later phases extend this
// with a discriminated union (career/trade/company/saas tracks).
export type CareerState = {
  label: string
  netMonthlyIncomeHuf: number
  weeklyHours: number
}

export type MonthlyReport = {
  date: GameDate
  age: number
  incomeHuf: number
  bondInterestHuf: number
  livingCostHuf: number
  netCashFlowHuf: number
  netWorthHuf: number
  tradeIncomeHuf?: number
  tradeEvent?: string // short human-readable note, e.g. a promotion or a mistake
  companyProfitHuf?: number
  dividendNetHuf?: number
  companyEvents?: string[]
  rentalIncomeHuf?: number
  mortgagePaymentHuf?: number
  propertyEvents?: string[]
}

export type GameState = {
  seed: number
  rngState: number
  date: GameDate
  age: number
  player: PlayerStats
  finances: Finances
  career: CareerState
  livingCostHuf: number
  trade?: TradeState
  company?: CompanyState
  dividendSzochoPaidThisYearHuf: number
  properties: Property[]
  loans: Loan[]
  realEstateMarket: Record<DistrictId, MarketState>
  hasUsedOtthonStart: boolean
  history: MonthlyReport[]
  gameOver: boolean
}

export type Decisions = {
  // Fraction (0..1) of each month's positive leftover cash moved into
  // government bonds instead of staying as cash.
  bondAllocationRatio: number
  // Only read while state.trade is a sole trader (stage: 'vallalkozo');
  // ignored otherwise.
  trade?: {
    hourlyRateHuf: number
    allocatedHoursPerMonth: number
  }
  // Only read while state.company exists.
  company?: {
    hourlyRateHufByDepartment: Partial<Record<string, number>>
    dividendWithdrawalHuf: number
  }
  // Keyed by property id; only properties that are rented out read this.
  rentAskingByPropertyId?: Partial<Record<string, number>>
  // Keyed by loan id; extra one-off principal repayment this month.
  prepaymentByLoanId?: Partial<Record<string, number>>
}

export type NewGameInputs = {
  netMonthlyIncomeHuf: number
  weeklyHours: number
  startingSavingsHuf: number
  seed?: number
}

export function initialState(inputs: NewGameInputs): GameState {
  const seed = inputs.seed ?? Date.now() >>> 0
  return {
    seed,
    rngState: createRng(seed).getState(),
    date: { year: SIMULATION_START_YEAR, month: 1 },
    age: SIMULATION_START_AGE,
    player: { energy: 80, relationship: 70 },
    finances: {
      cash: inputs.startingSavingsHuf,
      governmentBonds: 0,
      etf: 0,
      tbsz: 0,
    },
    career: {
      label: 'Gyakornok',
      netMonthlyIncomeHuf: inputs.netMonthlyIncomeHuf,
      weeklyHours: inputs.weeklyHours,
    },
    livingCostHuf: STARTING_RENT_HUF,
    dividendSzochoPaidThisYearHuf: 0,
    properties: [],
    loans: [],
    realEstateMarket: initialMarketState(),
    hasUsedOtthonStart: false,
    history: [],
    gameOver: false,
  }
}

export function netWorth(state: GameState): number {
  const propertyValueHuf = state.properties.reduce(
    (sum, p) => sum + currentPropertyValue(p, state.realEstateMarket),
    0,
  )
  const loanBalanceHuf = state.loans.reduce((sum, l) => sum + l.principalRemainingHuf, 0)
  return (
    state.finances.cash +
    state.finances.governmentBonds +
    state.finances.etf +
    state.finances.tbsz +
    (state.company?.companyCashHuf ?? 0) +
    propertyValueHuf -
    loanBalanceHuf
  )
}

export const defaultDecisions: Decisions = {
  bondAllocationRatio: 0.5,
}

// Re-exported for modules/tests that only need the bond rate alongside
// state helpers.
export const GOVERNMENT_BOND_RATE = GOVERNMENT_BOND_ANNUAL_RATE
