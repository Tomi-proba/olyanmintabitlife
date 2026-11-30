import {
  SAAS_BANKRUPTCY_MONTHS_WITHOUT_CUSTOMERS,
  SAAS_BASE_MONTHLY_CHURN_RATE,
  SAAS_CUSTOMER_ACQUISITION_COST_HUF,
  SAAS_DEVELOPMENT_MONTHS,
  SAAS_FIXED_MONTHLY_COST_HUF,
  SAAS_MIN_MONTHLY_CHURN_RATE,
  SAAS_PRICE_PER_CUSTOMER_HUF,
  SAAS_QUALITY_DECAY_PER_MONTH,
  SAAS_SALE_ARR_MULTIPLE,
  SAAS_SERVER_COST_PER_CUSTOMER_HUF,
} from '../config/saas'
import { rngRange, type Rng } from './rng'
import { calculateFlatRateTax } from './tax'

export type SaasDevelopmentState = {
  stage: 'fejlesztes'
  monthsRemaining: number
  qualityScore: number
}

export type SaasLaunchedState = {
  stage: 'elindult'
  isFullTime: boolean
  customerCount: number
  qualityScore: number
  monthsWithoutCustomers: number
}

export type SaasState = SaasDevelopmentState | SaasLaunchedState

export function startSaas(): SaasDevelopmentState {
  return { stage: 'fejlesztes', monthsRemaining: SAAS_DEVELOPMENT_MONTHS, qualityScore: 30 }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function advanceSaasDevelopment(state: SaasDevelopmentState): SaasState {
  const monthsRemaining = state.monthsRemaining - 1
  const qualityScore = clamp(state.qualityScore + 6, 0, 100)
  if (monthsRemaining <= 0) {
    return { stage: 'elindult', isFullTime: false, customerCount: 0, qualityScore, monthsWithoutCustomers: 0 }
  }
  return { ...state, monthsRemaining, qualityScore }
}

export type SaasMonthResult = {
  next: SaasLaunchedState | null // null = csődbe ment, a vállalkozás megszűnt
  mrrHuf: number
  netIncomeHuf: number
  newCustomers: number
  churnedCustomers: number
  bankrupt: boolean
}

export function advanceSaasLaunched(
  state: SaasLaunchedState,
  marketingBudgetHuf: number,
  rng: Rng,
): SaasMonthResult {
  const qualityFactor = 0.5 + state.qualityScore / 100
  const churnRate = Math.max(
    SAAS_MIN_MONTHLY_CHURN_RATE,
    SAAS_BASE_MONTHLY_CHURN_RATE - (state.qualityScore / 100) * 0.04,
  )
  const churnedCustomers = state.customerCount * churnRate
  const newCustomers =
    marketingBudgetHuf > 0
      ? (marketingBudgetHuf / SAAS_CUSTOMER_ACQUISITION_COST_HUF) * qualityFactor * rngRange(rng, 0.7, 1.3)
      : 0
  const customerCount = Math.max(0, state.customerCount - churnedCustomers + newCustomers)

  const mrrHuf = customerCount * SAAS_PRICE_PER_CUSTOMER_HUF
  const serverCostHuf = customerCount * SAAS_SERVER_COST_PER_CUSTOMER_HUF
  const tax = calculateFlatRateTax(mrrHuf, state.isFullTime)
  const netIncomeHuf = tax.netIncomeHuf - serverCostHuf - SAAS_FIXED_MONTHLY_COST_HUF - marketingBudgetHuf

  const qualityScore = clamp(state.qualityScore - SAAS_QUALITY_DECAY_PER_MONTH, 0, 100)
  const monthsWithoutCustomers = customerCount < 1 ? state.monthsWithoutCustomers + 1 : 0
  const bankrupt = monthsWithoutCustomers >= SAAS_BANKRUPTCY_MONTHS_WITHOUT_CUSTOMERS

  return {
    next: bankrupt ? null : { ...state, customerCount, qualityScore, monthsWithoutCustomers },
    mrrHuf,
    netIncomeHuf,
    newCustomers,
    churnedCustomers,
    bankrupt,
  }
}

export function saasSaleValueHuf(state: SaasLaunchedState): number {
  return state.customerCount * SAAS_PRICE_PER_CUSTOMER_HUF * 12 * SAAS_SALE_ARR_MULTIPLE
}

export type SaasForMonthResult = {
  saas: SaasState | undefined
  netIncomeHuf: number
  mrrHuf: number
  event?: string
}

// Orchestrates the SaaS track's monthly step (development -> launched,
// with bankruptcy closing it down), mirroring advanceTradeForMonth's role
// for the trade track. Called from nextMonth.
export function advanceSaasForMonth(
  saas: SaasState | undefined,
  marketingBudgetHuf: number,
  rng: Rng,
): SaasForMonthResult {
  if (!saas) return { saas: undefined, netIncomeHuf: 0, mrrHuf: 0 }

  if (saas.stage === 'fejlesztes') {
    const next = advanceSaasDevelopment(saas)
    return {
      saas: next,
      netIncomeHuf: 0,
      mrrHuf: 0,
      event: next.stage === 'elindult' ? 'A SaaS terméked elkészült és elindult!' : undefined,
    }
  }

  const result = advanceSaasLaunched(saas, Math.max(0, marketingBudgetHuf), rng)
  return {
    saas: result.next ?? undefined,
    netIncomeHuf: result.netIncomeHuf,
    mrrHuf: result.mrrHuf,
    event: result.bankrupt ? 'A SaaS vállalkozásod ügyfelek nélkül csődbe ment és megszűnt.' : undefined,
  }
}
