import { describe, expect, it } from 'vitest'
import { CAREER_LEVELS } from '../../config/career'
import {
  advanceCorporateCareer,
  careerStateToCareerLike,
  startCorporateCareer,
  switchJob,
  type CorporateCareerState,
} from '../career'
import { createRng } from '../rng'
import { grossToNetEmploymentIncome } from '../tax'

const AGE = 30 // 25+ so the young-worker SZJA exemption never interferes here

describe('startCorporateCareer', () => {
  it('starts at junior level, within the junior gross wage band', () => {
    const career = startCorporateCareer(createRng(1))
    expect(career.level).toBe('junior')
    expect(career.grossWageHuf).toBeGreaterThanOrEqual(CAREER_LEVELS.junior.grossWageRangeHuf[0])
    expect(career.grossWageHuf).toBeLessThanOrEqual(CAREER_LEVELS.junior.grossWageRangeHuf[1])
  })
})

describe('advanceCorporateCareer', () => {
  it('accrues months at the current level when not promoted', () => {
    const career = startCorporateCareer(createRng(1))
    const rng = createRng(2)
    const result = advanceCorporateCareer(career, AGE, rng)
    expect(result.next.monthsAtLevel).toBeGreaterThanOrEqual(career.monthsAtLevel)
  })

  it('eventually promotes to medior given enough months and a lot of tries', () => {
    let career = startCorporateCareer(createRng(1))
    const rng = createRng(3)
    let promoted = false
    for (let i = 0; i < 400 && !promoted; i++) {
      const result = advanceCorporateCareer(career, AGE, rng)
      career = result.next
      if (career.level === 'medior') promoted = true
    }
    expect(promoted).toBe(true)
    expect(career.monthsAtLevel).toBe(0)
  })

  it('never promotes past vezeto (top of the ladder)', () => {
    let career: CorporateCareerState = {
      ...startCorporateCareer(createRng(1)),
      level: 'vezeto',
      monthsAtLevel: 1000,
      performanceScore: 100,
    }
    const rng = createRng(4)
    for (let i = 0; i < 200; i++) {
      const result = advanceCorporateCareer(career, AGE, rng)
      career = result.next
      expect(career.level).toBe('vezeto')
    }
  })

  it('can lay the player off, zeroing income until the unemployment period ends', () => {
    // Force a layoff by starting with terrible performance across many
    // attempts - statistical, but with enough tries this is effectively
    // certain, and we only assert the invariant once it happens.
    let career = startCorporateCareer(createRng(1))
    career = { ...career, performanceScore: 0 }
    const rng = createRng(5)
    let sawLayoff = false
    for (let i = 0; i < 3000 && !sawLayoff; i++) {
      const result = advanceCorporateCareer(career, AGE, rng)
      career = result.next
      if (career.isUnemployed) {
        sawLayoff = true
        expect(result.netWageHuf).toBe(0)
      }
    }
    expect(sawLayoff).toBe(true)
  })

  it('pays zero wage while unemployed, then resumes paying afterward', () => {
    const base = startCorporateCareer(createRng(1))
    const unemployed = { ...base, isUnemployed: true, unemploymentMonthsRemaining: 2 }
    const rng = createRng(1)
    const month1 = advanceCorporateCareer(unemployed, AGE, rng)
    expect(month1.netWageHuf).toBe(0)
    expect(month1.next.isUnemployed).toBe(true)
    const month2 = advanceCorporateCareer(month1.next, AGE, rng)
    expect(month2.next.isUnemployed).toBe(false)
  })

  it('reports the gross-to-net converted wage, not the raw gross figure', () => {
    // Skip past any seed that happens to trigger a layoff (netWageHuf=0 -
    // a real but separately-tested branch); we want the "ordinary month"
    // path here.
    const career = startCorporateCareer(createRng(1))
    let result = advanceCorporateCareer(career, AGE, createRng(6))
    for (let seed = 7; result.netWageHuf === 0; seed++) {
      result = advanceCorporateCareer(career, AGE, createRng(seed))
    }
    const expectedNet = grossToNetEmploymentIncome(result.next.grossWageHuf, AGE).netHuf
    expect(result.netWageHuf).toBeCloseTo(expectedNet, 6)
    expect(result.netWageHuf).toBeLessThan(result.next.grossWageHuf)
  })

  it('exempts under-25 workers from SZJA up to the cap, raising their net pay', () => {
    const career = startCorporateCareer(createRng(1))
    let youngResult = advanceCorporateCareer(career, 22, createRng(6))
    let olderResult = advanceCorporateCareer(career, 30, createRng(6))
    for (let seed = 7; youngResult.netWageHuf === 0 || olderResult.netWageHuf === 0; seed++) {
      youngResult = advanceCorporateCareer(career, 22, createRng(seed))
      olderResult = advanceCorporateCareer(career, 30, createRng(seed))
    }
    expect(youngResult.netWageHuf).toBeGreaterThan(olderResult.netWageHuf)
  })
})

describe('switchJob', () => {
  it('usually raises the gross wage within the configured range', () => {
    const base = startCorporateCareer(createRng(1))
    const rng = createRng(42)
    const result = switchJob(base, AGE, rng)
    if (!result.next.isUnemployed) {
      expect(result.next.grossWageHuf).toBeGreaterThanOrEqual(base.grossWageHuf)
    }
  })

  it('resets monthsAtLevel so the promotion clock restarts', () => {
    const base = { ...startCorporateCareer(createRng(1)), monthsAtLevel: 10 }
    const rng = createRng(1)
    const result = switchJob(base, AGE, rng)
    expect(result.next.monthsAtLevel).toBe(0)
  })
})

describe('careerStateToCareerLike', () => {
  it('reports zero income and hours while unemployed', () => {
    const career = { ...startCorporateCareer(createRng(1)), isUnemployed: true }
    const careerLike = careerStateToCareerLike(career, AGE)
    expect(careerLike.netMonthlyIncomeHuf).toBe(0)
    expect(careerLike.weeklyHours).toBe(0)
  })

  it('reports the net wage and label while employed', () => {
    const career = startCorporateCareer(createRng(1))
    const careerLike = careerStateToCareerLike(career, AGE)
    expect(careerLike.netMonthlyIncomeHuf).toBeCloseTo(
      grossToNetEmploymentIncome(career.grossWageHuf, AGE).netHuf,
      6,
    )
    expect(careerLike.label).toBe(CAREER_LEVELS.junior.label)
  })
})
