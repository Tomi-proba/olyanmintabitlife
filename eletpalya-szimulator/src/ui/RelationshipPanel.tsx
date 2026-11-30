import { WEDDING_COST } from '../engine/relationships'
import { canHaveChild, canMarry, canMoveInTogether } from '../engine/relationships'
import { haveChildAction, moveInTogetherAction, proposeMarriageAction } from '../engine/actions'
import type { GameState } from '../engine/state'
import { formatHuf } from './formatters'

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
}

const STATUS_LABELS: Record<string, string> = {
  jar_valakivel: 'Jár valakivel',
  osszekoltoztek: 'Összeköltöztek',
  hazasok: 'Házasok',
}

export function RelationshipPanel({ state, onStateChange }: Props) {
  const { relationship } = state

  return (
    <div className="relationship-panel">
      <h3>Magánélet</h3>
      <p>
        Energia: {Math.round(state.player.energy)}/100 &middot; Kapcsolatok (barátok/család):{' '}
        {Math.round(state.player.relationship)}/100
      </p>
      {!relationship ? (
        <p>Jelenleg egyedülálló vagy.</p>
      ) : (
        <>
          <p>
            {STATUS_LABELS[relationship.status]} &middot; {relationship.monthsTogether}. hónap együtt
            &middot; Kapcsolat minősége: {Math.round(relationship.partnerQualityScore)}/100
            {relationship.childrenCount > 0 && <> &middot; {relationship.childrenCount} gyermek</>}
          </p>
          <div className="relationship-actions">
            {canMoveInTogether(relationship) && (
              <button onClick={() => onStateChange(moveInTogetherAction(state))}>Összeköltözés</button>
            )}
            {canMarry(relationship) && (
              <button
                onClick={() => onStateChange(proposeMarriageAction(state))}
                disabled={state.finances.cash < WEDDING_COST}
              >
                Házasság ({formatHuf(WEDDING_COST)})
              </button>
            )}
            {canHaveChild(relationship) && (
              <button onClick={() => onStateChange(haveChildAction(state))}>Gyermekvállalás</button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
