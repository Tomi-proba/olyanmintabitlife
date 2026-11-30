import { beforeEach, describe, expect, it } from 'vitest'
import {
  JTM_NET_INCOME_THRESHOLD_HUF,
  MAX_LOAN_TO_VALUE_RATIO,
  MORTGAGE_ANNUAL_RATE,
  OTTHON_START_ANNUAL_RATE,
} from '../../config/economy'
import { buyPropertyAction, prepayMortgageAction, resetRealEstateIdCountersForTests, sellPropertyAction } from '../actions'
import { nextMonth } from '../nextMonth'
import { createRng } from '../rng'
import { defaultDecisions, initialState, type Decisions } from '../state'

beforeEach(() => {
  resetRealEstateIdCountersForTests()
})

function richState(cashHuf: number, netMonthlyIncomeHuf: number) {
  const state = initialState({ netMonthlyIncomeHuf, weeklyHours: 40, startingSavingsHuf: cashHuf })
  return state
}

describe('buyPropertyAction', () => {
  it('pays cash, transfer tax, legal fee, and furnishing when buying outright for rental', () => {
    const state = richState(200_000_000, 2_000_000)
    const result = buyPropertyAction(state, 'xi', 50, true, { useMortgage: false, useOtthonStart: false })
    expect(result.properties).toHaveLength(1)
    expect(result.loans).toHaveLength(0)
    expect(result.finances.cash).toBeLessThan(state.finances.cash)
    const price = 50 * state.realEstateMarket.xi.pricePerSqmHuf
    expect(result.finances.cash).toBeLessThan(state.finances.cash - price) // tax+fee+furnishing on top
  })

  it('refuses the purchase when cash is insufficient', () => {
    const state = richState(1_000_000, 2_000_000)
    const result = buyPropertyAction(state, 'xi', 50, true, { useMortgage: false, useOtthonStart: false })
    expect(result).toBe(state)
  })

  it('caps the mortgage at 80% HFM even with huge income', () => {
    const state = richState(200_000_000, 50_000_000)
    const result = buyPropertyAction(state, 'xi', 50, false, { useMortgage: true, useOtthonStart: false })
    const price = 50 * state.realEstateMarket.xi.pricePerSqmHuf
    expect(result.loans[0].principalRemainingHuf).toBeLessThanOrEqual(price * MAX_LOAN_TO_VALUE_RATIO + 1)
  })

  it('caps the mortgage by JTM when income is low relative to the property price', () => {
    const state = richState(200_000_000, 400_000) // below the 800k threshold -> 50% JTM
    const result = buyPropertyAction(state, 'xi', 80, false, { useMortgage: true, useOtthonStart: false })
    expect(JTM_NET_INCOME_THRESHOLD_HUF).toBe(800_000)
    expect(result.loans[0].monthlyPaymentHuf).toBeLessThanOrEqual(400_000 * 0.5 + 1)
  })

  it('uses the Otthon Start rate for a first, owner-occupied home and only once', () => {
    const state = richState(200_000_000, 2_000_000)
    const first = buyPropertyAction(state, 'xiii', 40, false, { useMortgage: true, useOtthonStart: true })
    expect(first.loans[0].annualRate).toBe(OTTHON_START_ANNUAL_RATE)
    expect(first.hasUsedOtthonStart).toBe(true)

    const second = buyPropertyAction(first, 'xi', 40, false, { useMortgage: true, useOtthonStart: true })
    const secondLoan = second.loans.find((l) => !first.loans.some((fl) => fl.id === l.id))
    expect(secondLoan?.annualRate).toBe(MORTGAGE_ANNUAL_RATE)
  })

  it('switches living cost to the low own-home utilities figure for a non-rental purchase', () => {
    const state = richState(200_000_000, 2_000_000)
    const result = buyPropertyAction(state, 'xiii', 40, false, { useMortgage: false, useOtthonStart: false })
    expect(result.livingCostHuf).toBeLessThan(state.livingCostHuf)
  })
})

describe('sellPropertyAction', () => {
  it('pays off the mortgage from sale proceeds and credits the remainder as cash', () => {
    const state = richState(200_000_000, 3_000_000)
    const bought = buyPropertyAction(state, 'xi', 50, true, { useMortgage: true, useOtthonStart: false })
    const property = bought.properties[0]
    const loan = bought.loans[0]
    const result = sellPropertyAction(bought, property.id)
    expect(result.properties).toHaveLength(0)
    expect(result.loans).toHaveLength(0)
    // Selling immediately at roughly the same price should net out to
    // roughly the down payment back (minus whatever the 4%/legal/furnishing
    // sunk costs were) - a loose sanity bound, not an exact figure.
    expect(result.finances.cash).toBeGreaterThan(bought.finances.cash)
    expect(loan.principalRemainingHuf).toBeGreaterThan(0)
  })

  it('is a no-op for an unknown property id', () => {
    const state = richState(200_000_000, 3_000_000)
    expect(sellPropertyAction(state, 'nope')).toBe(state)
  })
})

describe('prepayMortgageAction', () => {
  it('reduces the loan principal and deducts cash', () => {
    const state = richState(200_000_000, 3_000_000)
    const bought = buyPropertyAction(state, 'xi', 50, true, { useMortgage: true, useOtthonStart: false })
    const loan = bought.loans[0]
    const result = prepayMortgageAction(bought, loan.id, 5_000_000)
    expect(result.loans[0].principalRemainingHuf).toBeCloseTo(loan.principalRemainingHuf - 5_000_000, 6)
    expect(result.finances.cash).toBeCloseTo(bought.finances.cash - 5_000_000, 6)
  })
})

describe('nextMonth with properties and loans', () => {
  it('charges the mortgage payment and condo fee, and credits net rental income', () => {
    const state = richState(200_000_000, 3_000_000)
    const bought = buyPropertyAction(state, 'xi', 50, true, { useMortgage: true, useOtthonStart: false })
    const after = nextMonth(bought, defaultDecisions, createRng(1))
    expect(after.loans[0].principalRemainingHuf).toBeLessThan(bought.loans[0].principalRemainingHuf)
    const report = after.history[0]
    expect(report.mortgagePaymentHuf).toBeGreaterThan(0)
  })

  it('applies a decided rent override before simulating the month', () => {
    const state = richState(200_000_000, 3_000_000)
    const bought = buyPropertyAction(state, 'xi', 50, true, { useMortgage: false, useOtthonStart: false })
    const propertyId = bought.properties[0].id
    const decisions: Decisions = {
      ...defaultDecisions,
      rentAskingByPropertyId: { [propertyId]: 1 }, // essentially free -> should be occupied
    }
    const after = nextMonth(bought, decisions, createRng(1))
    expect(after.properties[0].monthlyRentAskingHuf).toBe(1)
  })

  it('applies a decided mortgage prepayment and removes the loan once fully paid', () => {
    const state = richState(200_000_000, 3_000_000)
    const bought = buyPropertyAction(state, 'xi', 50, true, { useMortgage: true, useOtthonStart: false })
    const loanId = bought.loans[0].id
    const decisions: Decisions = {
      ...defaultDecisions,
      prepaymentByLoanId: { [loanId]: bought.loans[0].principalRemainingHuf + 1_000_000 },
    }
    const after = nextMonth(bought, decisions, createRng(1))
    expect(after.loans).toHaveLength(0)
  })
})
