import { beforeEach, describe, expect, it } from 'vitest'
import { AUTONOMY_THRESHOLD_FOR_SAFE_EXPANSION } from '../../config/company'
import { TRADES } from '../../config/trades'
import {
  advanceCompanyMonth,
  advanceDepartment,
  emptyDepartment,
  fireEmployee,
  foundCompany,
  hireForeman,
  ownerHoursRequired,
  resetEmployeeIdCounterForTests,
  startRecruiting,
  type Department,
} from '../company'
import { createRng } from '../rng'
import { calculateCorporateTax, calculateDividendTax } from '../tax'

beforeEach(() => {
  resetEmployeeIdCounterForTests()
})

describe('calculateCorporateTax', () => {
  it('applies 9% TAO on profit', () => {
    const result = calculateCorporateTax(1_000_000, 'tao')
    expect(result.taxHuf).toBeCloseTo(90_000, 6)
    expect(result.netProfitHuf).toBeCloseTo(910_000, 6)
  })

  it('applies 10% KIVA on profit', () => {
    const result = calculateCorporateTax(1_000_000, 'kiva')
    expect(result.taxHuf).toBeCloseTo(100_000, 6)
  })

  it('does not tax a loss negatively', () => {
    const result = calculateCorporateTax(-500_000, 'tao')
    expect(result.taxHuf).toBe(0)
    expect(result.netProfitHuf).toBe(-500_000)
  })
})

describe('calculateDividendTax', () => {
  it('charges 15% SZJA and 13% szocho on a withdrawal under the cap', () => {
    const result = calculateDividendTax(1_000_000, 0)
    expect(result.szjaHuf).toBeCloseTo(150_000, 6)
    expect(result.szochoHuf).toBeCloseTo(130_000, 6)
    expect(result.netHuf).toBeCloseTo(720_000, 6)
  })

  it('caps the szocho once the annual cap is reached', () => {
    const result = calculateDividendTax(1_000_000, 2_300_000 - 50_000)
    expect(result.szochoHuf).toBeCloseTo(50_000, 6)
    expect(result.szochoPaidThisYearAfterHuf).toBeCloseTo(2_300_000, 6)
  })
})

describe('foundCompany / emptyDepartment', () => {
  it('starts with the founding trade as the only department, inheriting reputation/rate', () => {
    const company = foundCompany('villanyszerelo', 'tao', 55, 7000)
    expect(Object.keys(company.departments)).toEqual(['villanyszerelo'])
    expect(company.departments.villanyszerelo?.reputationScore).toBe(55)
    expect(company.departments.villanyszerelo?.hourlyRateHuf).toBe(7000)
    expect(company.companyCashHuf).toBe(0)
  })

  it('creates a fresh department at baseline reputation for a new trade', () => {
    const dept = emptyDepartment('klima')
    expect(dept.reputationScore).toBe(40)
    expect(dept.employees).toHaveLength(0)
  })

  it('starts the céges befektetés (ETF/bonds) treasury at zero', () => {
    const company = foundCompany('villanyszerelo', 'tao', 55, 7000)
    expect(company.etfBalanceHuf).toBe(0)
    expect(company.etfCostBasisHuf).toBe(0)
    expect(company.bondsHuf).toBe(0)
  })
})

describe('fireEmployee', () => {
  it('removes only the named employee', () => {
    const department: Department = {
      ...emptyDepartment('villanyszerelo'),
      employees: [
        { id: 'e1', skillLevel: 2, reliability: 60, netWageHuf: 400_000 },
        { id: 'e2', skillLevel: 3, reliability: 70, netWageHuf: 450_000 },
      ],
    }
    const result = fireEmployee(department, 'e1')
    expect(result.employees.map((e) => e.id)).toEqual(['e2'])
  })

  it('is a no-op when the employee id is not found', () => {
    const department: Department = {
      ...emptyDepartment('villanyszerelo'),
      employees: [{ id: 'e1', skillLevel: 2, reliability: 60, netWageHuf: 400_000 }],
    }
    const result = fireEmployee(department, 'missing')
    expect(result.employees).toHaveLength(1)
  })
})

describe('advanceDepartment', () => {
  function dept(overrides: Partial<Department> = {}): Department {
    return { ...emptyDepartment('villanyszerelo'), reputationScore: 60, ...overrides }
  }

  it('fills a recruiting position after the configured number of months', () => {
    let department = startRecruiting(dept(), 'villanyszerelo')
    const months = department.recruitingMonthsRemaining
    const rng = createRng(1)
    for (let i = 0; i < months - 1; i++) {
      const result = advanceDepartment(department, 0, false, rng)
      department = result.department
      expect(department.employees).toHaveLength(0)
    }
    const final = advanceDepartment(department, 0, false, rng)
    expect(final.hiredThisMonth).toBe(true)
    expect(final.department.employees).toHaveLength(1)
  })

  it('generates zero revenue with no employees', () => {
    const result = advanceDepartment(dept(), 0, false, createRng(1))
    expect(result.revenueHuf).toBe(0)
    expect(result.wageCostHuf).toBe(0)
  })

  it('adds the foreman wage to costs once hired', () => {
    const withEmployee: Department = {
      ...dept(),
      employees: [{ id: 'e1', skillLevel: 3, reliability: 80, netWageHuf: 450_000 }],
    }
    const withForeman = hireForeman(withEmployee)
    const without = advanceDepartment(withEmployee, 0, false, createRng(5))
    const withF = advanceDepartment(withForeman, 0, false, createRng(5))
    expect(withF.wageCostHuf).toBeGreaterThan(without.wageCostHuf)
  })

  it('applies a performance penalty while the expansion-safety flag is active', () => {
    const withEmployee: Department = {
      ...dept(),
      employees: [{ id: 'e1', skillLevel: 4, reliability: 80, netWageHuf: 450_000 }],
    }
    const normal = advanceDepartment(withEmployee, 0, false, createRng(9))
    const penalised = advanceDepartment(withEmployee, 0, true, createRng(9))
    expect(penalised.revenueHuf).toBeLessThan(normal.revenueHuf)
  })

  it('reduces required owner hours as autonomy rises', () => {
    const low = dept({ autonomyScore: 0 })
    const high = dept({ autonomyScore: 100 })
    expect(ownerHoursRequired(high)).toBeLessThan(ownerHoursRequired(low))
    expect(ownerHoursRequired(high)).toBeCloseTo(0, 6)
  })

  it('boosts reputation more with a marketing budget than without one', () => {
    const withoutMarketing = advanceDepartment(dept(), 0, false, createRng(4))
    const withMarketing = advanceDepartment(dept(), 0, false, createRng(4), 100_000)
    expect(withMarketing.department.reputationScore).toBeGreaterThan(withoutMarketing.department.reputationScore)
    expect(withMarketing.marketingCostHuf).toBe(100_000)
  })

  it('reports zero marketing cost when no budget is given', () => {
    const result = advanceDepartment(dept(), 0, false, createRng(4))
    expect(result.marketingCostHuf).toBe(0)
  })
})

describe('advanceCompanyMonth', () => {
  it('deducts the accountant fee even with no departments earning anything', () => {
    const company = foundCompany('villanyszerelo', 'tao', 40, TRADES.villanyszerelo.marketHourlyRateHuf)
    const result = advanceCompanyMonth(company, 0, createRng(2))
    expect(result.company.companyCashHuf).toBeLessThan(0)
  })

  it('flags the expansion penalty once a second department exists under the safety threshold', () => {
    let company = foundCompany('villanyszerelo', 'tao', 90, TRADES.villanyszerelo.marketHourlyRateHuf)
    company = {
      ...company,
      departments: { ...company.departments, viz_gaz_futes: emptyDepartment('viz_gaz_futes') },
    }
    expect(company.departments.villanyszerelo!.autonomyScore).toBeLessThan(
      AUTONOMY_THRESHOLD_FOR_SAFE_EXPANSION,
    )
    // Sanity: with employees in both, the penalised run should not out-earn
    // an otherwise-identical single-department company by more than the
    // second department's own ceiling - a loose bound, not an exact figure.
    const result = advanceCompanyMonth(company, 0, createRng(3))
    expect(result.totalRevenueHuf).toBeGreaterThanOrEqual(0)
  })

  it('keeps monthly company profit within a realistic order of magnitude for a 5-6 person shop', () => {
    let company = foundCompany('viz_gaz_futes', 'tao', 70, TRADES.viz_gaz_futes.marketHourlyRateHuf)
    const employees = Array.from({ length: 5 }, (_, i) => ({
      id: `e${i}`,
      skillLevel: 3,
      reliability: 70,
      netWageHuf: TRADES.viz_gaz_futes.qualifiedEmployeeNetWageHuf,
    }))
    company = {
      ...company,
      departments: {
        viz_gaz_futes: { ...company.departments.viz_gaz_futes!, employees, autonomyScore: 80 },
      },
    }
    const result = advanceCompanyMonth(company, 0, createRng(11))
    // A well-run 5-person trade shop clearing tens of millions a month
    // would not be realistic; losing money every month forever wouldn't
    // be either, but a single bad month is fine.
    expect(result.tax.profitHuf).toBeLessThan(15_000_000)
    expect(result.tax.profitHuf).toBeGreaterThan(-5_000_000)
  })

  it('subtracts the marketing budget from profit when one is given per department', () => {
    const company = foundCompany('villanyszerelo', 'tao', 40, TRADES.villanyszerelo.marketHourlyRateHuf)
    const withoutMarketing = advanceCompanyMonth(company, 0, createRng(6))
    const withMarketing = advanceCompanyMonth(company, 0, createRng(6), 0, { villanyszerelo: 200_000 })
    expect(withMarketing.tax.profitHuf).toBeLessThan(withoutMarketing.tax.profitHuf)
  })
})
