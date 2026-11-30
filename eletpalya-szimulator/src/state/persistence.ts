import type { GameState } from '../engine/state'

const STORAGE_KEY_PREFIX = 'eletpalya-szimulator:slot:'
export const SAVE_SLOT_COUNT = 3

export type SlotSummary = {
  slot: number
  savedAtIso: string
  age: number
  date: { year: number; month: number }
} | null

function slotKey(slot: number): string {
  return `${STORAGE_KEY_PREFIX}${slot}`
}

export function saveToSlot(slot: number, state: GameState): void {
  const payload = { savedAtIso: new Date().toISOString(), state }
  localStorage.setItem(slotKey(slot), JSON.stringify(payload))
}

export function loadFromSlot(slot: number): GameState | null {
  const raw = localStorage.getItem(slotKey(slot))
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as { savedAtIso: string; state: GameState }
    return parsed.state
  } catch {
    return null
  }
}

export function deleteSlot(slot: number): void {
  localStorage.removeItem(slotKey(slot))
}

export function listSlotSummaries(): SlotSummary[] {
  const summaries: SlotSummary[] = []
  for (let slot = 0; slot < SAVE_SLOT_COUNT; slot++) {
    const raw = localStorage.getItem(slotKey(slot))
    if (!raw) {
      summaries.push(null)
      continue
    }
    try {
      const parsed = JSON.parse(raw) as { savedAtIso: string; state: GameState }
      summaries.push({
        slot,
        savedAtIso: parsed.savedAtIso,
        age: parsed.state.age,
        date: parsed.state.date,
      })
    } catch {
      summaries.push(null)
    }
  }
  return summaries
}

export function exportStateToJson(state: GameState): string {
  return JSON.stringify(state, null, 2)
}

export function importStateFromJson(json: string): GameState {
  return JSON.parse(json) as GameState
}
