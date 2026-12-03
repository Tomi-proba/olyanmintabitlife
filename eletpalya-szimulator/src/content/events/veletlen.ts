import {
  FREE_EXPERIENCE_CHANCE_PER_MONTH,
  FREE_EXPERIENCE_ENERGY_GAIN,
  FREE_EXPERIENCE_RELATIONSHIP_GAIN,
  SMALL_LUCK_AMOUNT_RANGE_HUF,
  SMALL_LUCK_CHANCE_PER_MONTH,
  SMALL_MISFORTUNE_AMOUNT_RANGE_HUF,
  SMALL_MISFORTUNE_CHANCE_PER_MONTH,
  WEATHER_EXTREME_CHANCE_PER_MONTH,
  WEATHER_EXTREME_COST_HUF,
} from '../../config/events'
import type { EventDefinition } from '../../engine/eventEngine'
import { rngRange } from '../../engine/rng'
import { adjustCash, adjustEnergy, adjustRelationship, fmt } from './helpers'

export const veletlenEvents: EventDefinition[] = [
  {
    id: 'apro_szerencse',
    category: 'veletlen',
    cooldownMonths: 4,
    condition: () => true,
    monthlyChance: () => SMALL_LUCK_CHANCE_PER_MONTH,
    text: () => 'Találtál egy elfeledett bankjegyet a kabátzsebedben, és egy kedvezménykupont is kaptál a boltban.',
    choices: [
      {
        id: 'rendben',
        label: 'Rendben',
        isDefault: true,
        apply: (state, rng) => {
          const amountHuf = rngRange(rng, SMALL_LUCK_AMOUNT_RANGE_HUF[0], SMALL_LUCK_AMOUNT_RANGE_HUF[1])
          return { state: adjustCash(state, amountHuf), feedText: `Apró szerencse ért - ${fmt(amountHuf)}-tal lettél gazdagabb.` }
        },
      },
    ],
  },
  {
    id: 'apro_balszerencse',
    category: 'veletlen',
    cooldownMonths: 4,
    condition: () => true,
    monthlyChance: () => SMALL_MISFORTUNE_CHANCE_PER_MONTH,
    text: () => 'Defektet kaptál, és menet közben elhagytad a telefonod tokját is - egy kellemetlen nap volt.',
    choices: [
      {
        id: 'rendben',
        label: 'Rendben',
        isDefault: true,
        apply: (state, rng) => {
          const amountHuf = rngRange(rng, SMALL_MISFORTUNE_AMOUNT_RANGE_HUF[0], SMALL_MISFORTUNE_AMOUNT_RANGE_HUF[1])
          return { state: adjustCash(state, -amountHuf), feedText: `Apró balszerencse ért - ${fmt(amountHuf)}-ba került helyrehozni.` }
        },
      },
    ],
  },
  {
    id: 'ingyen_elmeny',
    category: 'veletlen',
    cooldownMonths: 6,
    condition: () => true,
    monthlyChance: () => FREE_EXPERIENCE_CHANCE_PER_MONTH,
    text: () => 'Egy ismerősöd ingyen koncert-/fesztiváljegyet ajánlott fel, amit nem akart felhasználni.',
    choices: [
      {
        id: 'elmesz',
        label: 'Elmész, jól kikapcsolódsz',
        isDefault: true,
        apply: (state) => {
          const next = adjustRelationship(adjustEnergy(state, FREE_EXPERIENCE_ENERGY_GAIN), FREE_EXPERIENCE_RELATIONSHIP_GAIN)
          return { state: next, feedText: 'Elmentél az ingyen élményre - remekül kikapcsolódtál.' }
        },
      },
      {
        id: 'nem_mesz',
        label: 'Nincs kedved hozzá, kihagyod',
        apply: (state) => ({ state, feedText: 'Kihagytad az ingyen élményt - inkább otthon maradtál.' }),
      },
    ],
  },
  {
    id: 'idojaras_szelsoseges',
    category: 'veletlen',
    cooldownMonths: 6,
    condition: () => true,
    monthlyChance: () => WEATHER_EXTREME_CHANCE_PER_MONTH,
    text: () => 'Szokatlanul szélsőséges idő van - extra fűtés- vagy hűtésszámla várható.',
    choices: [
      {
        id: 'rendben',
        label: 'Rendben',
        isDefault: true,
        apply: (state) => ({ state: adjustCash(state, -WEATHER_EXTREME_COST_HUF), feedText: `A szélsőséges időjárás miatt ${fmt(WEATHER_EXTREME_COST_HUF)}-tal nőtt a rezsiszámlád.` }),
      },
    ],
  },
]
