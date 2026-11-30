import { beforeEach, describe, expect, it } from 'vitest'
import { DSCR_MINIMUM_RATIO, SZECHENYI_MAX_PLUS_RATE } from '../../config/economy'
import { COMPANY_PROPERTY_MIN_EQUITY_RATIO } from '../../config/company'
import {
  buyCompanyPropertyAction,
  foundCompanyAction,
  foundHoldingAction,
  resetRealEstateIdCountersForTests,
} from '../actions'
import { resetEmployeeIdCounterForTests } from '../company'
import { nextMonth } from '../nextMonth'
import { createRng } from '../rng'
import { defaultDecisions, initialState, type Decisions } from '../state'
import { startSoleTrader } from '../trade'

beforeEach(() => {
  resetEmployeeIdCounterForTests()
  resetRealEstateIdCountersForTests()
})

function companyOwnerState(cashHuf: number) {
  const state = initialState({ netMonthlyIncomeHuf: 0, weeklyHours: 0, startingSavingsHuf: cashHuf })
  const trader = { ...state, trade: startSoleTrader('villanyszerelo', true, 5_000) }
  return foundCompanyAction(trader, 'tao')
}

describe('foundHoldingAction', () => {
  it('requires an existing operating company and enough personal cash', () => {
    const noCompany = initialState({ netMonthlyIncomeHuf: 0, weeklyHours: 0, startingSavingsHuf: 10_000_000 })
    expect(foundHoldingAction(noCompany, 'tao')).toBe(noCompany)

    const withCompany = companyOwnerState(10_000_000)
    const poor = { ...withCompany, finances: { ...withCompany.finances, cash: 100 } }
    expect(foundHoldingAction(poor, 'tao')).toBe(poor)
  })

  it('deducts the founding capital from personal cash and creates an empty holding', () => {
    const state = companyOwnerState(20_000_000)
    const result = foundHoldingAction(state, 'tao')
    expect(result.holding).toEqual({ stage: 'holding', taxRegime: 'tao', cashHuf: 0 })
    expect(result.finances.cash).toBeLessThan(state.finances.cash)
  })
})

describe('buyCompanyPropertyAction (DSCR + Széchenyi)', () => {
  it('caps the loan so the rent covers at least DSCR_MINIMUM_RATIO x the payment', () => {
    let state = companyOwnerState(300_000_000)
    state = { ...state, company: { ...state.company!, companyCashHuf: 300_000_000 } }
    const market = state.realEstateMarket.xi
    const sizeSqm = 100
    const lowRentHuf = sizeSqm * market.rentPerSqmMonthlyHuf * 0.3 // deliberately thin rent
    const result = buyCompanyPropertyAction(state, 'company', 'xi', sizeSqm, lowRentHuf, {
      useLoan: true,
      useSzechenyi: false,
    })
    const loan = result.loans[0]
    expect(loan.monthlyPaymentHuf * DSCR_MINIMUM_RATIO).toBeLessThanOrEqual(lowRentHuf + 1)
  })

  it('caps the loan by the minimum equity requirement even with huge rent', () => {
    let state = companyOwnerState(300_000_000)
    state = { ...state, company: { ...state.company!, companyCashHuf: 300_000_000 } }
    const market = state.realEstateMarket.xi
    const sizeSqm = 60
    const priceHuf = sizeSqm * market.pricePerSqmHuf
    const hugeRentHuf = 50_000_000
    const result = buyCompanyPropertyAction(state, 'company', 'xi', sizeSqm, hugeRentHuf, {
      useLoan: true,
      useSzechenyi: false,
    })
    expect(result.loans[0].principalRemainingHuf).toBeLessThanOrEqual(
      priceHuf * (1 - COMPANY_PROPERTY_MIN_EQUITY_RATIO) + 1,
    )
  })

  it('uses the Széchenyi MAX+ fixed rate and charges the arrangement fee from company cash', () => {
    let state = companyOwnerState(300_000_000)
    state = { ...state, company: { ...state.company!, companyCashHuf: 300_000_000 } }
    const market = state.realEstateMarket.xi
    const sizeSqm = 60
    const rentHuf = sizeSqm * market.rentPerSqmMonthlyHuf
    const withSzechenyi = buyCompanyPropertyAction(state, 'company', 'xi', sizeSqm, rentHuf, {
      useLoan: true,
      useSzechenyi: true,
    })
    const withStandard = buyCompanyPropertyAction(state, 'company', 'xi', sizeSqm, rentHuf, {
      useLoan: true,
      useSzechenyi: false,
    })
    expect(withSzechenyi.loans[0].annualRate).toBe(SZECHENYI_MAX_PLUS_RATE)
    // The 2% arrangement fee means slightly more cash is spent for the
    // same loan terms, all else equal - a loose directional check.
    expect(withSzechenyi.company!.companyCashHuf).toBeLessThan(withStandard.company!.companyCashHuf)
  })

  it('draws from the holding cash pool, not the company, when owner is holding', () => {
    let state = companyOwnerState(300_000_000)
    state = foundHoldingAction(state, 'tao')
    state = { ...state, holding: { ...state.holding!, cashHuf: 300_000_000 } }
    const companyCashBefore = state.company!.companyCashHuf
    const market = state.realEstateMarket.xi
    const result = buyCompanyPropertyAction(state, 'holding', 'xi', 50, 300_000, {
      useLoan: false,
      useSzechenyi: false,
    })
    expect(result.company!.companyCashHuf).toBe(companyCashBefore)
    expect(result.holding!.cashHuf).toBeLessThan(300_000_000)
    expect(result.properties[0].ownerType).toBe('holding')
    expect(market.pricePerSqmHuf).toBeGreaterThan(0)
  })
})

describe('nextMonth: company property profit flows through TAO/KIVA, not personal SZJA', () => {
  it('folds company-owned rental profit into the company tax base', () => {
    let state = companyOwnerState(300_000_000)
    state = { ...state, company: { ...state.company!, companyCashHuf: 300_000_000 } }
    const bought = buyCompanyPropertyAction(state, 'company', 'xi', 50, 300_000, {
      useLoan: false,
      useSzechenyi: false,
    })
    const after = nextMonth(bought, defaultDecisions, createRng(1))
    const report = after.history[0]
    // No personal rental income/SZJA should show up for a company-owned
    // property - it is taxed once, inside companyProfitHuf.
    expect(report.rentalIncomeHuf).toBeUndefined()
    expect(report.companyProfitHuf).toBeDefined()
  })
})

describe('nextMonth: holding dividend and intercompany transfer', () => {
  it('moves company cash to the holding tax-free via transferToHoldingHuf', () => {
    let state = companyOwnerState(300_000_000)
    state = foundHoldingAction(state, 'tao')
    state = { ...state, company: { ...state.company!, companyCashHuf: 5_000_000 } }
    const decisions: Decisions = {
      ...defaultDecisions,
      company: { hourlyRateHufByDepartment: {}, dividendWithdrawalHuf: 0, transferToHoldingHuf: 2_000_000 },
    }
    const after = nextMonth(state, decisions, createRng(1))
    expect(after.holding!.cashHuf).toBeCloseTo(2_000_000, -2)
    // No personal income from this transfer - it never touches the owner.
    expect(after.history[0].dividendNetHuf).toBeUndefined()
  })

  it('taxes a holding dividend withdrawal the same way as a company one', () => {
    let state = companyOwnerState(300_000_000)
    state = foundHoldingAction(state, 'tao')
    state = { ...state, holding: { ...state.holding!, cashHuf: 1_000_000 } }
    const decisions: Decisions = { ...defaultDecisions, holding: { dividendWithdrawalHuf: 1_000_000 } }
    const after = nextMonth(state, decisions, createRng(1))
    expect(after.history[0].holdingDividendNetHuf).toBeCloseTo(1_000_000 * 0.72, 0)
  })
})
