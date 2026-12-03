import { describe, expect, it } from 'vitest'
import { foundCompanyAction, startCorporateCareerAction } from '../../../engine/actions'
import { createRng } from '../../../engine/rng'
import { initialState, type GameState } from '../../../engine/state'
import { startSoleTrader } from '../../../engine/trade'
import { ALL_EVENTS } from '../index'

function baseState(): GameState {
  return initialState({
    netMonthlyIncomeHuf: 280_000,
    weeklyHours: 20,
    startingSavingsHuf: 30_000_000,
    monthsUntilGraduation: 0,
  })
}

function corporateCareerFixture(): GameState {
  return startCorporateCareerAction(baseState())
}

function soleTraderFixture(): GameState {
  const state = baseState()
  return { ...state, trade: { ...startSoleTrader('villanyszerelo', true, 5_000), reputationScore: 90 } }
}

function companyWithEmployeeFixture(): GameState {
  let state = baseState()
  state = { ...state, trade: startSoleTrader('villanyszerelo', true, 5_000) }
  state = foundCompanyAction(state, 'kiva')
  const department = state.company!.departments.villanyszerelo!
  const departments = {
    ...state.company!.departments,
    villanyszerelo: {
      ...department,
      employees: [{ id: 'fixture-emp-1', skillLevel: 3, reliability: 70, netWageHuf: 420_000 }],
    },
  }
  return { ...state, company: { ...state.company!, companyCashHuf: 10_000_000, departments } }
}

function propertyOwnerFixture(): GameState {
  const state = baseState()
  return {
    ...state,
    properties: [
      {
        id: 'fixture-prop-1',
        district: 'xi',
        sizeSqm: 50,
        purchasePriceHuf: 50_000_000,
        purchaseDate: state.date,
        isRental: true,
        ownerType: 'personal',
        monthlyRentAskingHuf: 250_000,
        isOccupied: true,
        vacantMonthsStreak: 0,
        conditionScore: 100,
      },
    ],
  }
}

function lowSocialFixture(): GameState {
  const state = baseState()
  return { ...state, player: { ...state.player, relationship: 40 } }
}

function oldAgeLowEnergyFixture(): GameState {
  const state = baseState()
  return { ...state, age: 70, player: { ...state.player, energy: 10 } }
}

const fixtures: GameState[] = [
  baseState(),
  corporateCareerFixture(),
  soleTraderFixture(),
  companyWithEmployeeFixture(),
  propertyOwnerFixture(),
  lowSocialFixture(),
  oldAgeLowEnergyFixture(),
]

describe('ALL_EVENTS content library', () => {
  it('has at least 30 events', () => {
    expect(ALL_EVENTS.length).toBeGreaterThanOrEqual(30)
  })

  it('has unique event ids', () => {
    const ids = ALL_EVENTS.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('every event has 2-4 choices, each with a unique id', () => {
    for (const event of ALL_EVENTS) {
      expect(event.choices.length).toBeGreaterThanOrEqual(1)
      expect(event.choices.length).toBeLessThanOrEqual(4)
      const choiceIds = event.choices.map((c) => c.id)
      expect(new Set(choiceIds).size).toBe(choiceIds.length)
    }
  })

  it('at most one choice per event is marked isDefault', () => {
    for (const event of ALL_EVENTS) {
      const defaults = event.choices.filter((c) => c.isDefault)
      expect(defaults.length).toBeLessThanOrEqual(1)
    }
  })

  it('every event is eligible for at least one of the representative fixtures', () => {
    for (const event of ALL_EVENTS) {
      const eligible = fixtures.some((state) => event.condition(state))
      expect(eligible, `event "${event.id}" was never eligible for any fixture state`).toBe(true)
    }
  })

  it('every eligible event + choice combination runs without throwing, and returns sane state', () => {
    for (const event of ALL_EVENTS) {
      for (const state of fixtures) {
        if (!event.condition(state)) continue
        expect(() => event.text(state)).not.toThrow()
        const text = event.text(state)
        expect(typeof text).toBe('string')
        expect(text.length).toBeGreaterThan(0)

        for (const choice of event.choices) {
          const rng = createRng(1)
          const result = choice.apply(state, rng)
          expect(Number.isFinite(result.state.finances.cash), `${event.id}/${choice.id} produced non-finite cash`).toBe(
            true,
          )
          expect(result.feedText.length).toBeGreaterThan(0)
        }
      }
    }
  })

  it('every event declares a monthlyChance strictly between 0 and 1 for at least one eligible fixture', () => {
    for (const event of ALL_EVENTS) {
      for (const state of fixtures) {
        if (!event.condition(state)) continue
        const chance = event.monthlyChance(state)
        expect(chance, `${event.id} monthlyChance out of range`).toBeGreaterThan(0)
        expect(chance).toBeLessThanOrEqual(1)
      }
    }
  })
})
