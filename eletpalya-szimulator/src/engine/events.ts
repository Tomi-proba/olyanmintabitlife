import {
  BIG_ORDER_BONUS_RANGE_HUF,
  BIG_ORDER_CHANCE_PER_MONTH,
  BIG_ORDER_REPUTATION_THRESHOLD,
  ILLNESS_AGE_SCALING_MAX_MULTIPLIER,
  ILLNESS_AGE_SCALING_START_AGE,
  ILLNESS_BASE_CHANCE_PER_MONTH,
  ILLNESS_ENERGY_HIT,
  ILLNESS_INCOME_LOSS_RATIO,
  ILLNESS_LOW_ENERGY_MULTIPLIER,
  NAV_AUDIT_CHANCE_PER_MONTH_SELF_EMPLOYED,
  NAV_AUDIT_FINE_CHANCE_GIVEN_AUDIT,
  NAV_AUDIT_FINE_RANGE_HUF,
  SPECIAL_ASSESSMENT_CHANCE_PER_MONTH_PER_PROPERTY,
  SPECIAL_ASSESSMENT_COST_RANGE_HUF,
  UNPAID_INVOICE_CHANCE_PER_MONTH,
  UNPAID_INVOICE_LOSS_RATIO_RANGE,
} from '../config/events'
import { ENERGY_LOW_THRESHOLD } from '../config/wellbeing'
import { rngChance, rngRange, type Rng } from './rng'

export type EventsContext = {
  age: number
  energy: number
  activeIncomeThisMonthHuf: number
  isSoleTrader: boolean
  soleTraderReputationScore: number
  personalPropertyCount: number
}

export type EventsResult = {
  cashDeltaHuf: number
  energyDelta: number
  log: string[]
}

export function evaluateMonthlyEvents(context: EventsContext, rng: Rng): EventsResult {
  let cashDeltaHuf = 0
  let energyDelta = 0
  const log: string[] = []

  const ageFactor =
    1 +
    (Math.max(0, context.age - ILLNESS_AGE_SCALING_START_AGE) / (80 - ILLNESS_AGE_SCALING_START_AGE)) *
      (ILLNESS_AGE_SCALING_MAX_MULTIPLIER - 1)
  const lowEnergyFactor = context.energy < ENERGY_LOW_THRESHOLD ? ILLNESS_LOW_ENERGY_MULTIPLIER : 1
  const illnessChance = ILLNESS_BASE_CHANCE_PER_MONTH * ageFactor * lowEnergyFactor
  if (rngChance(rng, illnessChance)) {
    cashDeltaHuf -= context.activeIncomeThisMonthHuf * ILLNESS_INCOME_LOSS_RATIO
    energyDelta -= ILLNESS_ENERGY_HIT
    log.push('Betegség vagy sérülés miatt kiesett a munkaidőd egy része.')
  }

  if (context.isSoleTrader) {
    if (rngChance(rng, NAV_AUDIT_CHANCE_PER_MONTH_SELF_EMPLOYED)) {
      if (rngChance(rng, NAV_AUDIT_FINE_CHANCE_GIVEN_AUDIT)) {
        cashDeltaHuf -= rngRange(rng, NAV_AUDIT_FINE_RANGE_HUF[0], NAV_AUDIT_FINE_RANGE_HUF[1])
        log.push('NAV-ellenőrzés volt, és bírságot kaptál.')
      } else {
        log.push('NAV-ellenőrzés volt, de nem lett belőle bírság.')
      }
    }

    if (context.soleTraderReputationScore >= BIG_ORDER_REPUTATION_THRESHOLD && rngChance(rng, BIG_ORDER_CHANCE_PER_MONTH)) {
      cashDeltaHuf += rngRange(rng, BIG_ORDER_BONUS_RANGE_HUF[0], BIG_ORDER_BONUS_RANGE_HUF[1])
      log.push('Nagy megrendelés érkezett (a jó híred miatt).')
    }

    if (rngChance(rng, UNPAID_INVOICE_CHANCE_PER_MONTH)) {
      const lossRatio = rngRange(rng, UNPAID_INVOICE_LOSS_RATIO_RANGE[0], UNPAID_INVOICE_LOSS_RATIO_RANGE[1])
      cashDeltaHuf -= context.activeIncomeThisMonthHuf * lossRatio
      log.push('Egy ügyfél nem fizetett ki egy munkát.')
    }
  }

  for (let i = 0; i < context.personalPropertyCount; i++) {
    if (rngChance(rng, SPECIAL_ASSESSMENT_CHANCE_PER_MONTH_PER_PROPERTY)) {
      cashDeltaHuf -= rngRange(rng, SPECIAL_ASSESSMENT_COST_RANGE_HUF[0], SPECIAL_ASSESSMENT_COST_RANGE_HUF[1])
      log.push('A közgyűlés nagy felújítást szavazott meg - jött a befizetési felszólítás.')
    }
  }

  return { cashDeltaHuf, energyDelta, log }
}
