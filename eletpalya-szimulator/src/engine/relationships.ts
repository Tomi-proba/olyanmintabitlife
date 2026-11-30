import {
  BREAKUP_CHANCE_GIVEN_LOW_QUALITY_PER_MONTH,
  BREAKUP_COST_HUF,
  CHILD_ONE_TIME_COST_HUF,
  CHILD_STATE_SUPPORT_HUF,
  COHABITATION_MIN_MONTHS_TOGETHER,
  FIND_PARTNER_BASE_CHANCE_PER_MONTH,
  LOW_PLAYER_RELATIONSHIP_PARTNER_QUALITY_PENALTY,
  LOW_PLAYER_RELATIONSHIP_THRESHOLD,
  MARRIAGE_MIN_MONTHS_TOGETHER,
  MAX_CHILDREN,
  PARTNER_QUALITY_DRIFT_RANGE,
  PARTNER_QUALITY_INITIAL,
  PARTNER_QUALITY_LOW_THRESHOLD,
  WEDDING_COST_HUF,
  type RelationshipStatus,
} from '../config/family'
import { rngChance, rngRange, type Rng } from './rng'

export type PartnerRelationshipState = {
  status: RelationshipStatus
  partnerQualityScore: number // 0-100
  monthsTogether: number
  childrenCount: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export type RelationshipMonthResult = {
  next: PartnerRelationshipState | undefined
  event?: string
  breakupCostHuf: number
}

// Orchestrates the monthly partner-relationship step: meeting someone
// while single, or drifting apart/together while in a relationship.
// Called every month from nextMonth, mirroring the other *ForMonth
// orchestration functions.
export function advancePartnerRelationshipForMonth(
  relationship: PartnerRelationshipState | undefined,
  playerRelationshipScore: number,
  rng: Rng,
): RelationshipMonthResult {
  if (!relationship) {
    const chance = FIND_PARTNER_BASE_CHANCE_PER_MONTH * (0.5 + playerRelationshipScore / 100)
    if (rngChance(rng, chance)) {
      return {
        next: { status: 'jar_valakivel', partnerQualityScore: PARTNER_QUALITY_INITIAL, monthsTogether: 0, childrenCount: 0 },
        event: 'Megismerkedtél valakivel, és elkezdtetek járni.',
        breakupCostHuf: 0,
      }
    }
    return { next: undefined, breakupCostHuf: 0 }
  }

  const monthsTogether = relationship.monthsTogether + 1
  const lowPlayerRelationshipPenalty =
    playerRelationshipScore < LOW_PLAYER_RELATIONSHIP_THRESHOLD ? LOW_PLAYER_RELATIONSHIP_PARTNER_QUALITY_PENALTY : 0
  const partnerQualityScore = clamp(
    relationship.partnerQualityScore + rngRange(rng, PARTNER_QUALITY_DRIFT_RANGE[0], PARTNER_QUALITY_DRIFT_RANGE[1]) - lowPlayerRelationshipPenalty,
    0,
    100,
  )

  if (partnerQualityScore < PARTNER_QUALITY_LOW_THRESHOLD && rngChance(rng, BREAKUP_CHANCE_GIVEN_LOW_QUALITY_PER_MONTH)) {
    return {
      next: undefined,
      event: relationship.status === 'hazasok' ? 'Elváltatok.' : 'Szakítottatok.',
      breakupCostHuf: relationship.status === 'jar_valakivel' ? 0 : BREAKUP_COST_HUF,
    }
  }

  return { next: { ...relationship, monthsTogether, partnerQualityScore }, breakupCostHuf: 0 }
}

export function canMoveInTogether(relationship: PartnerRelationshipState): boolean {
  return relationship.status === 'jar_valakivel' && relationship.monthsTogether >= COHABITATION_MIN_MONTHS_TOGETHER
}

export function moveInTogether(relationship: PartnerRelationshipState): PartnerRelationshipState {
  return { ...relationship, status: 'osszekoltoztek' }
}

export function canMarry(relationship: PartnerRelationshipState): boolean {
  return relationship.status !== 'hazasok' && relationship.monthsTogether >= MARRIAGE_MIN_MONTHS_TOGETHER
}

export function marry(relationship: PartnerRelationshipState): PartnerRelationshipState {
  return { ...relationship, status: 'hazasok' }
}

export const WEDDING_COST = WEDDING_COST_HUF

export function canHaveChild(relationship: PartnerRelationshipState): boolean {
  return (
    (relationship.status === 'osszekoltoztek' || relationship.status === 'hazasok') &&
    relationship.childrenCount < MAX_CHILDREN
  )
}

export type HaveChildResult = {
  next: PartnerRelationshipState
  netOneTimeCostHuf: number
}

export function haveChild(relationship: PartnerRelationshipState): HaveChildResult {
  return {
    next: { ...relationship, childrenCount: relationship.childrenCount + 1 },
    netOneTimeCostHuf: CHILD_ONE_TIME_COST_HUF - CHILD_STATE_SUPPORT_HUF,
  }
}
