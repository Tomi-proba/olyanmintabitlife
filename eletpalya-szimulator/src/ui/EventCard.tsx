import { ALL_EVENTS } from '../content/events'
import { resolveEventChoice } from '../engine/eventEngine'
import type { GameState } from '../engine/state'

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
}

// Shown whenever there is at least one event waiting for the player's
// decision - the month cannot advance further until these are resolved.
export function EventCard({ state, onStateChange }: Props) {
  const pending = state.pendingEvents[0]
  if (!pending) return null

  return (
    <div className="event-card">
      <p className="event-text">{pending.text}</p>
      <div className="event-choices">
        {pending.choices.map((choice) => (
          <button
            key={choice.id}
            onClick={() => onStateChange(resolveEventChoice(state, pending.instanceId, choice.id, ALL_EVENTS))}
          >
            {choice.label}
          </button>
        ))}
      </div>
      {state.pendingEvents.length > 1 && (
        <p className="event-queue-note">Még {state.pendingEvents.length - 1} esemény vár eldöntésre ebben a hónapban.</p>
      )}
    </div>
  )
}
