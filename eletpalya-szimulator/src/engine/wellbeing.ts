import { MONTHLY_TIME_BUDGET_HOURS } from '../config/economy'
import { SAAS_DEVELOPMENT_WEEKLY_HOURS } from '../config/saas'
import {
  ENERGY_DRAIN_PER_OVERAGE_HOUR,
  ENERGY_MAX,
  ENERGY_MIN,
  ENERGY_RECOVERY_PER_MONTH_UNDER_BUDGET,
  RELATIONSHIP_DRAIN_PER_OVERAGE_HOUR,
  RELATIONSHIP_MAX,
  RELATIONSHIP_MIN,
  RELATIONSHIP_RECOVERY_PER_MONTH_UNDER_BUDGET,
  SAAS_ONGOING_WEEKLY_HOURS,
  UNIVERSITY_STUDY_WEEKLY_HOURS,
  WEEKS_PER_MONTH,
} from '../config/wellbeing'

export type HoursContext = {
  isStudying: boolean
  careerWeeklyHours: number
  tradeAllocatedHoursPerMonth: number
  companyOwnerHoursRequired: number
  saasStage: 'fejlesztes' | 'elindult' | undefined
  sideGigWeeklyHours?: number
}

// Total hours/month the player has committed across every active track -
// this is what gets compared against the fixed monthly time budget (spec:
// "~240 óra munkára fordítható idő havonta").
export function computeMonthlyCommittedHours(context: HoursContext): number {
  let hours = context.careerWeeklyHours * WEEKS_PER_MONTH + context.tradeAllocatedHoursPerMonth + context.companyOwnerHoursRequired
  if (context.isStudying) hours += UNIVERSITY_STUDY_WEEKLY_HOURS * WEEKS_PER_MONTH
  if (context.saasStage === 'fejlesztes') hours += SAAS_DEVELOPMENT_WEEKLY_HOURS * WEEKS_PER_MONTH
  if (context.saasStage === 'elindult') hours += SAAS_ONGOING_WEEKLY_HOURS * WEEKS_PER_MONTH
  hours += (context.sideGigWeeklyHours ?? 0) * WEEKS_PER_MONTH
  return hours
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export type WellbeingMonthResult = {
  energy: number
  relationship: number
  overageHours: number
}

// Over budget: energy and (friends/family) relationship both erode,
// proportionally to the overage. Under budget: both recover slowly. This
// is deliberately a soft, continuous effect rather than a hard cutoff -
// occasionally working a lot is fine, sustained overload is what erodes
// things.
export function advanceWellbeing(
  energy: number,
  relationship: number,
  totalCommittedHours: number,
): WellbeingMonthResult {
  const overageHours = Math.max(0, totalCommittedHours - MONTHLY_TIME_BUDGET_HOURS)
  const underBudget = overageHours === 0

  const energyNext = underBudget
    ? energy + ENERGY_RECOVERY_PER_MONTH_UNDER_BUDGET
    : energy - overageHours * ENERGY_DRAIN_PER_OVERAGE_HOUR
  const relationshipNext = underBudget
    ? relationship + RELATIONSHIP_RECOVERY_PER_MONTH_UNDER_BUDGET
    : relationship - overageHours * RELATIONSHIP_DRAIN_PER_OVERAGE_HOUR

  return {
    energy: clamp(energyNext, ENERGY_MIN, ENERGY_MAX),
    relationship: clamp(relationshipNext, RELATIONSHIP_MIN, RELATIONSHIP_MAX),
    overageHours,
  }
}
