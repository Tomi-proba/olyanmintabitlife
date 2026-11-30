import { describe, expect, it } from 'vitest'
import { PENSION_FULL_CAREER_YEARS, PENSION_REPLACEMENT_RATE_FOR_FULL_CAREER } from '../../config/pension'
import { calculatePensionHuf } from '../pension'

describe('calculatePensionHuf', () => {
  it('returns 0 with no employed months', () => {
    expect(calculatePensionHuf(0, 0)).toBe(0)
    expect(calculatePensionHuf(1_000_000, 0)).toBe(0)
  })

  it('applies the full replacement rate to the average monthly income for a full career', () => {
    const employedMonths = PENSION_FULL_CAREER_YEARS * 12
    const avgMonthlyIncomeHuf = 500_000
    const result = calculatePensionHuf(avgMonthlyIncomeHuf * employedMonths, employedMonths)
    expect(result).toBeCloseTo(avgMonthlyIncomeHuf * PENSION_REPLACEMENT_RATE_FOR_FULL_CAREER, 4)
  })

  it('caps the replacement rate at the full-career rate for a longer-than-full career', () => {
    const employedMonths = (PENSION_FULL_CAREER_YEARS + 20) * 12
    const avgMonthlyIncomeHuf = 500_000
    const result = calculatePensionHuf(avgMonthlyIncomeHuf * employedMonths, employedMonths)
    expect(result).toBeCloseTo(avgMonthlyIncomeHuf * PENSION_REPLACEMENT_RATE_FOR_FULL_CAREER, 4)
  })

  it('scales the replacement rate down proportionally for a shorter career', () => {
    const employedMonths = (PENSION_FULL_CAREER_YEARS / 2) * 12
    const avgMonthlyIncomeHuf = 500_000
    const result = calculatePensionHuf(avgMonthlyIncomeHuf * employedMonths, employedMonths)
    expect(result).toBeCloseTo(avgMonthlyIncomeHuf * PENSION_REPLACEMENT_RATE_FOR_FULL_CAREER * 0.5, 4)
  })

  it('scales linearly with average monthly income', () => {
    const employedMonths = 15 * 12
    const low = calculatePensionHuf(300_000 * employedMonths, employedMonths)
    const high = calculatePensionHuf(600_000 * employedMonths, employedMonths)
    expect(high).toBeCloseTo(low * 2, 4)
  })
})
