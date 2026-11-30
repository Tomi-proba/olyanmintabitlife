import {
  BAD_TENANT_DAMAGE_CHANCE_PER_MONTH,
  BAD_TENANT_DAMAGE_COST_RANGE_HUF,
  BASE_VACANCY_CHANCE,
  CAPITAL_GAINS_TAXABLE_FRACTION_BY_YEAR,
  CONDITION_DECAY_PER_MONTH,
  CONDO_FEE_PER_SQM_MONTHLY_HUF,
  DISTRICTS,
  FURNISHING_COST_PER_SQM_HUF,
  INSURANCE_MONTHLY_HUF,
  MARKET_MONTHLY_NOISE_STD_DEV,
  REPAIR_EVENT_CHANCE_PER_MONTH,
  REPAIR_EVENT_COST_RANGE_HUF,
  type DistrictId,
} from '../config/realEstate'
import {
  LEGAL_FEE_RATE_RANGE,
  PERSONAL_INCOME_TAX_RATE,
  PROPERTY_TRANSFER_TAX_RATE,
  RENTAL_COST_RATIO_DEFAULT,
} from '../config/economy'
import type { GameDate } from './state'
import { gaussianNoise, type Rng } from './rng'

export type MarketState = {
  pricePerSqmHuf: number
  rentPerSqmMonthlyHuf: number
  monthsSinceStart: number
}

export function initialMarketState(): Record<DistrictId, MarketState> {
  const entries = Object.entries(DISTRICTS) as [DistrictId, (typeof DISTRICTS)[DistrictId]][]
  const result = {} as Record<DistrictId, MarketState>
  for (const [id, def] of entries) {
    result[id] = { pricePerSqmHuf: def.pricePerSqmHuf, rentPerSqmMonthlyHuf: def.rentPerSqmMonthlyHuf, monthsSinceStart: 0 }
  }
  return result
}

export function advanceMarket(
  market: Record<DistrictId, MarketState>,
  rng: Rng,
): Record<DistrictId, MarketState> {
  const result = {} as Record<DistrictId, MarketState>
  for (const id of Object.keys(market) as DistrictId[]) {
    const def = DISTRICTS[id]
    const state = market[id]
    const monthsSinceStart = state.monthsSinceStart + 1
    const cyclePhase = (2 * Math.PI * monthsSinceStart) / (def.cyclePeriodYears * 12)
    const cycleAnnual = def.cycleAmplitudeAnnual * Math.sin(cyclePhase)
    const noise = gaussianNoise(rng) * MARKET_MONTHLY_NOISE_STD_DEV
    const monthlyReturn = (def.baseAppreciationAnnual + cycleAnnual) / 12 + noise
    result[id] = {
      pricePerSqmHuf: Math.max(1, state.pricePerSqmHuf * (1 + monthlyReturn)),
      // Rent follows price more smoothly (no speculative noise).
      rentPerSqmMonthlyHuf: Math.max(1, state.rentPerSqmMonthlyHuf * (1 + def.baseAppreciationAnnual / 12)),
      monthsSinceStart,
    }
  }
  return result
}

export type PropertyOwnerType = 'personal' | 'company' | 'holding'

export type Property = {
  id: string
  district: DistrictId
  sizeSqm: number
  purchasePriceHuf: number
  purchaseDate: GameDate
  isRental: boolean // false = saját lakhatás (no rental income, replaces living cost)
  ownerType: PropertyOwnerType
  monthlyRentAskingHuf: number
  isOccupied: boolean
  vacantMonthsStreak: number
  conditionScore: number // 0-100
  loanId?: string
}

export type PurchaseCostBreakdown = {
  priceHuf: number
  transferTaxHuf: number
  legalFeeHuf: number
  furnishingHuf: number
  totalCashNeededBeforeFinancingHuf: number
}

export function calculatePurchaseCosts(priceHuf: number, sizeSqm: number, isRental: boolean): PurchaseCostBreakdown {
  const transferTaxHuf = priceHuf * PROPERTY_TRANSFER_TAX_RATE
  const legalFeeRate = (LEGAL_FEE_RATE_RANGE[0] + LEGAL_FEE_RATE_RANGE[1]) / 2
  const legalFeeHuf = priceHuf * legalFeeRate
  const furnishingHuf = isRental ? sizeSqm * FURNISHING_COST_PER_SQM_HUF : 0
  return {
    priceHuf,
    transferTaxHuf,
    legalFeeHuf,
    furnishingHuf,
    totalCashNeededBeforeFinancingHuf: priceHuf + transferTaxHuf + legalFeeHuf + furnishingHuf,
  }
}

export type PropertyMonthResult = {
  property: Property
  rentalIncomeHuf: number
  szjaOnRentHuf: number
  condoFeeAndInsuranceHuf: number
  repairCostHuf: number
  event?: string
}

export function advancePropertyMonth(
  property: Property,
  market: Record<DistrictId, MarketState>,
  rng: Rng,
): PropertyMonthResult {
  const marketState = market[property.district]
  const condoFeeAndInsuranceHuf = property.sizeSqm * CONDO_FEE_PER_SQM_MONTHLY_HUF + INSURANCE_MONTHLY_HUF

  let conditionScore = Math.max(0, property.conditionScore - CONDITION_DECAY_PER_MONTH)
  let repairCostHuf = 0
  let event: string | undefined

  if (!property.isRental) {
    return {
      property: { ...property, conditionScore },
      rentalIncomeHuf: 0,
      szjaOnRentHuf: 0,
      condoFeeAndInsuranceHuf,
      repairCostHuf,
      event,
    }
  }

  const marketRentHuf = property.sizeSqm * marketState.rentPerSqmMonthlyHuf
  const priceRatio = property.monthlyRentAskingHuf / Math.max(1, marketRentHuf)
  // Overpricing drives vacancy up sharply; underpricing helps but has a
  // floor (you'll still occasionally be between tenants).
  const vacancyChance = clamp(BASE_VACANCY_CHANCE * priceRatio ** 2, 0.02, 0.8)

  let isOccupied = property.isOccupied
  let vacantMonthsStreak = property.vacantMonthsStreak
  if (!isOccupied || rng.next() < 0.08) {
    // Either already vacant, or a small chance the current tenant leaves
    // even if things were fine (lease end, life happens).
    isOccupied = rng.next() >= vacancyChance
  }
  if (isOccupied) {
    vacantMonthsStreak = 0
  } else {
    vacantMonthsStreak += 1
  }

  const rentalIncomeHuf = isOccupied ? property.monthlyRentAskingHuf : 0
  // Personal SZJA (10% deemed cost ratio) only applies to a privately-held
  // rental; a company/holding-owned one is taxed once, at the corporate
  // level, as part of that entity's own TAO/KIVA profit (see nextMonth.ts).
  const taxableBaseHuf = rentalIncomeHuf * (1 - RENTAL_COST_RATIO_DEFAULT)
  const szjaOnRentHuf = property.ownerType === 'personal' ? taxableBaseHuf * PERSONAL_INCOME_TAX_RATE : 0

  if (isOccupied && rng.next() < REPAIR_EVENT_CHANCE_PER_MONTH) {
    repairCostHuf += randomInRange(rng, REPAIR_EVENT_COST_RANGE_HUF)
    event = 'Váratlan javítás volt szükséges a bérleményben.'
    conditionScore = Math.min(100, conditionScore + 5) // the repair also fixes it up a bit
  }
  if (isOccupied && rng.next() < BAD_TENANT_DAMAGE_CHANCE_PER_MONTH) {
    const damageCostHuf = randomInRange(rng, BAD_TENANT_DAMAGE_COST_RANGE_HUF)
    repairCostHuf += damageCostHuf
    conditionScore = Math.max(0, conditionScore - 10)
    event = 'A bérlő kárt okozott a lakásban.'
  }

  return {
    property: { ...property, isOccupied, vacantMonthsStreak, conditionScore },
    rentalIncomeHuf,
    szjaOnRentHuf,
    condoFeeAndInsuranceHuf,
    repairCostHuf,
    event,
  }
}

function randomInRange(rng: Rng, [min, max]: [number, number]): number {
  return min + rng.next() * (max - min)
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export type SaleResult = {
  grossProceedsHuf: number
  capitalGainsTaxHuf: number
  netProceedsHuf: number
}

export function calculateSaleResult(
  property: Property,
  currentValueHuf: number,
  purchaseDate: GameDate,
  saleDate: GameDate,
): SaleResult {
  const gainHuf = Math.max(0, currentValueHuf - property.purchasePriceHuf)
  const yearsHeld = yearsBetween(purchaseDate, saleDate)
  const bracket = Math.min(CAPITAL_GAINS_TAXABLE_FRACTION_BY_YEAR.length - 1, Math.floor(yearsHeld))
  const taxableFraction = CAPITAL_GAINS_TAXABLE_FRACTION_BY_YEAR[bracket]
  const capitalGainsTaxHuf = gainHuf * taxableFraction * PERSONAL_INCOME_TAX_RATE
  return {
    grossProceedsHuf: currentValueHuf,
    capitalGainsTaxHuf,
    netProceedsHuf: currentValueHuf - capitalGainsTaxHuf,
  }
}

function yearsBetween(a: GameDate, b: GameDate): number {
  return (b.year - a.year) + (b.month - a.month) / 12
}

export function currentPropertyValue(property: Property, market: Record<DistrictId, MarketState>): number {
  return property.sizeSqm * market[property.district].pricePerSqmHuf
}
