import {
  CHARITY_DONATE_RELATIONSHIP_GAIN,
  CHARITY_DONATION_HUF,
  CHARITY_REQUEST_CHANCE_PER_MONTH,
  FAMILY_HELP_GIVE_RELATIONSHIP_GAIN,
  FAMILY_HELP_REFUSE_RELATIONSHIP_LOSS,
  FAMILY_HELP_REQUEST_AMOUNT_RANGE_HUF,
  FAMILY_HELP_REQUEST_CHANCE_PER_MONTH,
  FRIEND_BIRTHDAY_ATTEND_RELATIONSHIP_GAIN,
  FRIEND_BIRTHDAY_CHANCE_PER_MONTH,
  FRIEND_BIRTHDAY_GIFT_COST_HUF,
  FRIEND_BIRTHDAY_SKIP_RELATIONSHIP_LOSS,
  FRIENDSHIP_APOLOGY_RELATIONSHIP_RECOVERY,
  FRIENDSHIP_ARGUMENT_CHANCE_PER_MONTH,
  FRIENDSHIP_ARGUMENT_RELATIONSHIP_LOSS,
  OLD_FRIEND_RESURFACES_CHANCE_PER_MONTH,
  OLD_FRIEND_RESURFACES_RELATIONSHIP_GAIN,
} from '../../config/events'
import type { EventDefinition } from '../../engine/eventEngine'
import { rngRange } from '../../engine/rng'
import { adjustCash, adjustRelationship, fmt } from './helpers'

export const kapcsolatokEvents: EventDefinition[] = [
  {
    id: 'legjobb_barat_szuletesnapja',
    category: 'kapcsolatok',
    cooldownMonths: 10,
    condition: () => true,
    monthlyChance: () => FRIEND_BIRTHDAY_CHANCE_PER_MONTH,
    text: () => 'A legjobb barátod szombaton tartja a szülinapi bulit, és számít rád.',
    choices: [
      {
        id: 'elmesz',
        label: `Elmész, ajándékkal (${fmt(FRIEND_BIRTHDAY_GIFT_COST_HUF)})`,
        isDefault: true,
        apply: (state) => {
          const next = adjustRelationship(adjustCash(state, -FRIEND_BIRTHDAY_GIFT_COST_HUF), FRIEND_BIRTHDAY_ATTEND_RELATIONSHIP_GAIN)
          return { state: next, feedText: 'Elmentél a szülinapi buliba ajándékkal - remek este volt.' }
        },
      },
      {
        id: 'kimented_magad',
        label: 'Kimented magad, most nem alkalmas',
        apply: (state) => ({
          state: adjustRelationship(state, -FRIEND_BIRTHDAY_SKIP_RELATIONSHIP_LOSS),
          feedText: 'Kimentetted magad a szülinapi buliból - a barátod csalódott volt.',
        }),
      },
    ],
  },
  {
    id: 'csalad_segitseget_ker',
    category: 'kapcsolatok',
    cooldownMonths: 12,
    condition: (state) => state.finances.cash > FAMILY_HELP_REQUEST_AMOUNT_RANGE_HUF[1],
    monthlyChance: () => FAMILY_HELP_REQUEST_CHANCE_PER_MONTH,
    text: () => 'A szüleid anyagi segítséget kérnek, mert váratlan kiadásuk akadt.',
    choices: [
      {
        id: 'segitesz',
        label: 'Segítesz nekik',
        isDefault: true,
        apply: (state, rng) => {
          const amountHuf = rngRange(rng, FAMILY_HELP_REQUEST_AMOUNT_RANGE_HUF[0], FAMILY_HELP_REQUEST_AMOUNT_RANGE_HUF[1])
          const next = adjustRelationship(adjustCash(state, -amountHuf), FAMILY_HELP_GIVE_RELATIONSHIP_GAIN)
          return { state: next, feedText: `Segítettél a szüleidnek ${fmt(amountHuf)}-tal - hálásak voltak érte.` }
        },
      },
      {
        id: 'nem_tudsz_segiteni',
        label: 'Nem tudsz most segíteni',
        apply: (state) => ({
          state: adjustRelationship(state, -FAMILY_HELP_REFUSE_RELATIONSHIP_LOSS),
          feedText: 'Nem tudtál segíteni a szüleidnek - ez elszomorította őket.',
        }),
      },
    ],
  },
  {
    id: 'veszekedes_baratsaggal',
    category: 'kapcsolatok',
    cooldownMonths: 8,
    condition: (state) => state.player.relationship < 70,
    monthlyChance: () => FRIENDSHIP_ARGUMENT_CHANCE_PER_MONTH,
    text: () => 'Egy félreértés miatt komoly veszekedésbe keveredtél az egyik barátoddal.',
    choices: [
      {
        id: 'bocsanatot_kersz',
        label: 'Felhívod, és bocsánatot kérsz',
        isDefault: true,
        apply: (state) => {
          const next = adjustRelationship(state, FRIENDSHIP_APOLOGY_RELATIONSHIP_RECOVERY - FRIENDSHIP_ARGUMENT_RELATIONSHIP_LOSS)
          return { state: next, feedText: 'Bocsánatot kértél a veszekedés után - a dolgok nagy része rendeződött.' }
        },
      },
      {
        id: 'nem_foglalkozol_vele',
        label: 'Nem foglalkozol vele, majd elmúlik magától',
        apply: (state) => {
          const next = adjustRelationship(state, -FRIENDSHIP_ARGUMENT_RELATIONSHIP_LOSS)
          return { state: next, feedText: 'Nem rendezted a veszekedést - a kapcsolatotok megsínylette.' }
        },
      },
    ],
  },
  {
    id: 'regi_barat_ujra',
    category: 'kapcsolatok',
    cooldownMonths: 24,
    condition: () => true,
    monthlyChance: () => OLD_FRIEND_RESURFACES_CHANCE_PER_MONTH,
    text: () => 'Egy régi, elveszett barátod jelentkezett be véletlenül egy közösségi oldalon.',
    choices: [
      {
        id: 'felveszed_a_kapcsolatot',
        label: 'Örömmel felveszed vele újra a kapcsolatot',
        isDefault: true,
        apply: (state) => ({
          state: adjustRelationship(state, OLD_FRIEND_RESURFACES_RELATIONSHIP_GAIN),
          feedText: 'Újra felvetted a kapcsolatot egy régi baráttal - jó érzés volt.',
        }),
      },
      {
        id: 'hagyod_annyiban',
        label: 'Hagyod annyiban, a múlt maradjon a múltban',
        apply: (state) => ({ state, feedText: 'Hagytad annyiban - a régi barátság a múltban maradt.' }),
      },
    ],
  },
  {
    id: 'jotekonysagi_felkeres',
    category: 'kapcsolatok',
    cooldownMonths: 8,
    condition: (state) => state.finances.cash > CHARITY_DONATION_HUF * 3,
    monthlyChance: () => CHARITY_REQUEST_CHANCE_PER_MONTH,
    text: () => 'Egy jótékonysági szervezet adományt kér egy rászoruló család megsegítésére.',
    choices: [
      {
        id: 'adakozol',
        label: `Adakozol (${fmt(CHARITY_DONATION_HUF)})`,
        apply: (state) => ({
          state: adjustRelationship(adjustCash(state, -CHARITY_DONATION_HUF), CHARITY_DONATE_RELATIONSHIP_GAIN),
          feedText: `Adakoztál ${fmt(CHARITY_DONATION_HUF)}-ot - jó érzéssel töltött el.`,
        }),
      },
      {
        id: 'nem_adakozol',
        label: 'Most nem adakozol',
        isDefault: true,
        apply: (state) => ({ state, feedText: 'Úgy döntöttél, most nem adakozol.' }),
      },
    ],
  },
]
