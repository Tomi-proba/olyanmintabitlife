import { describe, expect, it } from 'vitest'
import { JTM_NET_INCOME_THRESHOLD_HUF, MAX_LOAN_TO_VALUE_RATIO } from '../../config/economy'
import {
  advanceLoanMonth,
  calculateMonthlyPayment,
  checkMortgageEligibility,
  createCompanyLoan,
  createGeneralCompanyLoan,
  createMortgage,
  jtmLimitRatio,
  maxPrincipalForPayment,
  prepayLoan,
} from '../mortgage'

describe('calculateMonthlyPayment / maxPrincipalForPayment', () => {
  it('amortizes a loan to (near) zero after the full term at a fixed payment', () => {
    const principal = 30_000_000
    const annualRate = 0.06
    const termMonths = 240
    const payment = calculateMonthlyPayment(principal, annualRate, termMonths)

    let balance = principal
    for (let i = 0; i < termMonths; i++) {
      const interest = balance * (annualRate / 12)
      balance = balance + interest - payment
    }
    expect(balance).toBeCloseTo(0, 0)
  })

  it('is the inverse of calculateMonthlyPayment', () => {
    const principal = 25_000_000
    const annualRate = 0.06
    const termMonths = 240
    const payment = calculateMonthlyPayment(principal, annualRate, termMonths)
    const recoveredPrincipal = maxPrincipalForPayment(payment, annualRate, termMonths)
    expect(recoveredPrincipal).toBeCloseTo(principal, 0)
  })
})

describe('jtmLimitRatio / checkMortgageEligibility', () => {
  it('uses the lower JTM ratio below the income threshold', () => {
    expect(jtmLimitRatio(JTM_NET_INCOME_THRESHOLD_HUF - 1)).toBe(0.5)
    expect(jtmLimitRatio(JTM_NET_INCOME_THRESHOLD_HUF)).toBe(0.6)
  })

  it('caps the loan by HFM (80% loan-to-value) regardless of income', () => {
    const eligibility = checkMortgageEligibility(100_000_000, 10_000_000, 0)
    expect(eligibility.maxLoanByHfmHuf).toBeCloseTo(100_000_000 * MAX_LOAN_TO_VALUE_RATIO, 6)
  })

  it('reduces the usable JTM headroom by existing debt service', () => {
    const noDebt = checkMortgageEligibility(50_000_000, 1_000_000, 0)
    const withDebt = checkMortgageEligibility(50_000_000, 1_000_000, 300_000)
    expect(withDebt.maxAdditionalMonthlyPaymentHuf).toBeCloseTo(
      noDebt.maxAdditionalMonthlyPaymentHuf - 300_000,
      6,
    )
  })

  it('never returns a negative headroom even when existing debt exceeds the JTM limit', () => {
    const eligibility = checkMortgageEligibility(50_000_000, 500_000, 10_000_000)
    expect(eligibility.maxAdditionalMonthlyPaymentHuf).toBe(0)
  })
})

describe('createMortgage', () => {
  it('uses the subsidized rate for Otthon Start loans', () => {
    const normal = createMortgage('l1', 'p1', 20_000_000, false)
    const otthonStart = createMortgage('l2', 'p1', 20_000_000, true)
    expect(otthonStart.annualRate).toBeLessThan(normal.annualRate)
    expect(otthonStart.monthlyPaymentHuf).toBeLessThan(normal.monthlyPaymentHuf)
  })

  it('tags the loan as personally owned', () => {
    expect(createMortgage('l1', 'p1', 20_000_000, false).ownerType).toBe('personal')
  })
})

describe('createCompanyLoan', () => {
  it('defaults to a company-owned loan, but can be tagged as holding-owned', () => {
    expect(createCompanyLoan('l1', 'p1', 10_000_000, false).ownerType).toBe('company')
    expect(createCompanyLoan('l1', 'p1', 10_000_000, false, 0.08, 'holding').ownerType).toBe('holding')
  })
})

describe('createGeneralCompanyLoan', () => {
  it('has no property attached and is tagged as a company loan', () => {
    const loan = createGeneralCompanyLoan('l1', 10_000_000)
    expect(loan.propertyId).toBeUndefined()
    expect(loan.ownerType).toBe('company')
    expect(loan.principalRemainingHuf).toBe(10_000_000)
  })

  it('amortizes like any other loan', () => {
    const loan = createGeneralCompanyLoan('l1', 10_000_000, 0.08)
    const result = advanceLoanMonth(loan)
    expect(result.loan?.principalRemainingHuf).toBeLessThan(10_000_000)
  })
})

describe('advanceLoanMonth', () => {
  it('splits the payment into interest and principal, reducing the balance', () => {
    const loan = createMortgage('l1', 'p1', 20_000_000, false)
    const result = advanceLoanMonth(loan)
    expect(result.loan?.principalRemainingHuf).toBeLessThan(20_000_000)
    expect(result.interestPaidHuf + result.principalPaidHuf).toBeCloseTo(loan.monthlyPaymentHuf, 2)
  })

  it('pays off and clears the loan on the final month', () => {
    const loan = createMortgage('l1', 'p1', 20_000_000, false)
    const almostDone = { ...loan, principalRemainingHuf: loan.monthlyPaymentHuf * 0.5, monthsRemaining: 1 }
    const result = advanceLoanMonth(almostDone)
    expect(result.loan).toBeNull()
  })
})

describe('prepayLoan', () => {
  it('reduces principal without changing the scheduled payment', () => {
    const loan = createMortgage('l1', 'p1', 20_000_000, false)
    const prepaid = prepayLoan(loan, 5_000_000)
    expect(prepaid.principalRemainingHuf).toBeCloseTo(15_000_000, 6)
    expect(prepaid.monthlyPaymentHuf).toBe(loan.monthlyPaymentHuf)
  })

  it('never goes below zero', () => {
    const loan = createMortgage('l1', 'p1', 1_000_000, false)
    const prepaid = prepayLoan(loan, 5_000_000)
    expect(prepaid.principalRemainingHuf).toBe(0)
  })
})
