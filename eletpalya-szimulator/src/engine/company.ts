import {
  ACCOUNTANT_MONTHLY_FEE_HUF,
  AUTONOMY_ORGANIC_DRIFT_PER_MONTH,
  AUTONOMY_THRESHOLD_FOR_SAFE_EXPANSION,
  BASE_OWNER_HOURS_PER_DEPARTMENT,
  EMPLOYEE_MONTHLY_QUIT_CHANCE_BASE,
  EMPLOYEE_WAGE_SENIORITY_PREMIUM_PER_SKILL_LEVEL,
  FOREMAN_AUTONOMY_BONUS,
  FOREMAN_NET_WAGE_HUF,
  MARKETING_HUF_PER_REPUTATION_POINT,
  MAX_AUTONOMY_SCORE,
  MAX_MONTHLY_MARKETING_REPUTATION_BOOST,
  PROCESS_INVESTMENT_AUTONOMY_BONUS,
  RECRUITING_BASE_MONTHS,
} from '../config/company'
import {
  SOLO_BASE_CAPACITY_HOURS,
  SOLO_BASE_DEMAND_HOURS,
  SOLO_CAPACITY_HOURS_PER_SKILL_LEVEL,
  SOLO_FIXED_COSTS_HUF,
  TRADES,
  type TradeType,
} from '../config/trades'
import type { Rng } from './rng'
import { calculateCorporateTax, type CorporateTaxRegime, type CorporateTaxResult } from './tax'

export type Employee = {
  id: string
  skillLevel: number // 1-5, fixed at hire time (Phase 3 scope: no on-the-job growth yet)
  reliability: number // 0-100
  netWageHuf: number
}

export type Department = {
  trade: TradeType
  employees: Employee[]
  hourlyRateHuf: number
  reputationScore: number // 0-100
  autonomyScore: number // 0-100, "nélkülem is működik"
  hasForeman: boolean
  recruitingMonthsRemaining: number // 0 = no open recruitment in progress
}

export type CompanyState = {
  stage: 'kft'
  taxRegime: CorporateTaxRegime
  companyCashHuf: number
  departments: Partial<Record<TradeType, Department>>
  // Céges befektetés: a cég saját számlájáról, a tulajdonosi kivét
  // (osztalék) megkerülésével befektetett pénz. Az állampapír (bondsHuf)
  // ugyanúgy adómentesen kamatozik, mint a magánszemélyeké (egyszerűsítés,
  // lásd README); az ETF (etfBalanceHuf/etfCostBasisHuf) csak kivételkor
  // adózik, társasági adókulccsal a nyereségrészre.
  etfBalanceHuf: number
  etfCostBasisHuf: number
  bondsHuf: number
}

// A holding Kft.: no departments/employees of its own (per the spec, it
// exists to receive dividends from the operating company tax-free and to
// hold investments such as property). Its own property income is still
// taxed at the corporate level (TAO/KIVA), same as the operating company.
export type HoldingState = {
  stage: 'holding'
  taxRegime: CorporateTaxRegime
  cashHuf: number
}

export function foundHolding(taxRegime: CorporateTaxRegime): HoldingState {
  return { stage: 'holding', taxRegime, cashHuf: 0 }
}

let nextEmployeeId = 1
export function resetEmployeeIdCounterForTests(): void {
  nextEmployeeId = 1
}

export function foundCompany(
  trade: TradeType,
  taxRegime: CorporateTaxRegime,
  initialReputation: number,
  initialHourlyRate: number,
): CompanyState {
  return {
    stage: 'kft',
    taxRegime,
    companyCashHuf: 0,
    departments: {
      [trade]: {
        trade,
        employees: [],
        hourlyRateHuf: initialHourlyRate,
        reputationScore: initialReputation,
        autonomyScore: 0,
        hasForeman: false,
        recruitingMonthsRemaining: 0,
      },
    },
    etfBalanceHuf: 0,
    etfCostBasisHuf: 0,
    bondsHuf: 0,
  }
}

export function emptyDepartment(trade: TradeType): Department {
  return {
    trade,
    employees: [],
    hourlyRateHuf: TRADES[trade].marketHourlyRateHuf,
    reputationScore: 40,
    autonomyScore: 0,
    hasForeman: false,
    recruitingMonthsRemaining: 0,
  }
}

export function startRecruiting(department: Department, trade: TradeType): Department {
  if (department.recruitingMonthsRemaining > 0) return department
  return { ...department, recruitingMonthsRemaining: RECRUITING_BASE_MONTHS[trade] }
}

export function hireForeman(department: Department): Department {
  if (department.hasForeman) return department
  return {
    ...department,
    hasForeman: true,
    autonomyScore: Math.min(MAX_AUTONOMY_SCORE, department.autonomyScore + FOREMAN_AUTONOMY_BONUS),
  }
}

export function investInProcesses(department: Department): Department {
  return {
    ...department,
    autonomyScore: Math.min(MAX_AUTONOMY_SCORE, department.autonomyScore + PROCESS_INVESTMENT_AUTONOMY_BONUS),
  }
}

// ASSUMPTION: azonnali, végkielégítés nélküli elbocsátás - a jelenlegi
// alkalmazott-modell nem követi a szolgálati időt, amihez a valós
// végkielégítés kötve lenne.
export function fireEmployee(department: Department, employeeId: string): Department {
  return { ...department, employees: department.employees.filter((e) => e.id !== employeeId) }
}

function randomSkillLevelForNewHire(rng: Rng): number {
  // New hires rarely walk in already at master level - weighted toward 1-3.
  const roll = rng.next()
  if (roll < 0.45) return 1
  if (roll < 0.75) return 2
  if (roll < 0.92) return 3
  if (roll < 0.99) return 4
  return 5
}

function wageForSkillLevel(trade: TradeType, skillLevel: number): number {
  const base = TRADES[trade].qualifiedEmployeeNetWageHuf
  return Math.round(base * (1 + EMPLOYEE_WAGE_SENIORITY_PREMIUM_PER_SKILL_LEVEL * (skillLevel - 1)))
}

export function ownerHoursRequired(department: Department): number {
  return BASE_OWNER_HOURS_PER_DEPARTMENT * (1 - department.autonomyScore / MAX_AUTONOMY_SCORE)
}

export type DepartmentMonthResult = {
  department: Department
  revenueHuf: number
  wageCostHuf: number
  materialAndToolCostHuf: number
  fixedCostsHuf: number
  marketingCostHuf: number
  quitEvents: number
  hiredThisMonth: boolean
}

export function advanceDepartment(
  department: Department,
  monthIndex0to11: number,
  expansionPenaltyActive: boolean,
  rng: Rng,
  marketingBudgetHuf = 0,
): DepartmentMonthResult {
  const def = TRADES[department.trade]
  let employees = department.employees
  let quitEvents = 0

  // Attrition: each employee independently might quit, less likely at a
  // more reputable, better-run company.
  const quitChance =
    EMPLOYEE_MONTHLY_QUIT_CHANCE_BASE * (1.5 - department.reputationScore / 100)
  employees = employees.filter(() => {
    const quits = rng.next() < quitChance
    if (quits) quitEvents++
    return !quits
  })

  // Recruiting
  let recruitingMonthsRemaining = department.recruitingMonthsRemaining
  let hiredThisMonth = false
  if (recruitingMonthsRemaining > 0) {
    recruitingMonthsRemaining -= 1
    if (recruitingMonthsRemaining <= 0) {
      const skillLevel = randomSkillLevelForNewHire(rng)
      employees = [
        ...employees,
        {
          id: `emp-${nextEmployeeId++}`,
          skillLevel,
          reliability: Math.round(40 + rng.next() * 50),
          netWageHuf: wageForSkillLevel(department.trade, skillLevel),
        },
      ]
      hiredThisMonth = true
      recruitingMonthsRemaining = 0
    }
  }

  const totalCapacityHours = employees.reduce(
    (sum, e) => sum + SOLO_BASE_CAPACITY_HOURS + e.skillLevel * SOLO_CAPACITY_HOURS_PER_SKILL_LEVEL,
    0,
  )
  const averageSkillLevel = employees.length
    ? employees.reduce((sum, e) => sum + e.skillLevel, 0) / employees.length
    : 0

  const seasonality = def.seasonalityByMonth[monthIndex0to11]
  const priceRatio = department.hourlyRateHuf / def.marketHourlyRateHuf
  const priceDemandFactor = clamp(1 / priceRatio ** 1.3, 0.2, 2.2)
  const reputationFactor = 0.6 + department.reputationScore * 0.008
  // Diminishing returns on headcount so an ever-growing department doesn't
  // generate unbounded revenue - demand is a market ceiling, headcount only
  // raises how much of it you can actually capture.
  const demandHours =
    SOLO_BASE_DEMAND_HOURS * employees.length ** 0.8 * seasonality * reputationFactor * priceDemandFactor

  let billableHours = Math.max(0, Math.min(demandHours, totalCapacityHours))
  if (expansionPenaltyActive) {
    billableHours *= 0.75
  }

  // One aggregate quality-mistake roll per month, more likely with a
  // greener average workforce; costs a slice of revenue and some
  // reputation, same spirit as the sole-trader mistake mechanic.
  const mistakeChance = employees.length > 0 ? Math.max(0, 0.2 - averageSkillLevel * 0.035) : 0
  const hadQualityMistake = rng.next() < mistakeChance
  const effectiveHours = hadQualityMistake ? billableHours * 0.9 : billableHours

  const revenueHuf = effectiveHours * department.hourlyRateHuf
  const materialAndToolCostHuf = billableHours * def.materialAndToolCostPerHourHuf
  const wageCostHuf =
    employees.reduce((sum, e) => sum + e.netWageHuf, 0) + (department.hasForeman ? FOREMAN_NET_WAGE_HUF : 0)
  const fixedCostsHuf = SOLO_FIXED_COSTS_HUF[department.trade]

  const marketingCostHuf = Math.max(0, marketingBudgetHuf)
  const marketingReputationBoost = Math.min(
    MAX_MONTHLY_MARKETING_REPUTATION_BOOST,
    marketingCostHuf / MARKETING_HUF_PER_REPUTATION_POINT,
  )

  const overloadPenalty = demandHours > totalCapacityHours * 1.3 && employees.length > 0 ? 1 : 0
  const mistakePenalty = hadQualityMistake ? 1.5 : 0
  const reputationDelta =
    0.3 + averageSkillLevel * 0.2 + marketingReputationBoost - overloadPenalty - mistakePenalty - quitEvents * 1.5
  const reputationScore = clamp(department.reputationScore + reputationDelta, 0, 100)
  const autonomyScore = Math.min(
    MAX_AUTONOMY_SCORE,
    department.autonomyScore + AUTONOMY_ORGANIC_DRIFT_PER_MONTH,
  )

  return {
    department: {
      ...department,
      employees,
      recruitingMonthsRemaining,
      reputationScore,
      autonomyScore,
    },
    revenueHuf,
    wageCostHuf,
    materialAndToolCostHuf,
    fixedCostsHuf,
    marketingCostHuf,
    quitEvents,
    hiredThisMonth,
  }
}

export type CompanyMonthResult = {
  company: CompanyState
  totalRevenueHuf: number
  totalCostsHuf: number
  tax: CorporateTaxResult
  totalOwnerHoursRequired: number
  events: string[]
}

export function advanceCompanyMonth(
  company: CompanyState,
  monthIndex0to11: number,
  rng: Rng,
  externalProfitHuf = 0,
  marketingBudgetHufByDepartment: Partial<Record<TradeType, number>> = {},
): CompanyMonthResult {
  const departmentKeys = Object.keys(company.departments) as TradeType[]
  const expansionPenaltyActive =
    departmentKeys.length > 1 &&
    departmentKeys.some(
      (key) => (company.departments[key]?.autonomyScore ?? 0) < AUTONOMY_THRESHOLD_FOR_SAFE_EXPANSION,
    )

  let totalRevenueHuf = 0
  let totalWageCostHuf = 0
  let totalOtherCostHuf = 0
  let totalOwnerHoursRequired = 0
  const events: string[] = []
  const departments: Partial<Record<TradeType, Department>> = {}

  for (const trade of departmentKeys) {
    const department = company.departments[trade]
    if (!department) continue
    const result = advanceDepartment(
      department,
      monthIndex0to11,
      expansionPenaltyActive,
      rng,
      marketingBudgetHufByDepartment[trade] ?? 0,
    )
    departments[trade] = result.department
    totalRevenueHuf += result.revenueHuf
    totalWageCostHuf += result.wageCostHuf
    totalOtherCostHuf += result.materialAndToolCostHuf + result.fixedCostsHuf + result.marketingCostHuf
    totalOwnerHoursRequired += ownerHoursRequired(result.department)
    if (result.hiredThisMonth) events.push(`${TRADES[trade].label}: új alkalmazott állt munkába.`)
    if (result.quitEvents > 0) events.push(`${TRADES[trade].label}: ${result.quitEvents} alkalmazott felmondott.`)
  }

  const totalCostsHuf = totalWageCostHuf + totalOtherCostHuf + ACCOUNTANT_MONTHLY_FEE_HUF
  const profitHuf = totalRevenueHuf - totalCostsHuf + externalProfitHuf
  const tax = calculateCorporateTax(profitHuf, company.taxRegime)

  return {
    company: {
      ...company,
      departments,
      companyCashHuf: company.companyCashHuf + tax.netProfitHuf,
    },
    totalRevenueHuf,
    totalCostsHuf,
    tax,
    totalOwnerHoursRequired,
    events,
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}
