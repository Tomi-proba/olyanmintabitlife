import { HOUSING_MODE_LABELS, type HousingMode } from '../config/housing'
import {
  CAR_LEASE_MONTHLY_HUF,
  CAR_LOAN_ANNUAL_RATE,
  CAR_MAINTENANCE_MONTHLY_HUF,
  CAR_PURCHASE_PRICE_HUF,
  CLOTHES_SHOPPING_COST_HUF,
  GYM_MONTHLY_COST_HUF,
  HOBBY_OUTING_COST_HUF,
  PHONE_UPGRADE_COST_HUF,
  TRAVEL_TRIP_COST_HUF,
} from '../config/lifestyle'
import {
  buyCarAction,
  buyClothesAction,
  buyPhoneAction,
  changeHousingAction,
  hobbyOutingAction,
  sellCarAction,
  toggleGymMembershipAction,
  travelTripAction,
  type CarFinancing,
} from '../engine/actions'
import type { GameState } from '../engine/state'
import { formatHuf } from './formatters'

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
}

const RENTAL_HOUSING_MODES: Exclude<HousingMode, 'sajat_lakas'>[] = [
  'szuloknel',
  'kollegium',
  'alberlet_lakotarssal',
  'alberlet_egyedul',
]

export function LifestylePanel({ state, onStateChange }: Props) {
  const { lifestyle, housing } = state

  return (
    <div className="lifestyle-panel">
      <h3>Életmód</h3>

      <div className="housing-section">
        <h4>Lakhatás — {HOUSING_MODE_LABELS[housing.mode]}</h4>
        {housing.mode === 'sajat_lakas' ? (
          <p>Saját tulajdonú lakásban élsz - a lakhatási mód váltása csak bérlők számára elérhető.</p>
        ) : (
          <div className="housing-options">
            {RENTAL_HOUSING_MODES.map((mode) => (
              <button
                key={mode}
                disabled={mode === housing.mode || (mode === 'kollegium' && state.monthsUntilGraduation <= 0)}
                onClick={() => onStateChange(changeHousingAction(state, mode))}
              >
                {HOUSING_MODE_LABELS[mode]}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="car-section">
        <h4>Autó</h4>
        {lifestyle.hasCar ? (
          <>
            <p>
              Van autód ({lifestyle.carFinancing === 'loan' ? 'hitelből' : lifestyle.carFinancing === 'lease' ? 'lízingből' : 'készpénzből'}
              vásárolva) — {formatHuf(CAR_MAINTENANCE_MONTHLY_HUF)}/hó fenntartás
              {lifestyle.carFinancing === 'lease' && <> + {formatHuf(CAR_LEASE_MONTHLY_HUF)}/hó lízingdíj</>}.
            </p>
            <button className="danger" onClick={() => onStateChange(sellCarAction(state))}>
              Autó eladása
            </button>
          </>
        ) : (
          <div className="car-options">
            {(['cash', 'loan', 'lease'] as CarFinancing[]).map((financing) => (
              <button key={financing} onClick={() => onStateChange(buyCarAction(state, financing))}>
                {financing === 'cash' && `Készpénzért (${formatHuf(CAR_PURCHASE_PRICE_HUF)})`}
                {financing === 'loan' && `Hitelre (${(CAR_LOAN_ANNUAL_RATE * 100).toFixed(0)}%/év)`}
                {financing === 'lease' && `Lízingre (${formatHuf(CAR_LEASE_MONTHLY_HUF)}/hó)`}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="gym-section">
        <h4>Edzőterem</h4>
        <p>
          {lifestyle.gymMembership ? 'Van bérletes tagságod' : 'Nincs bérletes tagságod'} (
          {formatHuf(GYM_MONTHLY_COST_HUF)}/hó)
        </p>
        <button onClick={() => onStateChange(toggleGymMembershipAction(state))}>
          {lifestyle.gymMembership ? 'Bérlet lemondása' : 'Bérlet indítása'}
        </button>
      </div>

      <div className="shopping-section">
        <h4>Vásárlás / kikapcsolódás</h4>
        <div className="shopping-actions">
          <button onClick={() => onStateChange(buyPhoneAction(state))}>
            Új telefon ({formatHuf(PHONE_UPGRADE_COST_HUF)})
          </button>
          <button onClick={() => onStateChange(buyClothesAction(state))}>
            Ruhavásárlás ({formatHuf(CLOTHES_SHOPPING_COST_HUF)})
          </button>
          <button onClick={() => onStateChange(hobbyOutingAction(state))}>
            Hobbi/kiruccanás ({formatHuf(HOBBY_OUTING_COST_HUF)})
          </button>
          <button onClick={() => onStateChange(travelTripAction(state))}>
            Utazás ({formatHuf(TRAVEL_TRIP_COST_HUF)})
          </button>
        </div>
      </div>
    </div>
  )
}
