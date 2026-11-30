import {
  FLAT_RATE_TAX_COST_RATIO_DEFAULT,
  MINIMUM_WAGE_GROSS_MONTHLY_HUF,
  PERSONAL_INCOME_TAX_RATE,
  SOCIAL_SECURITY_CONTRIBUTION_RATE,
} from '../config/economy'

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
