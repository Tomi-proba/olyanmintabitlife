import { ANNUAL_INFLATION_RATE, GOVERNMENT_BOND_ANNUAL_RATE, MAX_AGE } from '../config/economy'
import { advanceCompanyMonth, type CompanyState } from './company'
import { advanceLoanMonth, prepayLoan, type Loan } from './mortgage'
import { advanceMarket, advancePropertyMonth } from './property'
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

  const realEstateMarket = advanceMarket(state.realEstateMarket, rng)

  let totalRentalIncomeHuf = 0
  let totalSzjaOnRentHuf = 0
  let totalCondoFeeHuf = 0
  let totalRepairCostHuf = 0
  const propertyEvents: string[] = []
  const properties = state.properties.map((property) => {
    const rentOverride = decisions.rentAskingByPropertyId?.[property.id]
    const withRent =
      typeof rentOverride === 'number' ? { ...property, monthlyRentAskingHuf: rentOverride } : property
    const result = advancePropertyMonth(withRent, realEstateMarket, rng)
    totalRentalIncomeHuf += result.rentalIncomeHuf
    totalSzjaOnRentHuf += result.szjaOnRentHuf
    totalCondoFeeHuf += result.condoFeeAndInsuranceHuf
    totalRepairCostHuf += result.repairCostHuf
    if (result.event) propertyEvents.push(result.event)
    return result.property
  })

  let totalMortgagePaymentHuf = 0
  let totalPrepaymentHuf = 0
  const loans: Loan[] = []
  for (const loan of state.loans) {
    const requestedPrepayHuf = Math.max(0, decisions.prepaymentByLoanId?.[loan.id] ?? 0)
    const appliedPrepayHuf = Math.min(requestedPrepayHuf, loan.principalRemainingHuf)
    totalPrepaymentHuf += appliedPrepayHuf
    const afterPrepay = appliedPrepayHuf > 0 ? prepayLoan(loan, appliedPrepayHuf) : loan
    if (afterPrepay.principalRemainingHuf <= 0.01) {
      continue // fully paid off via prepayment this month - loan is gone, no regular payment
    }
    const result = advanceLoanMonth(afterPrepay)
    totalMortgagePaymentHuf += result.interestPaidHuf + result.principalPaidHuf
    if (result.loan) loans.push(result.loan)
  }

  const rentalIncomeNetOfTaxHuf = totalRentalIncomeHuf - totalSzjaOnRentHuf
  const propertyCostsAndDebtServiceHuf = totalCondoFeeHuf + totalRepairCostHuf + totalMortgagePaymentHuf + totalPrepaymentHuf

  const incomeHuf =
    career.netMonthlyIncomeHuf + tradeResult.tradeIncomeHuf + (dividendNetHuf ?? 0) + rentalIncomeNetOfTaxHuf
  const livingCostHuf = state.livingCostHuf
  const salarySurplusHuf = incomeHuf - livingCostHuf - propertyCostsAndDebtServiceHuf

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
    netWorthHuf: netWorth({ ...state, finances, company, properties, loans, realEstateMarket }),
    tradeIncomeHuf: tradeResult.tradeIncomeHuf || undefined,
    tradeEvent: tradeResult.tradeEvent,
    companyProfitHuf,
    dividendNetHuf,
    companyEvents,
    rentalIncomeHuf: totalRentalIncomeHuf || undefined,
    mortgagePaymentHuf: totalMortgagePaymentHuf || undefined,
    propertyEvents: propertyEvents.length > 0 ? propertyEvents : undefined,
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
    properties,
    loans,
    realEstateMarket,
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
