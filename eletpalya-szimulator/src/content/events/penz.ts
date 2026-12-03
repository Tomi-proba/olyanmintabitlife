import {
  FRIEND_LOAN_DEFAULT_CHANCE,
  FRIEND_LOAN_DEFAULT_RELATIONSHIP_LOSS,
  FRIEND_LOAN_REFUSE_RELATIONSHIP_LOSS,
  FRIEND_LOAN_REPAID_RELATIONSHIP_GAIN,
  FRIEND_LOAN_REQUEST_CHANCE_PER_MONTH,
  FRIEND_LOAN_REQUEST_RANGE_HUF,
  SCAM_ATTEMPT_CHANCE_PER_MONTH,
  SCAM_LOSS_RANGE_HUF,
  SCAM_SUSPICION_SUCCESS_CHANCE,
  SPECULATIVE_INVESTMENT_AMOUNT_RANGE_HUF,
  SPECULATIVE_INVESTMENT_OFFER_CHANCE_PER_MONTH,
  SPECULATIVE_INVESTMENT_WIN_CHANCE,
  SPECULATIVE_INVESTMENT_WIN_MULTIPLIER,
  WINDFALL_AMOUNT_RANGE_HUF,
  WINDFALL_CHANCE_PER_MONTH,
} from '../../config/events'
import type { EventDefinition } from '../../engine/eventEngine'
import { rngChance, rngRange } from '../../engine/rng'
import { adjustCash, adjustRelationship, fmt } from './helpers'

export const penzEvents: EventDefinition[] = [
  {
    id: 'haver_kolcsont_ker',
    category: 'penz',
    cooldownMonths: 6,
    condition: (state) => state.finances.cash > FRIEND_LOAN_REQUEST_RANGE_HUF[1],
    monthlyChance: () => FRIEND_LOAN_REQUEST_CHANCE_PER_MONTH,
    text: () => 'Egy haverod kölcsönt kér, mert átmenetileg szorul anyagilag.',
    choices: [
      {
        id: 'adsz_kolcsont',
        label: 'Adsz neki kölcsönt',
        isDefault: true,
        apply: (state, rng) => {
          const amountHuf = rngRange(rng, FRIEND_LOAN_REQUEST_RANGE_HUF[0], FRIEND_LOAN_REQUEST_RANGE_HUF[1])
          const afterLoan = adjustCash(state, -amountHuf)
          if (rngChance(rng, FRIEND_LOAN_DEFAULT_CHANCE)) {
            return {
              state: adjustRelationship(afterLoan, -FRIEND_LOAN_DEFAULT_RELATIONSHIP_LOSS),
              feedText: `Kölcsönadtál ${fmt(amountHuf)}-ot a haverodnak, de sosem fizette vissza - ez megviselte a barátságotokat.`,
            }
          }
          return {
            state: adjustCash(adjustRelationship(afterLoan, FRIEND_LOAN_REPAID_RELATIONSHIP_GAIN), amountHuf),
            feedText: `Kölcsönadtál ${fmt(amountHuf)}-ot a haverodnak, és időben vissza is fizette - ez megerősítette a barátságotokat.`,
          }
        },
      },
      {
        id: 'nem_adsz_kolcsont',
        label: 'Nem adsz kölcsönt',
        apply: (state) => ({
          state: adjustRelationship(state, -FRIEND_LOAN_REFUSE_RELATIONSHIP_LOSS),
          feedText: 'Visszautasítottad a kölcsönkérést - a haverod megsértődött.',
        }),
      },
    ],
  },
  {
    id: 'spekulativ_befektetes_ajanlat',
    category: 'penz',
    cooldownMonths: 6,
    condition: (state) => state.finances.cash > SPECULATIVE_INVESTMENT_AMOUNT_RANGE_HUF[1],
    monthlyChance: () => SPECULATIVE_INVESTMENT_OFFER_CHANCE_PER_MONTH,
    text: () => 'Egy ismerősöd egy "garantáltan nyerő" kriptó/egyedi részvény tippet ajánl.',
    choices: [
      {
        id: 'befektetsz',
        label: 'Belevágsz egy nagyobb tétellel',
        apply: (state, rng) => {
          const amountHuf = rngRange(
            rng,
            SPECULATIVE_INVESTMENT_AMOUNT_RANGE_HUF[0],
            SPECULATIVE_INVESTMENT_AMOUNT_RANGE_HUF[1],
          )
          if (rngChance(rng, SPECULATIVE_INVESTMENT_WIN_CHANCE)) {
            const gainHuf = amountHuf * (SPECULATIVE_INVESTMENT_WIN_MULTIPLIER - 1)
            return { state: adjustCash(state, gainHuf), feedText: `Bejött a spekulatív tipped - ${fmt(amountHuf)} tétből ${fmt(amountHuf + gainHuf)} lett.` }
          }
          return { state: adjustCash(state, -amountHuf), feedText: `Nem jött be a spekulatív tipped - elbukott a teljes ${fmt(amountHuf)} tét.` }
        },
      },
      {
        id: 'kihagyod',
        label: 'Kihagyod, túl kockázatosnak tartod',
        isDefault: true,
        apply: (state) => ({ state, feedText: 'Kihagytad a spekulatív befektetési tippet.' }),
      },
    ],
  },
  {
    id: 'csalo_atveres_kiserlet',
    category: 'penz',
    cooldownMonths: 12,
    condition: () => true,
    monthlyChance: () => SCAM_ATTEMPT_CHANCE_PER_MONTH,
    text: () => 'Valaki azt állítja telefonon, hogy a bankodtól hív, és sürgősen pénzt kér egy "biztonsági" átutalásra.',
    choices: [
      {
        id: 'gyanakszol',
        label: 'Gyanakszol, és nem adsz pénzt',
        isDefault: true,
        apply: (state, rng) => {
          if (rngChance(rng, SCAM_SUSPICION_SUCCESS_CHANCE)) {
            return { state, feedText: 'Gyanakodtál, és letetted a telefont - csaló volt.' }
          }
          const lossHuf = rngRange(rng, SCAM_LOSS_RANGE_HUF[0], SCAM_LOSS_RANGE_HUF[1]) * 0.3
          return { state: adjustCash(state, -lossHuf), feedText: `Gyanakodtál, de így is sikerült egy kis összeget (${fmt(lossHuf)}) kicsalnia tőled.` }
        },
      },
      {
        id: 'bedolsz',
        label: 'Bedőlsz, és elküldöd a pénzt',
        apply: (state, rng) => {
          const lossHuf = rngRange(rng, SCAM_LOSS_RANGE_HUF[0], SCAM_LOSS_RANGE_HUF[1])
          return { state: adjustCash(state, -lossHuf), feedText: `Bedőltél a csalásnak - elloptak tőled ${fmt(lossHuf)}-ot.` }
        },
      },
    ],
  },
  {
    id: 'varatlan_windfall',
    category: 'penz',
    cooldownMonths: 12,
    condition: () => true,
    monthlyChance: () => WINDFALL_CHANCE_PER_MONTH,
    text: () => 'Váratlan adó-visszatérítés vagy nyeremény érkezett a számládra.',
    choices: [
      {
        id: 'elfogadod',
        label: 'Örömmel elfogadod',
        isDefault: true,
        apply: (state, rng) => {
          const amountHuf = rngRange(rng, WINDFALL_AMOUNT_RANGE_HUF[0], WINDFALL_AMOUNT_RANGE_HUF[1])
          return { state: adjustCash(state, amountHuf), feedText: `Váratlan bevétel érkezett: ${fmt(amountHuf)}.` }
        },
      },
    ],
  },
]
