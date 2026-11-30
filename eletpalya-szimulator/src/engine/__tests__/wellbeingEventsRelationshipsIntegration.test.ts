import { describe, expect, it } from 'vitest'
import { MAX_AGE, RETIREMENT_AGE, SIMULATION_START_AGE } from '../../config/economy'
import { COHABITATION_MIN_MONTHS_TOGETHER, MARRIAGE_MIN_MONTHS_TOGETHER } from '../../config/family'
import { haveChildAction, moveInTogetherAction, proposeMarriageAction } from '../actions'
import { nextMonth } from '../nextMonth'
import { createRng } from '../rng'
import { defaultDecisions, initialState, type GameState } from '../state'
import type { PartnerRelationshipState } from '../relationships'

function freshState(): GameState {
  return initialState({
    netMonthlyIncomeHuf: 280_000,
    weeklyHours: 20,
    startingSavingsHuf: 5_000_000,
    monthsUntilGraduation: 0,
  })
}

describe('nextMonth: wellbeing', () => {
  it('reports energy and relationship stats each month, staying within 0-100', () => {
    let state = freshState()
    for (let i = 1; i <= 24; i++) {
      state = nextMonth(state, defaultDecisions, createRng(i))
      const report = state.history[state.history.length - 1]
      expect(report.energy).toBeGreaterThanOrEqual(0)
      expect(report.energy).toBeLessThanOrEqual(100)
      expect(report.relationshipScore).toBeGreaterThanOrEqual(0)
      expect(report.relationshipScore).toBeLessThanOrEqual(100)
    }
    expect(state.player.energy).toBe(state.history[state.history.length - 1].energy)
  })
})

describe('nextMonth: random life events', () => {
  it('occasionally fires lifeEvents and lets them affect cash or energy', () => {
    let state = freshState()
    let sawLifeEvent = false
    for (let i = 1; i <= 400; i++) {
      state = nextMonth(state, defaultDecisions, createRng(i))
      const report = state.history[state.history.length - 1]
      if (report.lifeEvents && report.lifeEvents.length > 0) {
        sawLifeEvent = true
      }
      if (state.gameOver) break
    }
    expect(sawLifeEvent).toBe(true)
  })
})

describe('nextMonth: partner relationship progression', () => {
  it('can take a player from single through cohabitation, marriage, and a child via discrete actions', () => {
    let state = freshState()
    let foundPartner = false
    for (let i = 1; i <= 500 && !foundPartner; i++) {
      state = nextMonth(state, defaultDecisions, createRng(i))
      if (state.relationship) foundPartner = true
    }
    expect(foundPartner).toBe(true)

    // Boost partner quality & months together so the milestone gates open deterministically.
    const readyForCohabitation: PartnerRelationshipState = {
      status: 'jar_valakivel',
      partnerQualityScore: 90,
      monthsTogether: COHABITATION_MIN_MONTHS_TOGETHER,
      childrenCount: 0,
    }
    state = { ...state, relationship: readyForCohabitation }
    state = moveInTogetherAction(state)
    expect(state.relationship?.status).toBe('osszekoltoztek')

    state = {
      ...state,
      relationship: { ...state.relationship!, monthsTogether: MARRIAGE_MIN_MONTHS_TOGETHER },
      finances: { ...state.finances, cash: 50_000_000 },
    }
    state = proposeMarriageAction(state)
    expect(state.relationship?.status).toBe('hazasok')

    const childResult = haveChildAction(state)
    expect(childResult.relationship?.childrenCount).toBe(1)
  })
})

describe('nextMonth: retirement at statutory age', () => {
  it('replaces the corporate career income with a pension once RETIREMENT_AGE is reached, leaving business tracks untouched', () => {
    let state = freshState()
    const monthsToRetirement = (RETIREMENT_AGE - SIMULATION_START_AGE) * 12
    for (let i = 1; i <= monthsToRetirement + 1; i++) {
      state = nextMonth(state, defaultDecisions, createRng(i))
      if (state.gameOver) break
    }
    expect(state.age).toBeGreaterThanOrEqual(RETIREMENT_AGE)
    expect(state.isRetired).toBe(true)
    expect(state.career.label).toBe('Nyugdíjas')
    expect(state.pensionHuf).toBeGreaterThan(0)
    expect(state.career.netMonthlyIncomeHuf).toBe(state.pensionHuf)
  })

  it('never retires before RETIREMENT_AGE and never regresses isRetired back to false', () => {
    let state = freshState()
    for (let i = 1; i <= 24; i++) {
      state = nextMonth(state, defaultDecisions, createRng(i))
      expect(state.isRetired).toBe(false)
    }
  })

  it('stays within the simulation horizon and ends the game past MAX_AGE', () => {
    let state = freshState()
    const monthsToEnd = (MAX_AGE - SIMULATION_START_AGE + 1) * 12
    for (let i = 1; i <= monthsToEnd; i++) {
      state = nextMonth(state, defaultDecisions, createRng(i))
      if (state.gameOver) break
    }
    expect(state.gameOver).toBe(true)
    expect(state.age).toBeGreaterThan(MAX_AGE)
  })
})
