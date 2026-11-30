import {
  CORPORATE_TAX_RATE,
  FLAT_RATE_TAX_COST_RATIO_DEFAULT,
  KIVA_RATE,
  MINIMUM_WAGE_GROSS_MONTHLY_HUF,
  PERSONAL_INCOME_TAX_RATE,
  SOCIAL_SECURITY_CONTRIBUTION_RATE,
  YOUNG_WORKER_SZJA_EXEMPTION_AGE_LIMIT,
  YOUNG_WORKER_SZJA_EXEMPTION_MONTHLY_CAP_HUF,
} from '../config/economy'
import { DIVIDEND_SZOCHO_ANNUAL_CAP_HUF, DIVIDEND_SZOCHO_RATE } from '../config/company'

export type FlatRateTaxResult = {
  revenueHuf: number
  taxableBaseHuf: number
  szjaHuf: number
  socialContributionHuf: number
  netIncomeHuf: number
}

// Átalányadó (flat-rate taxation) for an egyéni vállalkozó.
//
// Simplified model: SZJA is charged on (revenue * (1 - cost ratio)); social
// security is charged on the same taxable base, except a full-time sole
// trader (vállalkozó főállásban) must contribute on at least the minimum
// wage even in a slow or loss-making month, while a part-time one
// (mellékállásban, already covered by their main job's contributions) only
// pays on their actual taxable profit. Real Hungarian rules have more
// nuance (different minimum járulékalap floors per contribution type);
// this captures the practical difference that matters for this simulation.
export function calculateFlatRateTax(
  revenueHuf: number,
  isFullTime: boolean,
  costRatio: number = FLAT_RATE_TAX_COST_RATIO_DEFAULT,
): FlatRateTaxResult {
  const taxableBaseHuf = Math.max(0, revenueHuf * (1 - costRatio))
  const szjaHuf = taxableBaseHuf * PERSONAL_INCOME_TAX_RATE
  const socialBaseHuf = isFullTime
    ? Math.max(taxableBaseHuf, MINIMUM_WAGE_GROSS_MONTHLY_HUF)
    : taxableBaseHuf
  const socialContributionHuf = socialBaseHuf * SOCIAL_SECURITY_CONTRIBUTION_RATE
  const netIncomeHuf = revenueHuf - szjaHuf - socialContributionHuf
  return { revenueHuf, taxableBaseHuf, szjaHuf, socialContributionHuf, netIncomeHuf }
}

export type CorporateTaxRegime = 'tao' | 'kiva'

export type CorporateTaxResult = {
  profitHuf: number
  taxHuf: number
  netProfitHuf: number
}

// TAO (9%) or KIVA (10%) on company profit. Real KIVA has a different
// (cash-flow-ish) base; approximated here as a flat rate on the same
// profit figure, which is close enough at this simulation's fidelity and
// keeps the two regimes directly comparable for the player.
export function calculateCorporateTax(profitHuf: number, regime: CorporateTaxRegime): CorporateTaxResult {
  const taxableProfitHuf = Math.max(0, profitHuf)
  const rate = regime === 'tao' ? CORPORATE_TAX_RATE : KIVA_RATE
  const taxHuf = taxableProfitHuf * rate
  return { profitHuf, taxHuf, netProfitHuf: profitHuf - taxHuf }
}

export type DividendTaxResult = {
  grossHuf: number
  szjaHuf: number
  szochoHuf: number
  netHuf: number
  szochoPaidThisYearAfterHuf: number
}

// Dividend withdrawal from a company to its owner: 15% SZJA plus 13%
// szocho, the szocho capped per calendar year (the spec's "(plafonnal)").
// szochoPaidThisYearSoFarHuf lets nextMonth track the running total across
// months without this function needing to be a method on GameState.
export function calculateDividendTax(grossHuf: number, szochoPaidThisYearSoFarHuf: number): DividendTaxResult {
  const szjaHuf = grossHuf * PERSONAL_INCOME_TAX_RATE
  const szochoRemainingCapHuf = Math.max(0, DIVIDEND_SZOCHO_ANNUAL_CAP_HUF - szochoPaidThisYearSoFarHuf)
  const szochoHuf = Math.min(grossHuf * DIVIDEND_SZOCHO_RATE, szochoRemainingCapHuf)
  const netHuf = grossHuf - szjaHuf - szochoHuf
  return {
    grossHuf,
    szjaHuf,
    szochoHuf,
    netHuf,
    szochoPaidThisYearAfterHuf: szochoPaidThisYearSoFarHuf + szochoHuf,
  }
}

export type EmploymentIncomeResult = {
  grossHuf: number
  szjaHuf: number
  socialSecurityHuf: number
  netHuf: number
}

// Standard "munkabér" bruttó -> nettó: 15% SZJA + 18.5% TB-járulék, a 25
// év alattiak SZJA-mentességével (plafonnal) a diplomás karrierágban.
export function grossToNetEmploymentIncome(grossHuf: number, age: number): EmploymentIncomeResult {
  const isYoungWorker = age < YOUNG_WORKER_SZJA_EXEMPTION_AGE_LIMIT
  const szjaExemptHuf = isYoungWorker ? Math.min(grossHuf, YOUNG_WORKER_SZJA_EXEMPTION_MONTHLY_CAP_HUF) : 0
  const szjaTaxableHuf = Math.max(0, grossHuf - szjaExemptHuf)
  const szjaHuf = szjaTaxableHuf * PERSONAL_INCOME_TAX_RATE
  const socialSecurityHuf = grossHuf * SOCIAL_SECURITY_CONTRIBUTION_RATE
  return { grossHuf, szjaHuf, socialSecurityHuf, netHuf: grossHuf - szjaHuf - socialSecurityHuf }
}
