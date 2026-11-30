import { useState } from 'react'
import { DISTRICTS, type DistrictId } from '../config/realEstate'
import { buyCompanyPropertyAction, type CompanyPropertyFinancing } from '../engine/actions'
import type { GameState } from '../engine/state'
import type { PropertyOwnerType } from '../engine/property'
import { formatHuf } from './formatters'

type Props = {
  state: GameState
  owner: Extract<PropertyOwnerType, 'company' | 'holding'>
  onStateChange: (state: GameState) => void
}

export function CompanyPropertyBuyForm({ state, owner, onStateChange }: Props) {
  const [district, setDistrict] = useState<DistrictId>('xi')
  const [sizeSqm, setSizeSqm] = useState(50)
  const [useLoan, setUseLoan] = useState(true)
  const [useSzechenyi, setUseSzechenyi] = useState(false)

  const market = state.realEstateMarket[district]
  const priceHuf = sizeSqm * market.pricePerSqmHuf
  const monthlyRentAskingHuf = Math.round(sizeSqm * market.rentPerSqmMonthlyHuf)

  function handleBuy() {
    const financing: CompanyPropertyFinancing = { useLoan, useSzechenyi }
    onStateChange(buyCompanyPropertyAction(state, owner, district, sizeSqm, monthlyRentAskingHuf, financing))
  }

  return (
    <div className="company-property-buy-form">
      <h5>Céges ingatlan vásárlása (bérbeadásra)</h5>
      <label>
        Kerület
        <select value={district} onChange={(e) => setDistrict(e.target.value as DistrictId)}>
          {(Object.keys(DISTRICTS) as DistrictId[]).map((id) => (
            <option key={id} value={id}>
              {DISTRICTS[id].label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Méret (m²)
        <input type="number" min={15} max={300} value={sizeSqm} onChange={(e) => setSizeSqm(Number(e.target.value) || 0)} />
      </label>
      <label className="checkbox-row">
        <input type="checkbox" checked={useLoan} onChange={(e) => setUseLoan(e.target.checked)} />
        Céges hitel igénybevétele (DSCR, nincs JTM)
      </label>
      {useLoan && (
        <label className="checkbox-row">
          <input type="checkbox" checked={useSzechenyi} onChange={(e) => setUseSzechenyi(e.target.checked)} />
          Széchenyi Mikrohitel MAX+ (fix 3%, max. 10 év, max. 100M Ft, 2% szerződési díj)
        </label>
      )}
      <p>
        Becsült vételár: {formatHuf(priceHuf)} &middot; becsült bérleti díj: {formatHuf(monthlyRentAskingHuf)}/hó
      </p>
      <button onClick={handleBuy}>Megvásárlás</button>
    </div>
  )
}
