import {
  DSCR_MINIMUM_RATIO,
  JTM_LIMIT_ABOVE_NET_INCOME_THRESHOLD,
  JTM_LIMIT_BELOW_NET_INCOME_THRESHOLD,
  JTM_NET_INCOME_THRESHOLD_HUF,
  MAX_LOAN_TO_VALUE_RATIO,
  MORTGAGE_ANNUAL_RATE,
  OTTHON_START_ANNUAL_RATE,
  SZECHENYI_MAX_PLUS_ARRANGEMENT_FEE_CAP_HUF,
  SZECHENYI_MAX_PLUS_ARRANGEMENT_FEE_RATE,
  SZECHENYI_MAX_PLUS_MAX_HUF,
  SZECHENYI_MAX_PLUS_MAX_YEARS,
  SZECHENYI_MAX_PLUS_RATE,
} from '../config/economy'
import {
  COMPANY_LOAN_ANNUAL_RATE,
  COMPANY_LOAN_TERM_YEARS,
  GENERAL_COMPANY_LOAN_TERM_YEARS,
} from '../config/company'
import { MORTGAGE_TERM_YEARS } from '../config/realEstate'
import type { PropertyOwnerType } from './property'

export type Loan = {
  id: string
  // undefined for a general-purpose loan not tied to a specific property
  // (e.g. a company working-capital loan).
  propertyId: string | undefined
  ownerType: PropertyOwnerType
  principalRemainingHuf: number
  annualRate: number
  monthlyPaymentHuf: number
  monthsRemaining: number
  isOtthonStart: boolean
}

// Standard annuity formula: the fixed monthly payment that fully
// amortizes `principalHuf` over `termMonths` at `annualRate`.
export function calculateMonthlyPayment(principalHuf: number, annualRate: number, termMonths: number): number {
  const r = annualRate / 12
  if (r === 0) return principalHuf / termMonths
  return (principalHuf * r * (1 + r) ** termMonths) / ((1 + r) ** termMonths - 1)
}

// Inverse of calculateMonthlyPayment: the largest principal that can be
// amortized within maxMonthlyPaymentHuf.
export function maxPrincipalForPayment(maxMonthlyPaymentHuf: number, annualRate: number, termMonths: number): number {
  const r = annualRate / 12
  if (r === 0) return maxMonthlyPaymentHuf * termMonths
  return (maxMonthlyPaymentHuf * ((1 + r) ** termMonths - 1)) / (r * (1 + r) ** termMonths)
}

export function jtmLimitRatio(netMonthlyIncomeHuf: number): number {
  return netMonthlyIncomeHuf < JTM_NET_INCOME_THRESHOLD_HUF
    ? JTM_LIMIT_BELOW_NET_INCOME_THRESHOLD
    : JTM_LIMIT_ABOVE_NET_INCOME_THRESHOLD
}

export type MortgageEligibility = {
  maxLoanByHfmHuf: number
  maxMonthlyPaymentByJtmHuf: number
  // The binding constraint once existing debt service is taken into
  // account - this is what the player can actually still take on.
  maxAdditionalMonthlyPaymentHuf: number
}

// netMonthlyIncomeHuf should already be the household's net income;
// existingMonthlyDebtServiceHuf covers all other loan payments already
// committed (JTM is a share of income across ALL debt, not per-loan).
export function checkMortgageEligibility(
  propertyValueHuf: number,
  netMonthlyIncomeHuf: number,
  existingMonthlyDebtServiceHuf: number,
): MortgageEligibility {
  const maxLoanByHfmHuf = propertyValueHuf * MAX_LOAN_TO_VALUE_RATIO
  const maxMonthlyPaymentByJtmHuf = netMonthlyIncomeHuf * jtmLimitRatio(netMonthlyIncomeHuf)
  const maxAdditionalMonthlyPaymentHuf = Math.max(0, maxMonthlyPaymentByJtmHuf - existingMonthlyDebtServiceHuf)
  return { maxLoanByHfmHuf, maxMonthlyPaymentByJtmHuf, maxAdditionalMonthlyPaymentHuf }
}

export function createMortgage(
  id: string,
  propertyId: string,
  principalHuf: number,
  isOtthonStart: boolean,
  // The current macro mortgage rate for new, non-subsidized loans - Otthon
  // Start keeps its own fixed subsidized rate regardless of the market.
  // Defaults to the long-run constant when the caller doesn't track a
  // live macro rate (e.g. in older tests).
  currentMarketRate: number = MORTGAGE_ANNUAL_RATE,
): Loan {
  const annualRate = isOtthonStart ? OTTHON_START_ANNUAL_RATE : currentMarketRate
  const termMonths = MORTGAGE_TERM_YEARS * 12
  return {
    id,
    propertyId,
    ownerType: 'personal',
    principalRemainingHuf: principalHuf,
    annualRate,
    monthlyPaymentHuf: calculateMonthlyPayment(principalHuf, annualRate, termMonths),
    monthsRemaining: termMonths,
    isOtthonStart,
  }
}

export type LoanMonthResult = {
  loan: Loan | null // null once paid off
  interestPaidHuf: number
  principalPaidHuf: number
}

export function advanceLoanMonth(loan: Loan): LoanMonthResult {
  const interestHuf = loan.principalRemainingHuf * (loan.annualRate / 12)
  const principalPaidHuf = Math.min(loan.monthlyPaymentHuf - interestHuf, loan.principalRemainingHuf)
  const principalRemainingHuf = loan.principalRemainingHuf - principalPaidHuf
  const monthsRemaining = loan.monthsRemaining - 1

  if (principalRemainingHuf <= 0.01 || monthsRemaining <= 0) {
    return { loan: null, interestPaidHuf: interestHuf, principalPaidHuf: loan.principalRemainingHuf }
  }
  return {
    loan: { ...loan, principalRemainingHuf, monthsRemaining },
    interestPaidHuf: interestHuf,
    principalPaidHuf,
  }
}

// Extra, voluntary principal repayment (előtörlesztés) on top of the
// regular monthly payment; the term shortens, the payment stays the same.
export function prepayLoan(loan: Loan, extraAmountHuf: number): Loan {
  const principalRemainingHuf = Math.max(0, loan.principalRemainingHuf - extraAmountHuf)
  return { ...loan, principalRemainingHuf }
}

// --- Céges (company/holding) ingatlanhitel ---
// No JTM for a company loan - the binding constraint is DSCR (the
// property's rent must cover at least DSCR_MINIMUM_RATIO x the monthly
// payment) plus a minimum equity contribution.
export function maxCompanyLoanByDscr(monthlyRentHuf: number, annualRate: number, termMonths: number): number {
  const maxMonthlyPaymentHuf = monthlyRentHuf / DSCR_MINIMUM_RATIO
  return maxPrincipalForPayment(maxMonthlyPaymentHuf, annualRate, termMonths)
}

export function createCompanyLoan(
  id: string,
  propertyId: string,
  principalHuf: number,
  useSzechenyi: boolean,
  currentMarketRate: number = COMPANY_LOAN_ANNUAL_RATE,
  ownerType: Extract<PropertyOwnerType, 'company' | 'holding'> = 'company',
): Loan {
  const annualRate = useSzechenyi ? SZECHENYI_MAX_PLUS_RATE : currentMarketRate
  const termYears = useSzechenyi ? SZECHENYI_MAX_PLUS_MAX_YEARS : COMPANY_LOAN_TERM_YEARS
  const termMonths = termYears * 12
  return {
    id,
    propertyId,
    ownerType,
    principalRemainingHuf: principalHuf,
    annualRate,
    monthlyPaymentHuf: calculateMonthlyPayment(principalHuf, annualRate, termMonths),
    monthsRemaining: termMonths,
    isOtthonStart: false,
  }
}

export function szechenyiArrangementFee(principalHuf: number): number {
  return Math.min(principalHuf * SZECHENYI_MAX_PLUS_ARRANGEMENT_FEE_RATE, SZECHENYI_MAX_PLUS_ARRANGEMENT_FEE_CAP_HUF)
}

export const SZECHENYI_MAX_LOAN_HUF = SZECHENYI_MAX_PLUS_MAX_HUF

// --- Általános, fedezetlen céges forgóeszközhitel (nem ingatlanhoz kötött) ---
export function createGeneralCompanyLoan(
  id: string,
  principalHuf: number,
  currentMarketRate: number = COMPANY_LOAN_ANNUAL_RATE,
): Loan {
  const termMonths = GENERAL_COMPANY_LOAN_TERM_YEARS * 12
  return {
    id,
    propertyId: undefined,
    ownerType: 'company',
    principalRemainingHuf: principalHuf,
    annualRate: currentMarketRate,
    monthlyPaymentHuf: calculateMonthlyPayment(principalHuf, currentMarketRate, termMonths),
    monthsRemaining: termMonths,
    isOtthonStart: false,
  }
}

// --- Általános, fedezetlen SZEMÉLYI hitel (nem ingatlanhoz kötött) ---
export function createPersonalLoan(
  id: string,
  principalHuf: number,
  annualRate: number,
  termYears: number,
): Loan {
  const termMonths = termYears * 12
  return {
    id,
    propertyId: undefined,
    ownerType: 'personal',
    principalRemainingHuf: principalHuf,
    annualRate,
    monthlyPaymentHuf: calculateMonthlyPayment(principalHuf, annualRate, termMonths),
    monthsRemaining: termMonths,
    isOtthonStart: false,
  }
}
