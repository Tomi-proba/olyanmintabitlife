import {
  DISCOUNT_PROPERTY_MIN_CASH_HUF,
  DISCOUNT_PROPERTY_OCCUPIED_YEARS,
  DISCOUNT_PROPERTY_OFFER_CHANCE_PER_MONTH,
  DISCOUNT_PROPERTY_PRICE_DISCOUNT_RATIO,
  DISCOUNT_PROPERTY_SIZE_SQM,
  SPECIAL_ASSESSMENT_CHANCE_PER_MONTH_PER_PROPERTY,
  SPECIAL_ASSESSMENT_COST_RANGE_HUF,
  TENANT_HARDSHIP_CHANCE_PER_MONTH_PER_RENTAL,
  TENANT_HARDSHIP_MONTHS,
  TENANT_HARDSHIP_RENT_DISCOUNT_RATIO,
} from '../../config/events'
import type { EventDefinition } from '../../engine/eventEngine'
import type { Property } from '../../engine/property'
import { rngPick, rngRange, type Rng } from '../../engine/rng'
import type { GameState } from '../../engine/state'
import { adjustCash, fmt, personalPropertyCount, personalRentalProperties } from './helpers'

let nextEventPropertyId = 1
export function resetEventPropertyIdCounterForTests(): void {
  nextEventPropertyId = 1
}

function pickRentalProperty(state: GameState, rng: Rng): Property {
  const rentals = personalRentalProperties(state)
  return rngPick(
    rng,
    rentals,
    rentals.map(() => 1),
  )
}

export const ingatlanEvents: EventDefinition[] = [
  {
    id: 'kozos_koltseg_felujitas',
    category: 'ingatlan',
    cooldownMonths: 6,
    condition: (state) => personalPropertyCount(state) > 0,
    monthlyChance: (state) => 1 - (1 - SPECIAL_ASSESSMENT_CHANCE_PER_MONTH_PER_PROPERTY) ** personalPropertyCount(state),
    text: () => 'A lakóközösség nagyszabású felújítást szavazott meg - jött a befizetési felszólítás.',
    choices: [
      {
        id: 'befizeted',
        label: 'Befizeted a rád eső részt',
        isDefault: true,
        apply: (state, rng) => {
          const costHuf = rngRange(rng, SPECIAL_ASSESSMENT_COST_RANGE_HUF[0], SPECIAL_ASSESSMENT_COST_RANGE_HUF[1])
          return { state: adjustCash(state, -costHuf), feedText: `Befizetted a közös költség terhére kivetett felújítási hozzájárulást (${fmt(costHuf)}).` }
        },
      },
    ],
  },
  {
    id: 'berlo_nehez_helyzetben',
    category: 'ingatlan',
    cooldownMonths: 6,
    condition: (state) => personalRentalProperties(state).length > 0,
    monthlyChance: (state) =>
      1 - (1 - TENANT_HARDSHIP_CHANCE_PER_MONTH_PER_RENTAL) ** personalRentalProperties(state).length,
    text: () => 'Az egyik bérlőd elvesztette az állását, és haladékot kér a bérleti díjból.',
    choices: [
      {
        id: 'adsz_haladekot',
        label: `Adsz haladékot (${TENANT_HARDSHIP_MONTHS} hónapra csökkentett bérleti díj)`,
        isDefault: true,
        apply: (state, rng) => {
          const property = pickRentalProperty(state, rng)
          const discountHuf = property.monthlyRentAskingHuf * TENANT_HARDSHIP_RENT_DISCOUNT_RATIO * TENANT_HARDSHIP_MONTHS
          return {
            state: adjustCash(state, -discountHuf),
            feedText: `Haladékot adtál a bérlődnek - összesen ${fmt(discountHuf)} bevételtől esel el, de a bérlő marad.`,
          }
        },
      },
      {
        id: 'nem_adsz_haladekot',
        label: 'Nem adsz haladékot, ragaszkodsz a szerződéshez',
        apply: (state, rng) => {
          const property = pickRentalProperty(state, rng)
          const properties = state.properties.map((p) =>
            p.id === property.id ? { ...p, isOccupied: false, vacantMonthsStreak: 0 } : p,
          )
          return { state: { ...state, properties }, feedText: 'Ragaszkodtál a szerződéshez - a bérlőd kiköltözött, a lakás üresen maradt.' }
        },
      },
    ],
  },
  {
    id: 'olcso_lakas_bennlakassal',
    category: 'ingatlan',
    cooldownMonths: 24,
    condition: (state) => state.finances.cash >= DISCOUNT_PROPERTY_MIN_CASH_HUF,
    monthlyChance: () => DISCOUNT_PROPERTY_OFFER_CHANCE_PER_MONTH,
    text: () =>
      `Egy lakás ${Math.round(DISCOUNT_PROPERTY_PRICE_DISCOUNT_RATIO * 100)}%-kal piaci ár alatt eladó - cserébe az eladó még ${DISCOUNT_PROPERTY_OCCUPIED_YEARS} évig ott lakhat, alacsony bérleti díjért.`,
    choices: [
      {
        id: 'megveszed',
        label: 'Megveszed',
        apply: (state, rng) => {
          const districtIds = Object.keys(state.realEstateMarket) as (keyof typeof state.realEstateMarket)[]
          const district = rngPick(
            rng,
            districtIds,
            districtIds.map(() => 1),
          )
          const market = state.realEstateMarket[district]
          const priceHuf = DISCOUNT_PROPERTY_SIZE_SQM * market.pricePerSqmHuf * (1 - DISCOUNT_PROPERTY_PRICE_DISCOUNT_RATIO)
          const discountedRentHuf = Math.round(DISCOUNT_PROPERTY_SIZE_SQM * market.rentPerSqmMonthlyHuf * 0.4)
          if (priceHuf > state.finances.cash) {
            return { state, feedText: 'Végül nem volt rá elég fedezeted, kihagytad a lehetőséget.' }
          }
          const property: Property = {
            id: `event-prop-${nextEventPropertyId++}`,
            district,
            sizeSqm: DISCOUNT_PROPERTY_SIZE_SQM,
            purchasePriceHuf: priceHuf,
            purchaseDate: state.date,
            isRental: true,
            ownerType: 'personal',
            monthlyRentAskingHuf: discountedRentHuf,
            isOccupied: true,
            vacantMonthsStreak: 0,
            conditionScore: 100,
          }
          return {
            state: { ...adjustCash(state, -priceHuf), properties: [...state.properties, property] },
            feedText: `Megvetted a kedvezményes lakást ${fmt(priceHuf)}-ért - az eladó egyelőre bérlőként ott marad, mérsékelt bérleti díjért.`,
          }
        },
      },
      {
        id: 'nem_veszed_meg',
        label: 'Nem vágsz bele, nem szeretnéd várni a felszabadulást',
        isDefault: true,
        apply: (state) => ({ state, feedText: 'Kihagytad a kedvezményes, de bennlakásos lakásvásárlási lehetőséget.' }),
      },
    ],
  },
]
