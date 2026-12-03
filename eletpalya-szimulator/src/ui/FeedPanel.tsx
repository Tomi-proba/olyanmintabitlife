import type { GameState } from '../engine/state'
import { formatDate } from './formatters'

type Props = {
  state: GameState
}

// A reverse-chronological narrative log of resolved events - the "élő
// hírfolyam". Only shows the new, choice-driven events for now; the other
// track-specific event strings (trade/company/property/career/saas/
// relationship) still surface in the "Legutóbbi havi riport" section and
// get folded in here in a later pass.
export function FeedPanel({ state }: Props) {
  const recent = state.feed.slice(-30).reverse()
  if (recent.length === 0) return null

  return (
    <div className="feed-panel">
      <h3>Hírfolyam</h3>
      <ul>
        {recent.map((entry, i) => (
          <li key={i}>
            <span className="feed-date">{formatDate(entry.date)}</span> {entry.text}
          </li>
        ))}
      </ul>
    </div>
  )
}
