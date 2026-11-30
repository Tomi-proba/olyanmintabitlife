import { useState } from 'react'
import { DISTRICTS, type DistrictId } from '../config/realEstate'
import { buyPropertyAction, prepayMortgageAction, sellPropertyAction } from '../engine/actions'
import { currentPropertyValue } from '../engine/property'
import type { GameState } from '../engine/state'
import { formatHuf } from './formatters'

export type PropertyDecisions = {
  rentAskingByPropertyId: Partial<Record<string, number>>
}

type Props = {
  state: GameState
  onStateChange: (state: GameState) => void
  decisions: PropertyDecisions
  onDecisionsChange: (decisions: PropertyDecisions) => void
}

export function PropertiesPanel({ state, onStateChange, decisions, onDecisionsChange }: Props) {
  const [district, setDistrict] = useState<DistrictId>('xi')
  const [sizeSqm, setSizeSqm] = useState(50)
  const [isRental, setIsRental] = useState(true)
  const [useMortgage, setUseMortgage] = useState(true)
  const [useOtthonStart, setUseOtthonStart] = useState(false)
  const [prepayAmountByLoanId, setPrepayAmountByLoanId] = useState<Record<string, number>>({})

  const market = state.realEstateMarket[district]
  const priceHuf = sizeSqm * market.pricePerSqmHuf

  return (
    <div className="properties-panel">
      <h3>Ingatlanok</h3>

      <div className="district-list">
        {(Object.keys(DISTRICTS) as DistrictId[]).map((id) => {
          const def = DISTRICTS[id]
          const m = state.realEstateMarket[id]
          return (
            <div key={id} className={`district-card ${district === id ? 'selected' : ''}`} onClick={() => setDistrict(id)}>
              <strong>{def.label}</strong>
              <span>{formatHuf(m.pricePerSqmHuf)}/m²</span>
              <span>bérleti díj: {formatHuf(m.rentPerSqmMonthlyHuf)}/m²/hó</span>
            </div>
          )
        })}
      </div>

      <div className="buy-form">
        <label>
          Méret (m²)
          <input type="number" min={15} max={300} value={sizeSqm} onChange={(e) => setSizeSqm(Number(e.target.value) || 0)} />
        </label>
        <label className="checkbox-row">
          <input type="checkbox" checked={isRental} onChange={(e) => setIsRental(e.target.checked)} />
          Bérbeadásra (ha nincs kipipálva: saját lakhatás)
        </label>
        <label className="checkbox-row">
          <input type="checkbox" checked={useMortgage} onChange={(e) => setUseMortgage(e.target.checked)} />
          Lakáshitel igénybevétele
        </label>
        {!isRental && (
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={useOtthonStart}
              disabled={state.hasUsedOtthonStart}
              onChange={(e) => setUseOtthonStart(e.target.checked)}
            />
            Otthon Start (3%, csak első saját lakásra, egyszer vehető igénybe)
          </label>
        )}
        <p>Becsült vételár: {formatHuf(priceHuf)}</p>
        <button
          onClick={() =>
            onStateChange(buyPropertyAction(state, district, sizeSqm, isRental, { useMortgage, useOtthonStart }))
          }
        >
          Megvásárlás
        </button>
      </div>

      {state.properties.length > 0 && (
        <div className="owned-properties">
          <h4>Tulajdonban lévő ingatlanok</h4>
          {state.properties.map((property) => {
            const def = DISTRICTS[property.district]
            const valueHuf = currentPropertyValue(property, state.realEstateMarket)
            const loan = state.loans.find((l) => l.id === property.loanId)
            const rentAsking = decisions.rentAskingByPropertyId[property.id] ?? property.monthlyRentAskingHuf
            return (
              <div key={property.id} className="property-card">
                <strong>
                  {def.label} — {property.sizeSqm} m² ({property.isRental ? 'bérbeadott' : 'saját lakhatás'})
                </strong>
                <p>
                  Jelenlegi érték: {formatHuf(valueHuf)} &middot; Állapot: {Math.round(property.conditionScore)}/100
                </p>
                {property.isRental && (
                  <>
                    <p>{property.isOccupied ? 'Kiadva' : `Üresen áll (${property.vacantMonthsStreak}. hónapja)`}</p>
                    <label>
                      Kért bérleti díj/hó
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        value={rentAsking}
                        onChange={(e) =>
                          onDecisionsChange({
                            ...decisions,
                            rentAskingByPropertyId: {
                              ...decisions.rentAskingByPropertyId,
                              [property.id]: Number(e.target.value) || 0,
                            },
                          })
                        }
                      />
                    </label>
                  </>
                )}
                {loan && (
                  <div className="loan-info">
                    <p>
                      Hitel: {formatHuf(loan.principalRemainingHuf)} hátralék &middot;{' '}
                      {formatHuf(loan.monthlyPaymentHuf)}/hó ({(loan.annualRate * 100).toFixed(1)}%)
                    </p>
                    <div className="prepay-row">
                      <label>
                        Előtörlesztés összege (Ft)
                        <input
                          type="number"
                          min={0}
                          step={100_000}
                          value={prepayAmountByLoanId[loan.id] ?? 0}
                          onChange={(e) =>
                            setPrepayAmountByLoanId({ ...prepayAmountByLoanId, [loan.id]: Number(e.target.value) || 0 })
                          }
                        />
                      </label>
                      <button
                        onClick={() => {
                          const amount = prepayAmountByLoanId[loan.id] ?? 0
                          if (amount > 0) {
                            onStateChange(prepayMortgageAction(state, loan.id, amount))
                            setPrepayAmountByLoanId({ ...prepayAmountByLoanId, [loan.id]: 0 })
                          }
                        }}
                      >
                        Előtörlesztés most
                      </button>
                    </div>
                  </div>
                )}
                <button className="danger" onClick={() => onStateChange(sellPropertyAction(state, property.id))}>
                  Eladás
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
