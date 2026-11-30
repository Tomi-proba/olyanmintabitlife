import { ANNUAL_INFLATION_RATE, GOVERNMENT_BOND_ANNUAL_RATE, MAX_AGE } from '../config/economy'
import { advanceCompanyMonth, type CompanyState } from './company'
import type { Rng } from './rng'
import { type Decisions, type GameState, type MonthlyReport, netWorth } from './state'
import { calculateDividendTax } from './tax'
import { advanceTradeForMonth } from './trade'

function applyHourlyRateDecisions(company: CompanyState, decisions: Decisions['company']): CompanyState {
  if (!decisions) return company
  const departments = { ...company.departments }
  for (const [trade, hourlyRateHuf] of Object.entries(decisions.hourlyRateHufByDepartment)) {
    const existing = departments[trade as keyof typeof departments]
    if (existing && typeof hourlyRateHuf === 'number') {
      departments[trade as keyof typeof departments] = { ...existing, hourlyRateHuf }
    }
  }
  return { ...company, departments }
}

// Advances the simulation by exactly one month. Pure: the same (state,
// decisions, rng-at-the-same-internal-state) always produces the same
// result, so saves are fully reproducible. Later phases hang their own
// sub-updates (real estate, investments, ...) off this same function
// without changing its signature.
export function nextMonth(state: GameState, decisions: Decisions, rng: Rng): GameState {
  if (state.gameOver) {
    return state
  }

  const bondInterestHuf = state.finances.governmentBonds * (GOVERNMENT_BOND_ANNUAL_RATE / 12)
  const governmentBondsAfterInterest = state.finances.governmentBonds + bondInterestHuf

  const tradeResult = advanceTradeForMonth(
    state.trade,
    state.career,
    decisions.trade,
    state.date.month - 1,
    rng,
  )
  const career = tradeResult.career

  let company = state.company
  let companyProfitHuf: number | undefined
  let companyEvents: string[] | undefined
  let dividendNetHuf: number | undefined
  let dividendSzochoPaidThisYearHuf = state.dividendSzochoPaidThisYearHuf
  if (company) {
    const withRates = applyHourlyRateDecisions(company, decisions.company)
    const companyResult = advanceCompanyMonth(withRates, state.date.month - 1, rng)
    company = companyResult.company
    companyProfitHuf = companyResult.tax.netProfitHuf
    companyEvents = companyResult.events.length > 0 ? companyResult.events : undefined

    const requestedWithdrawalHuf = Math.max(0, decisions.company?.dividendWithdrawalHuf ?? 0)
    const withdrawalHuf = Math.min(requestedWithdrawalHuf, company.companyCashHuf)
    if (withdrawalHuf > 0) {
      const dividend = calculateDividendTax(withdrawalHuf, dividendSzochoPaidThisYearHuf)
      company = { ...company, companyCashHuf: company.companyCashHuf - withdrawalHuf }
      dividendNetHuf = dividend.netHuf
      dividendSzochoPaidThisYearHuf = dividend.szochoPaidThisYearAfterHuf
    }
  }

  const incomeHuf = career.netMonthlyIncomeHuf + tradeResult.tradeIncomeHuf + (dividendNetHuf ?? 0)
  const livingCostHuf = state.livingCostHuf
  const salarySurplusHuf = incomeHuf - livingCostHuf

  let cash = state.finances.cash
  let governmentBonds = governmentBondsAfterInterest
  if (salarySurplusHuf >= 0) {
    cash += salarySurplusHuf * (1 - decisions.bondAllocationRatio)
    governmentBonds += salarySurplusHuf * decisions.bondAllocationRatio
  } else {
    // Simplification kept for Phase 1: a deficit is drawn straight from
    // cash (which can go negative as a visible warning sign); auto-selling
    // bonds to cover a shortfall is deferred to a later pass.
    cash += salarySurplusHuf
  }

  const { date, age, livingCostHuf: nextLivingCostHuf } = advanceDate(
    state.date,
    state.age,
    livingCostHuf,
  )
  if (date.month === 1) {
    dividendSzochoPaidThisYearHuf = 0
  }

  const finances = { ...state.finances, cash, governmentBonds }
  const report: MonthlyReport = {
    date,
    age,
    incomeHuf,
    bondInterestHuf,
    livingCostHuf,
    netCashFlowHuf: salarySurplusHuf,
    netWorthHuf: netWorth({ ...state, finances, company }),
    tradeIncomeHuf: tradeResult.tradeIncomeHuf || undefined,
    tradeEvent: tradeResult.tradeEvent,
    companyProfitHuf,
    dividendNetHuf,
    companyEvents,
  }

  return {
    ...state,
    rngState: rng.getState(),
    date,
    age,
    career,
    trade: tradeResult.trade,
    company,
    dividendSzochoPaidThisYearHuf,
    finances,
    livingCostHuf: nextLivingCostHuf,
    gameOver: age > MAX_AGE,
    history: [...state.history, report],
  }
}

function advanceDate(
  date: GameState['date'],
  age: number,
  livingCostHuf: number,
): { date: GameState['date']; age: number; livingCostHuf: number } {
  if (date.month === 12) {
    return {
      date: { year: date.year + 1, month: 1 },
      age: age + 1,
      // Rents/costs drift with inflation at each year boundary.
      // ASSUMPTION: applied once a year rather than monthly-compounded, to
      // keep the number movements legible in the monthly report.
      livingCostHuf: livingCostHuf * (1 + ANNUAL_INFLATION_RATE),
    }
  }
  return { date: { year: date.year, month: date.month + 1 }, age, livingCostHuf }
}
