import { DEFAULT_EVENT_COOLDOWN_MONTHS, MAX_EVENTS_PER_MONTH } from '../config/events'
import { nextMonth } from './nextMonth'
import { createRng, rngChance, type Rng } from './rng'
import {
  type Decisions,
  type FeedEntry,
  type GameDate,
  type GameState,
  type PendingEventInstance,
  type ScheduledEffect,
} from './state'

// A choice's effect: a pure state transition plus the feed line to show once
// the player (or an auto-resolve pass) picks it.
export type EventChoiceDefinition = {
  id: string
  label: string
  // Used when a pending event must be auto-resolved (no human in the loop -
  // e.g. a scripted playthrough test). Exactly one choice per event should
  // set this; if none do, the engine falls back to the first choice.
  isDefault?: boolean
  apply: (state: GameState, rng: Rng) => { state: GameState; feedText: string }
}

export type EventDefinition = {
  id: string
  category:
    | 'egeszseg'
    | 'munka'
    | 'vallalkozas'
    | 'ingatlan'
    | 'penz'
    | 'kapcsolatok'
    | 'veletlen'
  // Whether this event is even eligible to be offered right now.
  condition: (state: GameState) => boolean
  // This event's own absolute chance of firing THIS month, once eligible
  // and off cooldown - independent of every other event (not a shared
  // weight pool). If more than MAX_EVENTS_PER_MONTH independently fire in
  // the same month, a random subset of that size is kept.
  monthlyChance: (state: GameState) => number
  text: (state: GameState) => string
  choices: EventChoiceDefinition[]
  // Minimum months before this exact event can be offered again. Defaults
  // to DEFAULT_EVENT_COOLDOWN_MONTHS.
  cooldownMonths?: number
}

export function monthsBetween(a: GameDate, b: GameDate): number {
  return (b.year - a.year) * 12 + (b.month - a.month)
}

function defaultChoiceOf(event: EventDefinition): EventChoiceDefinition {
  return event.choices.find((c) => c.isDefault) ?? event.choices[0]
}

export function addFeedEntry(state: GameState, text: string): GameState {
  const entry: FeedEntry = { date: state.date, text }
  return { ...state, feed: [...state.feed, entry] }
}

export function setEventFlag(state: GameState, flag: string): GameState {
  if (state.eventFlags.includes(flag)) return state
  return { ...state, eventFlags: [...state.eventFlags, flag] }
}

export function hasEventFlag(state: GameState, flag: string): boolean {
  return state.eventFlags.includes(flag)
}

// Lets a choice's apply() queue up a follow-up event a number of months
// from now (event chains) - e.g. "6 hónappal később visszaüt a döntés".
export function scheduleFollowUp(state: GameState, eventId: string, monthsFromNow: number): GameState {
  const dueDate = addMonths(state.date, monthsFromNow)
  const effect: ScheduledEffect = {
    instanceId: `${eventId}-followup-${dueDate.year}-${dueDate.month}`,
    eventId,
    dueDate,
  }
  return { ...state, scheduledEffects: [...state.scheduledEffects, effect] }
}

function addMonths(date: GameDate, months: number): GameDate {
  const totalMonths0 = (date.year * 12 + (date.month - 1)) + months
  return { year: Math.floor(totalMonths0 / 12), month: (totalMonths0 % 12) + 1 }
}

function isOnCooldown(state: GameState, event: EventDefinition): boolean {
  const lastFired = state.eventCooldowns[event.id]
  if (!lastFired) return false
  const cooldown = event.cooldownMonths ?? DEFAULT_EVENT_COOLDOWN_MONTHS
  return monthsBetween(lastFired, state.date) < cooldown
}

function instantiate(event: EventDefinition, state: GameState): PendingEventInstance {
  return {
    instanceId: `${event.id}-${state.date.year}-${state.date.month}`,
    eventId: event.id,
    text: event.text(state),
    choices: event.choices.map((c) => ({ id: c.id, label: c.label })),
  }
}

// Decides which events fire this month: each eligible, off-cooldown event
// independently rolls its OWN monthlyChance (not a shared weight pool),
// which is what gives the natural "usually 0-1, occasionally more"
// 0-3-events/month feel while keeping every event's real-world frequency
// meaningful on its own. If more than MAX_EVENTS_PER_MONTH independently
// fire in the same month, a random subset of that size is kept so the
// player is never swamped.
export function rollMonthlyEvents(state: GameState, rng: Rng, allEvents: EventDefinition[]): GameState {
  const pendingIds = new Set(state.pendingEvents.map((p) => p.eventId))
  const fired = allEvents.filter(
    (e) =>
      !pendingIds.has(e.id) &&
      !isOnCooldown(state, e) &&
      e.condition(state) &&
      rngChance(rng, e.monthlyChance(state)),
  )

  let chosen = fired
  if (fired.length > MAX_EVENTS_PER_MONTH) {
    chosen = fired
      .map((e) => ({ e, roll: rng.next() }))
      .sort((a, b) => a.roll - b.roll)
      .slice(0, MAX_EVENTS_PER_MONTH)
      .map((x) => x.e)
  }

  let current = state
  for (const event of chosen) {
    current = {
      ...current,
      pendingEvents: [...current.pendingEvents, instantiate(event, current)],
      eventCooldowns: { ...current.eventCooldowns, [event.id]: current.date },
    }
  }
  return { ...current, rngState: rng.getState() }
}

// Applies a chosen EventChoiceDefinition's effect and removes the pending
// instance. Self-contained (derives its own Rng from state.rngState, like
// the other single-click actions in actions.ts) so the UI can call it with
// no extra bookkeeping. Thrown away silently if the instance/choice no
// longer exists (stale UI click after a reload) rather than crashing.
export function resolveEventChoice(
  state: GameState,
  instanceId: string,
  choiceId: string,
  allEvents: EventDefinition[],
): GameState {
  const instance = state.pendingEvents.find((p) => p.instanceId === instanceId)
  if (!instance) return state
  const definition = allEvents.find((e) => e.id === instance.eventId)
  const choice = definition?.choices.find((c) => c.id === choiceId)
  if (!definition || !choice) return state

  const rng = createRng(state.rngState)
  const result = choice.apply(state, rng)
  const withFeed = addFeedEntry({ ...result.state, rngState: rng.getState() }, result.feedText)
  return { ...withFeed, pendingEvents: withFeed.pendingEvents.filter((p) => p.instanceId !== instanceId) }
}

// Auto-resolves a single pending event with its designated default choice -
// used for bulk/scripted playthroughs where there is no human to click.
export function resolvePendingEventWithDefault(
  state: GameState,
  instanceId: string,
  allEvents: EventDefinition[],
): GameState {
  const instance = state.pendingEvents.find((p) => p.instanceId === instanceId)
  if (!instance) return state
  const definition = allEvents.find((e) => e.id === instance.eventId)
  if (!definition) return state
  return resolveEventChoice(state, instanceId, defaultChoiceOf(definition).id, allEvents)
}

// Fires any scheduled follow-ups whose due date has arrived, turning each
// into a fresh pending event for the player to resolve.
export function fireDueScheduledEffects(state: GameState, rng: Rng, allEvents: EventDefinition[]): GameState {
  const due = state.scheduledEffects.filter((s) => monthsBetween(s.dueDate, state.date) >= 0)
  if (due.length === 0) return { ...state, rngState: rng.getState() }
  const stillPending = state.scheduledEffects.filter((s) => monthsBetween(s.dueDate, state.date) < 0)
  let current = { ...state, scheduledEffects: stillPending }
  for (const effect of due) {
    const definition = allEvents.find((e) => e.id === effect.eventId)
    if (!definition) continue
    current = {
      ...current,
      pendingEvents: [...current.pendingEvents, instantiate(definition, current)],
    }
  }
  return { ...current, rngState: rng.getState() }
}

// The UI's single entry point for advancing a month: runs the pure monthly
// economic tick, then fires any due event follow-ups and rolls this
// month's new events. Left with pendingEvents to resolve before the next
// call - advanceMonth does not itself wait for them.
export function advanceMonth(
  state: GameState,
  decisions: Decisions,
  rng: Rng,
  allEvents: EventDefinition[],
): GameState {
  let next = nextMonth(state, decisions, rng)
  next = fireDueScheduledEffects(next, rng, allEvents)
  next = rollMonthlyEvents(next, rng, allEvents)
  return next
}
