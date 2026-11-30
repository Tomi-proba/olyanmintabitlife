import { describe, expect, it } from 'vitest'
import { MONTHLY_TIME_BUDGET_HOURS } from '../../config/economy'
import { advanceWellbeing, computeMonthlyCommittedHours } from '../wellbeing'

describe('computeMonthlyCommittedHours', () => {
  it('sums career hours, trade hours, company owner hours, and university hours', () => {
    const hours = computeMonthlyCommittedHours({
      isStudying: true,
      careerWeeklyHours: 20,
      tradeAllocatedHoursPerMonth: 40,
      companyOwnerHoursRequired: 30,
      saasStage: undefined,
    })
    const weeksPerMonth = 52 / 12
    expect(hours).toBeCloseTo(20 * weeksPerMonth + 40 + 30 + 15 * weeksPerMonth, 6)
  })

  it('adds more hours for SaaS development than for a launched, ongoing SaaS', () => {
    const base = { isStudying: false, careerWeeklyHours: 0, tradeAllocatedHoursPerMonth: 0, companyOwnerHoursRequired: 0 }
    const developing = computeMonthlyCommittedHours({ ...base, saasStage: 'fejlesztes' })
    const launched = computeMonthlyCommittedHours({ ...base, saasStage: 'elindult' })
    expect(developing).toBeGreaterThan(launched)
  })
})

describe('advanceWellbeing', () => {
  it('recovers energy and relationship when under the monthly time budget', () => {
    const result = advanceWellbeing(50, 50, MONTHLY_TIME_BUDGET_HOURS - 20)
    expect(result.energy).toBeGreaterThan(50)
    expect(result.relationship).toBeGreaterThan(50)
    expect(result.overageHours).toBe(0)
  })

  it('drains energy and relationship proportionally to the overage once over budget', () => {
    const smallOverage = advanceWellbeing(80, 80, MONTHLY_TIME_BUDGET_HOURS + 10)
    const bigOverage = advanceWellbeing(80, 80, MONTHLY_TIME_BUDGET_HOURS + 100)
    expect(smallOverage.energy).toBeLessThan(80)
    expect(bigOverage.energy).toBeLessThan(smallOverage.energy)
  })

  it('clamps energy and relationship to the 0-100 range', () => {
    const atFloor = advanceWellbeing(1, 1, MONTHLY_TIME_BUDGET_HOURS + 1000)
    expect(atFloor.energy).toBeGreaterThanOrEqual(0)
    expect(atFloor.relationship).toBeGreaterThanOrEqual(0)
    const atCeiling = advanceWellbeing(99, 99, 0)
    expect(atCeiling.energy).toBeLessThanOrEqual(100)
    expect(atCeiling.relationship).toBeLessThanOrEqual(100)
  })
})
