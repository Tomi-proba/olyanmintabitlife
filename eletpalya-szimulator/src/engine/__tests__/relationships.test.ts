import { describe, expect, it } from 'vitest'
import { COHABITATION_MIN_MONTHS_TOGETHER, MARRIAGE_MIN_MONTHS_TOGETHER, MAX_CHILDREN } from '../../config/family'
import {
  advancePartnerRelationshipForMonth,
  canHaveChild,
  canMarry,
  canMoveInTogether,
  haveChild,
  marry,
  moveInTogether,
  type PartnerRelationshipState,
} from '../relationships'
import { createRng } from '../rng'

describe('advancePartnerRelationshipForMonth', () => {
  it('eventually finds a partner for a single player', () => {
    let found = false
    for (let seed = 1; seed < 500 && !found; seed++) {
      const result = advancePartnerRelationshipForMonth(undefined, 70, createRng(seed))
      if (result.next) found = true
    }
    expect(found).toBe(true)
  })

  it('a higher player relationship score increases the chance of meeting someone', () => {
    function meetChance(playerScore: number): number {
      let count = 0
      const trials = 3000
      for (let seed = 1; seed <= trials; seed++) {
        if (advancePartnerRelationshipForMonth(undefined, playerScore, createRng(seed)).next) count++
      }
      return count / trials
    }
    expect(meetChance(100)).toBeGreaterThan(meetChance(0))
  })

  it('accrues monthsTogether while in a relationship', () => {
    const relationship: PartnerRelationshipState = {
      status: 'jar_valakivel',
      partnerQualityScore: 80,
      monthsTogether: 3,
      childrenCount: 0,
    }
    const result = advancePartnerRelationshipForMonth(relationship, 70, createRng(1))
    if (result.next) {
      expect(result.next.monthsTogether).toBe(4)
    }
  })

  it('can break up given sustained low partner quality, with a cost once cohabiting', () => {
    const relationship: PartnerRelationshipState = {
      status: 'osszekoltoztek',
      partnerQualityScore: 5,
      monthsTogether: 20,
      childrenCount: 0,
    }
    let sawBreakup = false
    for (let seed = 1; seed < 500 && !sawBreakup; seed++) {
      const result = advancePartnerRelationshipForMonth(relationship, 70, createRng(seed))
      if (!result.next) {
        sawBreakup = true
        expect(result.breakupCostHuf).toBeGreaterThan(0)
      }
    }
    expect(sawBreakup).toBe(true)
  })

  it('a breakup while just dating (not yet living together) costs nothing', () => {
    const relationship: PartnerRelationshipState = {
      status: 'jar_valakivel',
      partnerQualityScore: 5,
      monthsTogether: 10,
      childrenCount: 0,
    }
    let sawBreakup = false
    for (let seed = 1; seed < 500 && !sawBreakup; seed++) {
      const result = advancePartnerRelationshipForMonth(relationship, 70, createRng(seed))
      if (!result.next) {
        sawBreakup = true
        expect(result.breakupCostHuf).toBe(0)
      }
    }
    expect(sawBreakup).toBe(true)
  })
})

describe('milestone gates', () => {
  it('requires enough months together before moving in', () => {
    const tooEarly: PartnerRelationshipState = {
      status: 'jar_valakivel',
      partnerQualityScore: 80,
      monthsTogether: COHABITATION_MIN_MONTHS_TOGETHER - 1,
      childrenCount: 0,
    }
    const ready = { ...tooEarly, monthsTogether: COHABITATION_MIN_MONTHS_TOGETHER }
    expect(canMoveInTogether(tooEarly)).toBe(false)
    expect(canMoveInTogether(ready)).toBe(true)
    expect(moveInTogether(ready).status).toBe('osszekoltoztek')
  })

  it('requires enough months together before marrying, and not already married', () => {
    const ready: PartnerRelationshipState = {
      status: 'osszekoltoztek',
      partnerQualityScore: 80,
      monthsTogether: MARRIAGE_MIN_MONTHS_TOGETHER,
      childrenCount: 0,
    }
    expect(canMarry(ready)).toBe(true)
    expect(marry(ready).status).toBe('hazasok')
    expect(canMarry(marry(ready))).toBe(false)
  })

  it('requires cohabitation/marriage and caps the number of children', () => {
    const dating: PartnerRelationshipState = {
      status: 'jar_valakivel',
      partnerQualityScore: 80,
      monthsTogether: 100,
      childrenCount: 0,
    }
    expect(canHaveChild(dating)).toBe(false)

    const married: PartnerRelationshipState = { ...dating, status: 'hazasok' }
    expect(canHaveChild(married)).toBe(true)
    const afterChild = haveChild(married)
    expect(afterChild.next.childrenCount).toBe(1)
    expect(afterChild.netOneTimeCostHuf).toBeTypeOf('number')

    const atMax = { ...married, childrenCount: MAX_CHILDREN }
    expect(canHaveChild(atMax)).toBe(false)
  })
})
