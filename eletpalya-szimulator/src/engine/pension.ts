import { PENSION_FULL_CAREER_YEARS, PENSION_REPLACEMENT_RATE_FOR_FULL_CAREER } from '../config/pension'

export function calculatePensionHuf(totalCareerIncomeHuf: number, employedMonths: number): number {
  if (employedMonths <= 0) return 0
  const avgMonthlyIncomeHuf = totalCareerIncomeHuf / employedMonths
  const careerYears = employedMonths / 12
  const replacementRate =
    PENSION_REPLACEMENT_RATE_FOR_FULL_CAREER * Math.min(1, careerYears / PENSION_FULL_CAREER_YEARS)
  return avgMonthlyIncomeHuf * replacementRate
}
