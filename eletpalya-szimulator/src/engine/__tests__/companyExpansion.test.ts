import { beforeEach, describe, expect, it } from 'vitest'
import { GENERAL_COMPANY_LOAN_MAX_HUF } from '../../config/company'
import {
  fireEmployeeAction,
  foundCompanyAction,
  hireEmployeeAction,
  takeCompanyLoanAction,
  withdrawCompanyBondsAction,
  withdrawCompanyEtfAction,
} from '../actions'
import { resetEmployeeIdCounterForTests } from '../company'
import { nextMonth } from '../nextMonth'
import { createRng } from '../rng'
import { defaultDecisions, initialState, type Decisions } from '../state'
import { startSoleTrader } from '../trade'

beforeEach(() => {
  resetEmployeeIdCounterForTests()
})

function companyOwnerState(cashHuf: number) {
  const state = initialState({ netMonthlyIncomeHuf: 0, weeklyHours: 0, startingSavingsHuf: cashHuf })
  const trader = { ...state, trade: startSoleTrader('villanyszerelo', true, 5_000) }
  return foundCompanyAction(trader, 'tao')
}

describe('takeCompanyLoanAction', () => {
  it('is a no-op without a company', () => {
    const state = initialState({ netMonthlyIncomeHuf: 0, weeklyHours: 0, startingSavingsHuf: 0 })
    expect(takeCompanyLoanAction(state, 5_000_000)).toBe(state)
  })

  it('credits the requested amount to company cash and records a company-owned loan', () => {
    const state = companyOwnerState(10_000_000)
    const result = takeCompanyLoanAction(state, 5_000_000)
    expect(result.company!.companyCashHuf).toBeCloseTo(state.company!.companyCashHuf + 5_000_000, 6)
    expect(result.loans).toHaveLength(1)
    expect(result.loans[0].ownerType).toBe('company')
    expect(result.loans[0].propertyId).toBeUndefined()
  })

  it('caps the loan at the general loan maximum', () => {
    const state = companyOwnerState(10_000_000)
    const result = takeCompanyLoanAction(state, GENERAL_COMPANY_LOAN_MAX_HUF * 10)
    expect(result.loans[0].principalRemainingHuf).toBeCloseTo(GENERAL_COMPANY_LOAN_MAX_HUF, 6)
  })

  it("its monthly payment comes out of the company's cash, not the owner's personal cash", () => {
    const base = companyOwnerState(10_000_000)
    const withLoan = takeCompanyLoanAction(base, 10_000_000)
    // Same seed on both branches so the only difference is the loan itself -
    // isolates its effect from the rest of a month's (seed-dependent) noise.
    const afterBase = nextMonth(base, defaultDecisions, createRng(1))
    const afterWithLoan = nextMonth(withLoan, defaultDecisions, createRng(1))
    expect(afterWithLoan.finances.cash).toBeCloseTo(afterBase.finances.cash, 0)
    // The loan's first amortization payment landed on the company's books:
    // cash is less than "principal straight in, no payment out yet" would be.
    expect(afterWithLoan.company!.companyCashHuf).toBeLessThan(withLoan.company!.companyCashHuf)
    expect(afterWithLoan.loans).toHaveLength(1)
  })
})

describe('fireEmployeeAction', () => {
  it('removes the employee from the department once hired', () => {
    let state = companyOwnerState(5_000_000)
    state = hireEmployeeAction(state, 'villanyszerelo')
    for (let i = 0; i < 3; i++) {
      state = nextMonth(state, defaultDecisions, createRng(i + 1))
    }
    expect(state.company!.departments.villanyszerelo!.employees.length).toBeGreaterThan(0)
    const employeeId = state.company!.departments.villanyszerelo!.employees[0].id
    const result = fireEmployeeAction(state, 'villanyszerelo', employeeId)
    expect(result.company!.departments.villanyszerelo!.employees.map((e) => e.id)).not.toContain(employeeId)
  })

  it('is a no-op without a company', () => {
    const state = initialState({ netMonthlyIncomeHuf: 0, weeklyHours: 0, startingSavingsHuf: 0 })
    expect(fireEmployeeAction(state, 'villanyszerelo', 'e1')).toBe(state)
  })
})

describe('withdrawCompanyEtfAction / withdrawCompanyBondsAction', () => {
  it('taxes only the gain portion of an ETF withdrawal, at the corporate rate', () => {
    let state = companyOwnerState(5_000_000)
    state = {
      ...state,
      company: { ...state.company!, etfBalanceHuf: 2_000_000, etfCostBasisHuf: 1_000_000 },
    }
    const cashBefore = state.company!.companyCashHuf
    const result = withdrawCompanyEtfAction(state, 2_000_000)
    // Half the balance is gain (1M gain / 2M balance); TAO is 9%.
    const expectedTaxHuf = 1_000_000 * 0.09
    expect(result.company!.companyCashHuf).toBeCloseTo(cashBefore + 2_000_000 - expectedTaxHuf, 0)
    expect(result.company!.etfBalanceHuf).toBe(0)
  })

  it('withdraws bonds tax-free', () => {
    let state = companyOwnerState(5_000_000)
    state = { ...state, company: { ...state.company!, bondsHuf: 1_000_000 } }
    const cashBefore = state.company!.companyCashHuf
    const result = withdrawCompanyBondsAction(state, 1_000_000)
    expect(result.company!.companyCashHuf).toBeCloseTo(cashBefore + 1_000_000, 6)
    expect(result.company!.bondsHuf).toBe(0)
  })

  it('never withdraws more than the available balance', () => {
    let state = companyOwnerState(5_000_000)
    state = { ...state, company: { ...state.company!, bondsHuf: 500_000 } }
    const result = withdrawCompanyBondsAction(state, 10_000_000)
    expect(result.company!.bondsHuf).toBe(0)
  })
})

describe('nextMonth: company ETF/bonds treasury', () => {
  it('grows the company bond balance tax-free with monthly contributions', () => {
    let state = companyOwnerState(10_000_000)
    state = { ...state, company: { ...state.company!, companyCashHuf: 5_000_000 } }
    const decisions: Decisions = {
      ...defaultDecisions,
      company: { hourlyRateHufByDepartment: {}, dividendWithdrawalHuf: 0, bondContributionHuf: 1_000_000 },
    }
    const after = nextMonth(state, decisions, createRng(1))
    expect(after.company!.bondsHuf).toBeCloseTo(1_000_000, 0)
    // Less than the 5M - 1M contribution, since the department's own fixed
    // costs + accountant fee still run as an ordinary monthly loss.
    expect(after.company!.companyCashHuf).toBeLessThan(5_000_000 - 1_000_000)
    expect(after.company!.companyCashHuf).toBeGreaterThan(5_000_000 - 1_000_000 - 500_000)
  })

  it('grows the company ETF balance with monthly contributions, tracking cost basis', () => {
    let state = companyOwnerState(10_000_000)
    state = { ...state, company: { ...state.company!, companyCashHuf: 5_000_000 } }
    const decisions: Decisions = {
      ...defaultDecisions,
      company: { hourlyRateHufByDepartment: {}, dividendWithdrawalHuf: 0, etfContributionHuf: 1_000_000 },
    }
    const after = nextMonth(state, decisions, createRng(1))
    expect(after.company!.etfBalanceHuf).toBeGreaterThan(0)
    expect(after.company!.etfCostBasisHuf).toBeCloseTo(1_000_000, 0)
  })

  it('never contributes more than the company actually has in cash', () => {
    let state = companyOwnerState(10_000_000)
    state = { ...state, company: { ...state.company!, companyCashHuf: 500_000 } }
    const decisions: Decisions = {
      ...defaultDecisions,
      company: {
        hourlyRateHufByDepartment: {},
        dividendWithdrawalHuf: 0,
        etfContributionHuf: 10_000_000,
      },
    }
    const after = nextMonth(state, decisions, createRng(1))
    expect(after.company!.etfCostBasisHuf).toBeLessThanOrEqual(500_000 + 1)
  })
})

describe('nextMonth: marketing budget decision', () => {
  it('feeds decisions.company.marketingBudgetHufByDepartment through to the department', () => {
    let state = companyOwnerState(10_000_000)
    state = { ...state, company: { ...state.company!, companyCashHuf: 5_000_000 } }
    const decisions: Decisions = {
      ...defaultDecisions,
      company: {
        hourlyRateHufByDepartment: {},
        dividendWithdrawalHuf: 0,
        marketingBudgetHufByDepartment: { villanyszerelo: 500_000 },
      },
    }
    const withoutMarketing = nextMonth(state, defaultDecisions, createRng(5))
    const withMarketing = nextMonth(state, decisions, createRng(5))
    expect(withMarketing.company!.departments.villanyszerelo!.reputationScore).toBeGreaterThan(
      withoutMarketing.company!.departments.villanyszerelo!.reputationScore,
    )
  })
})
