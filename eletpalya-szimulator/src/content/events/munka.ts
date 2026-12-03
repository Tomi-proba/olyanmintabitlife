import {
  JOB_INTERVIEW_NEGOTIATION_FAIL_PENALTY_RATIO,
  JOB_INTERVIEW_NEGOTIATION_SUCCESS_CHANCE,
  JOB_INTERVIEW_RAISE_RANGE,
  RELOCATION_MOVING_COST_HUF,
  RELOCATION_OFFER_CHANCE_PER_MONTH,
  RELOCATION_RAISE_RATIO,
  RELOCATION_RELATIONSHIP_LOSS,
} from '../../config/events'
import { careerStateToCareerLike } from '../../engine/career'
import type { EventDefinition } from '../../engine/eventEngine'
import { rngChance, rngRange } from '../../engine/rng'
import { adjustEnergy, adjustRelationship, fmt } from './helpers'

function hasActiveCorporateCareer(state: { corporateCareer?: { isUnemployed: boolean } }): boolean {
  return !!state.corporateCareer && !state.corporateCareer.isUnemployed
}

export const munkaEvents: EventDefinition[] = [
  {
    id: 'allasinterju_headhunter',
    category: 'munka',
    cooldownMonths: 12,
    condition: hasActiveCorporateCareer,
    monthlyChance: () => 0.012,
    text: () => 'Egy fejvadász cég keresett meg: lenne egy állás egy másik vállalatnál, béremeléssel.',
    choices: [
      {
        id: 'elfogadod',
        label: 'Elfogadod az ajánlott emelést, nem alkudozol',
        isDefault: true,
        apply: (state, rng) => {
          const career = state.corporateCareer!
          const raiseFactor = 1 + rngRange(rng, JOB_INTERVIEW_RAISE_RANGE[0], JOB_INTERVIEW_RAISE_RANGE[1])
          const grossWageHuf = Math.round(career.grossWageHuf * raiseFactor)
          const next = { ...career, grossWageHuf }
          return {
            state: { ...state, corporateCareer: next, career: careerStateToCareerLike(next, state.age) },
            feedText: `Elfogadtad az új állást - ${fmt(grossWageHuf)} bruttóra emelkedett a fizetésed.`,
          }
        },
      },
      {
        id: 'alkudozol',
        label: 'Megpróbálsz még többet kialkudni',
        apply: (state, rng) => {
          const career = state.corporateCareer!
          const baseRaiseFactor = 1 + rngRange(rng, JOB_INTERVIEW_RAISE_RANGE[0], JOB_INTERVIEW_RAISE_RANGE[1])
          const success = rngChance(rng, JOB_INTERVIEW_NEGOTIATION_SUCCESS_CHANCE)
          const raiseFactor = success
            ? baseRaiseFactor + 0.05
            : baseRaiseFactor * (1 - JOB_INTERVIEW_NEGOTIATION_FAIL_PENALTY_RATIO)
          const grossWageHuf = Math.round(career.grossWageHuf * raiseFactor)
          const next = { ...career, grossWageHuf }
          return {
            state: { ...state, corporateCareer: next, career: careerStateToCareerLike(next, state.age) },
            feedText: success
              ? `Sikeresen alkudtál - ${fmt(grossWageHuf)} bruttóra emelkedett a fizetésed.`
              : `Az alkudozás visszafelé sült el, de azért kaptál emelést: ${fmt(grossWageHuf)} bruttó.`,
          }
        },
      },
    ],
  },
  {
    id: 'elolceptetes_koltozessel',
    category: 'munka',
    cooldownMonths: 24,
    condition: hasActiveCorporateCareer,
    monthlyChance: () => RELOCATION_OFFER_CHANCE_PER_MONTH,
    text: () => 'Előléptetést ajánlanak, komoly fizetésemeléssel - de egy másik városba kéne költöznöd.',
    choices: [
      {
        id: 'elfogadod',
        label: 'Elfogadod, és elköltözöl',
        apply: (state) => {
          const career = state.corporateCareer!
          const grossWageHuf = Math.round(career.grossWageHuf * (1 + RELOCATION_RAISE_RATIO))
          const next = { ...career, grossWageHuf }
          const relocated = adjustRelationship(
            { ...state, corporateCareer: next, career: careerStateToCareerLike(next, state.age) },
            -RELOCATION_RELATIONSHIP_LOSS,
          )
          return {
            state: { ...relocated, finances: { ...relocated.finances, cash: relocated.finances.cash - RELOCATION_MOVING_COST_HUF } },
            feedText: `Elköltöztél az előléptetésért - ${fmt(grossWageHuf)} bruttó az új fizetésed, de a költözés (${fmt(RELOCATION_MOVING_COST_HUF)}) és a távolság megviselte a kapcsolataidat.`,
          }
        },
      },
      {
        id: 'visszautasitod',
        label: 'Visszautasítod, maradsz ahol vagy',
        isDefault: true,
        apply: (state) => ({ state, feedText: 'Visszautasítottad a költözéssel járó előléptetést - maradtál a megszokott életedben.' }),
      },
    ],
  },
  {
    id: 'fonok_tulorat_ker',
    category: 'munka',
    cooldownMonths: 4,
    condition: hasActiveCorporateCareer,
    monthlyChance: () => 0.025,
    text: () => 'A főnököd megkér, hogy ezen a hétvégén is dolgozz, mert sürgős a projekt.',
    choices: [
      {
        id: 'vallalod',
        label: 'Vállalod a túlórát',
        apply: (state) => {
          const bonusHuf = 80_000
          return {
            state: adjustEnergy({ ...state, finances: { ...state.finances, cash: state.finances.cash + bonusHuf } }, -8),
            feedText: `Bevállaltad a hétvégi túlórát - cserébe ${fmt(bonusHuf)} bónuszt kaptál, de fáradtabb vagy.`,
          }
        },
      },
      {
        id: 'visszautasitod',
        label: 'Visszautasítod, a hétvégéd a tiéd marad',
        isDefault: true,
        apply: (state) => ({ state, feedText: 'Visszautasítottad a túlórát - a hétvégéd megmaradt magadnak.' }),
      },
    ],
  },
  {
    id: 'kollega_segitseg',
    category: 'munka',
    cooldownMonths: 6,
    condition: hasActiveCorporateCareer,
    monthlyChance: () => 0.02,
    text: () => 'Egy kollégád elakadt egy határidős feladattal, és segítséget kér.',
    choices: [
      {
        id: 'segitesz',
        label: 'Besegítesz neki, túlórázva',
        apply: (state) => ({
          state: adjustEnergy(adjustRelationship(state, 6), -6),
          feedText: 'Besegítettél a kollégádnak - hálás volt érte, bár te is kifáradtál tőle.',
        }),
      },
      {
        id: 'nem_avatkozol',
        label: 'Nem avatkozol bele, ez nem a te dolgod',
        isDefault: true,
        apply: (state) => ({ state, feedText: 'Úgy döntöttél, nem avatkozol bele a kollégád gondjába.' }),
      },
    ],
  },
]
