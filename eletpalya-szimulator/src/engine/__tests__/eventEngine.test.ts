import { beforeEach, describe, expect, it } from 'vitest'
import {
  advanceMonth,
  fireDueScheduledEffects,
  resolveEventChoice,
  resolvePendingEventWithDefault,
  rollMonthlyEvents,
  scheduleFollowUp,
  type EventDefinition,
} from '../eventEngine'
import { createRng } from '../rng'
import { defaultDecisions, initialState, type GameState } from '../state'

function freshState(): GameState {
  return initialState({ netMonthlyIncomeHuf: 280_000, weeklyHours: 20, startingSavingsHuf: 5_000_000, monthsUntilGraduation: 0 })
}

function makeEvent(overrides: Partial<EventDefinition> = {}): EventDefinition {
  return {
    id: 'test_event',
    category: 'veletlen',
    condition: () => true,
    monthlyChance: () => 1,
    text: () => 'Teszt esemény szövege.',
    choices: [
      { id: 'a', label: 'A opció', isDefault: true, apply: (state) => ({ state, feedText: 'A-t választottad.' }) },
      { id: 'b', label: 'B opció', apply: (state) => ({ state, feedText: 'B-t választottad.' }) },
    ],
    ...overrides,
  }
}

describe('rollMonthlyEvents', () => {
  it('fires an event whose condition and monthlyChance=1 both hold', () => {
    const event = makeEvent()
    const result = rollMonthlyEvents(freshState(), createRng(1), [event])
    expect(result.pendingEvents).toHaveLength(1)
    expect(result.pendingEvents[0].eventId).toBe('test_event')
  })

  it('never fires an event whose condition is false', () => {
    const event = makeEvent({ condition: () => false })
    const result = rollMonthlyEvents(freshState(), createRng(1), [event])
    expect(result.pendingEvents).toHaveLength(0)
  })

  it('never fires an event with monthlyChance=0', () => {
    const event = makeEvent({ monthlyChance: () => 0 })
    const result = rollMonthlyEvents(freshState(), createRng(1), [event])
    expect(result.pendingEvents).toHaveLength(0)
  })

  it('respects cooldownMonths - a recently-fired event will not fire again too soon', () => {
    const event = makeEvent({ cooldownMonths: 6 })
    let state = freshState()
    state = rollMonthlyEvents(state, createRng(1), [event])
    expect(state.pendingEvents).toHaveLength(1)
    // Resolve it so it is no longer "already pending" (which alone would
    // also block a re-roll), then advance a couple of months and re-roll.
    state = resolveEventChoice(state, state.pendingEvents[0].instanceId, 'a', [event])
    state = { ...state, date: { year: state.date.year, month: state.date.month + 2 } }
    state = rollMonthlyEvents(state, createRng(2), [event])
    expect(state.pendingEvents).toHaveLength(0)
  })

  it('fires again once the cooldown has fully elapsed', () => {
    const event = makeEvent({ cooldownMonths: 2 })
    let state = freshState()
    state = rollMonthlyEvents(state, createRng(1), [event])
    state = resolveEventChoice(state, state.pendingEvents[0].instanceId, 'a', [event])
    state = { ...state, date: { year: state.date.year, month: state.date.month + 3 } }
    state = rollMonthlyEvents(state, createRng(2), [event])
    expect(state.pendingEvents).toHaveLength(1)
  })

  it('never offers the same event twice while one instance is already pending', () => {
    const event = makeEvent()
    let state = freshState()
    state = rollMonthlyEvents(state, createRng(1), [event])
    state = rollMonthlyEvents(state, createRng(2), [event])
    expect(state.pendingEvents).toHaveLength(1)
  })

  it('caps the number of simultaneously-fired events at MAX_EVENTS_PER_MONTH', () => {
    const events = Array.from({ length: 6 }, (_, i) => makeEvent({ id: `e${i}` }))
    const result = rollMonthlyEvents(freshState(), createRng(1), events)
    expect(result.pendingEvents.length).toBeLessThanOrEqual(3)
    expect(result.pendingEvents.length).toBeGreaterThan(0)
  })
})

describe('resolveEventChoice', () => {
  it('applies the chosen choice and removes the pending instance', () => {
    const event = makeEvent()
    let state = rollMonthlyEvents(freshState(), createRng(1), [event])
    const instanceId = state.pendingEvents[0].instanceId
    state = resolveEventChoice(state, instanceId, 'b', [event])
    expect(state.pendingEvents).toHaveLength(0)
    expect(state.feed[state.feed.length - 1].text).toBe('B-t választottad.')
  })

  it('is a no-op for an unknown instance or choice id', () => {
    const event = makeEvent()
    const state = rollMonthlyEvents(freshState(), createRng(1), [event])
    expect(resolveEventChoice(state, 'does-not-exist', 'a', [event])).toBe(state)
    const instanceId = state.pendingEvents[0].instanceId
    expect(resolveEventChoice(state, instanceId, 'does-not-exist', [event])).toBe(state)
  })

  it('actually mutates state via the choice apply function', () => {
    const event = makeEvent({
      choices: [{ id: 'take_cash', label: 'Vedd fel', apply: (state) => ({ state: { ...state, finances: { ...state.finances, cash: state.finances.cash + 100_000 } }, feedText: 'Kaptál pénzt.' }) }],
    })
    let state = rollMonthlyEvents(freshState(), createRng(1), [event])
    const cashBefore = state.finances.cash
    state = resolveEventChoice(state, state.pendingEvents[0].instanceId, 'take_cash', [event])
    expect(state.finances.cash).toBe(cashBefore + 100_000)
  })
})

describe('resolvePendingEventWithDefault', () => {
  it('resolves using the isDefault choice when one is marked', () => {
    const event = makeEvent()
    let state = rollMonthlyEvents(freshState(), createRng(1), [event])
    state = resolvePendingEventWithDefault(state, state.pendingEvents[0].instanceId, [event])
    expect(state.feed[state.feed.length - 1].text).toBe('A-t választottad.')
  })

  it('falls back to the first choice when none is marked default', () => {
    const event = makeEvent({
      choices: [
        { id: 'x', label: 'X', apply: (state) => ({ state, feedText: 'X eset.' }) },
        { id: 'y', label: 'Y', apply: (state) => ({ state, feedText: 'Y eset.' }) },
      ],
    })
    let state = rollMonthlyEvents(freshState(), createRng(1), [event])
    state = resolvePendingEventWithDefault(state, state.pendingEvents[0].instanceId, [event])
    expect(state.feed[state.feed.length - 1].text).toBe('X eset.')
  })
})

describe('scheduleFollowUp / fireDueScheduledEffects', () => {
  it('does not fire before the scheduled date', () => {
    const followUp = makeEvent({ id: 'followup' })
    const trigger = makeEvent({
      id: 'trigger',
      choices: [{ id: 'ok', label: 'Ok', apply: (state) => ({ state: scheduleFollowUp(state, 'followup', 6), feedText: 'Ütemezve.' }) }],
    })
    let state = rollMonthlyEvents(freshState(), createRng(1), [trigger])
    state = resolveEventChoice(state, state.pendingEvents[0].instanceId, 'ok', [trigger])
    expect(state.scheduledEffects).toHaveLength(1)
    state = { ...state, date: { year: state.date.year, month: state.date.month + 1 } }
    state = fireDueScheduledEffects(state, createRng(2), [followUp])
    expect(state.pendingEvents).toHaveLength(0)
  })

  it('fires once the due date arrives, creating a fresh pending event', () => {
    const followUp = makeEvent({ id: 'followup' })
    const trigger = makeEvent({
      id: 'trigger',
      choices: [{ id: 'ok', label: 'Ok', apply: (state) => ({ state: scheduleFollowUp(state, 'followup', 3), feedText: 'Ütemezve.' }) }],
    })
    let state = rollMonthlyEvents(freshState(), createRng(1), [trigger])
    state = resolveEventChoice(state, state.pendingEvents[0].instanceId, 'ok', [trigger])
    state = { ...state, date: { year: state.date.year, month: state.date.month + 3 } }
    state = fireDueScheduledEffects(state, createRng(2), [followUp])
    expect(state.pendingEvents).toHaveLength(1)
    expect(state.pendingEvents[0].eventId).toBe('followup')
    expect(state.scheduledEffects).toHaveLength(0)
  })
})

describe('advanceMonth', () => {
  beforeEach(() => {
    // no-op, kept for symmetry with other test files
  })

  it('advances the date exactly like nextMonth, and can surface new pending events', () => {
    const event = makeEvent()
    const before = freshState()
    const after = advanceMonth(before, defaultDecisions, createRng(1), [event])
    expect(after.date.month).toBe(before.date.month + 1)
    expect(after.pendingEvents.length).toBeGreaterThan(0)
  })

  it('a long run of advanceMonth calls, auto-resolving every pending event, stays internally consistent', () => {
    let state = freshState()
    const event = makeEvent({ monthlyChance: () => 0.3 })
    for (let i = 1; i <= 36; i++) {
      state = advanceMonth(state, defaultDecisions, createRng(i), [event])
      while (state.pendingEvents.length > 0) {
        state = resolvePendingEventWithDefault(state, state.pendingEvents[0].instanceId, [event])
      }
    }
    expect(state.pendingEvents).toHaveLength(0)
    expect(Number.isFinite(state.finances.cash)).toBe(true)
  })
})
