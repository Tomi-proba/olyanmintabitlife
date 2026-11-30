import {
  STOCK_ANNUAL_DRIFT,
  STOCK_CRASH_CHANCE_PER_MONTH,
  STOCK_CRASH_REPORT_THRESHOLD,
  STOCK_CRASH_SIZE_RANGE,
  STOCK_MONTHLY_VOLATILITY,
  TBSZ_EXEMPT_AFTER_YEARS,
} from '../config/investments'
import { PERSONAL_INCOME_TAX_RATE } from '../config/economy'
import { gaussianNoise, rngChance, rngRange, type Rng } from './rng'
import type { GameDate } from './state'

export function advanceStockIndex(indexValue: number, rng: Rng): { indexValue: number; monthlyReturn: number } {
  if (rngChance(rng, STOCK_CRASH_CHANCE_PER_MONTH)) {
    const dropFraction = rngRange(rng, STOCK_CRASH_SIZE_RANGE[0], STOCK_CRASH_SIZE_RANGE[1])
    const monthlyReturn = -dropFraction
    return { indexValue: Math.max(1, indexValue * (1 + monthlyReturn)), monthlyReturn }
  }
  const drift = STOCK_ANNUAL_DRIFT / 12
  const monthlyReturn = drift + gaussianNoise(rng) * STOCK_MONTHLY_VOLATILITY
  return { indexValue: Math.max(1, indexValue * (1 + monthlyReturn)), monthlyReturn }
}

export type InvestmentAccounts = {
  etfBalanceHuf: number
  etfCostBasisHuf: number
  tbszBalanceHuf: number
  tbszCostBasisHuf: number
  tbszOpenedDate?: GameDate
}

export type InvestmentMonthResult = {
  accounts: InvestmentAccounts
  stockIndexValue: number
  monthlyReturn: number
  wasCrash: boolean
}

// Grows both accounts by the same month's market return, then adds any
// new contribution (which also adds to cost basis 1:1, since it was never
// a gain). Both accounts track the same underlying index - only the tax
// treatment on withdrawal differs between them.
export function advanceInvestments(
  accounts: InvestmentAccounts,
  stockIndexValue: number,
  etfContributionHuf: number,
  tbszContributionHuf: number,
  rng: Rng,
): InvestmentMonthResult {
  const { indexValue: nextIndex, monthlyReturn } = advanceStockIndex(stockIndexValue, rng)
  const etfBalanceHuf = Math.max(0, accounts.etfBalanceHuf * (1 + monthlyReturn)) + etfContributionHuf
  const tbszBalanceHuf = Math.max(0, accounts.tbszBalanceHuf * (1 + monthlyReturn)) + tbszContributionHuf
  return {
    accounts: {
      etfBalanceHuf,
      etfCostBasisHuf: accounts.etfCostBasisHuf + etfContributionHuf,
      tbszBalanceHuf,
      tbszCostBasisHuf: accounts.tbszCostBasisHuf + tbszContributionHuf,
      tbszOpenedDate: accounts.tbszOpenedDate,
    },
    stockIndexValue: nextIndex,
    monthlyReturn,
    wasCrash: monthlyReturn <= STOCK_CRASH_REPORT_THRESHOLD,
  }
}

export type WithdrawalResult = {
  grossHuf: number
  taxHuf: number
  netHuf: number
  remainingBalanceHuf: number
  remainingCostBasisHuf: number
}

function yearsBetween(a: GameDate, b: GameDate): number {
  return b.year - a.year + (b.month - a.month) / 12
}

// What fraction of the balance is unrealized gain (vs. principal already
// put in) - shared by every withdrawal-tax calculation in this module and
// by the company-level ETF withdrawal in actions.ts, which applies the
// corporate tax rate to this same fraction instead of the personal one.
export function computeGainFraction(balanceHuf: number, costBasisHuf: number): number {
  return balanceHuf > 0 ? Math.max(0, 1 - costBasisHuf / balanceHuf) : 0
}

export function withdrawFromEtf(balanceHuf: number, costBasisHuf: number, amountHuf: number): WithdrawalResult {
  const grossHuf = Math.min(amountHuf, balanceHuf)
  const gainFraction = computeGainFraction(balanceHuf, costBasisHuf)
  const taxHuf = grossHuf * gainFraction * PERSONAL_INCOME_TAX_RATE
  const costBasisPortionHuf = grossHuf * (1 - gainFraction)
  return {
    grossHuf,
    taxHuf,
    netHuf: grossHuf - taxHuf,
    remainingBalanceHuf: balanceHuf - grossHuf,
    remainingCostBasisHuf: Math.max(0, costBasisHuf - costBasisPortionHuf),
  }
}

export function withdrawFromTbsz(
  balanceHuf: number,
  costBasisHuf: number,
  amountHuf: number,
  openedDate: GameDate,
  currentDate: GameDate,
): WithdrawalResult {
  const grossHuf = Math.min(amountHuf, balanceHuf)
  const isExempt = yearsBetween(openedDate, currentDate) >= TBSZ_EXEMPT_AFTER_YEARS
  const gainFraction = computeGainFraction(balanceHuf, costBasisHuf)
  const taxHuf = isExempt ? 0 : grossHuf * gainFraction * PERSONAL_INCOME_TAX_RATE
  const costBasisPortionHuf = grossHuf * (1 - gainFraction)
  return {
    grossHuf,
    taxHuf,
    netHuf: grossHuf - taxHuf,
    remainingBalanceHuf: balanceHuf - grossHuf,
    remainingCostBasisHuf: Math.max(0, costBasisHuf - costBasisPortionHuf),
  }
}
