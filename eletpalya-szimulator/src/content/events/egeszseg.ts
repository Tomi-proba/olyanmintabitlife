import {
  BURNOUT_CHANCE_PER_MONTH,
  BURNOUT_IGNORE_ENERGY_LOSS,
  BURNOUT_IGNORE_RELATIONSHIP_LOSS,
  BURNOUT_REST_ENERGY_GAIN,
  BURNOUT_REST_INCOME_LOSS_RATIO,
  BURNOUT_THRESHOLD_ENERGY,
  EPIDEMIC_CHANCE_PER_MONTH,
  EPIDEMIC_FULL_STOP_ENERGY_LOSS,
  EPIDEMIC_FULL_STOP_INCOME_LOSS_RATIO,
  EPIDEMIC_HOME_OFFICE_INCOME_LOSS_RATIO,
  ILLNESS_AGE_SCALING_MAX_MULTIPLIER,
  ILLNESS_AGE_SCALING_START_AGE,
  ILLNESS_BASE_CHANCE_PER_MONTH,
  ILLNESS_INCOME_LOSS_RATIO,
  ILLNESS_LOW_ENERGY_MULTIPLIER,
  ILLNESS_PUSH_THROUGH_ENERGY_LOSS,
  ILLNESS_PUSH_THROUGH_INCOME_LOSS_RATIO,
  ILLNESS_REST_ENERGY_GAIN,
  SCREENING_CHANCE_PER_MONTH,
  SCREENING_COST_HUF,
  SCREENING_MIN_AGE,
} from '../../config/events'
import { FITNESS_ILLNESS_CHANCE_REDUCTION_PER_POINT, FITNESS_INITIAL } from '../../config/health'
import { ENERGY_LOW_THRESHOLD } from '../../config/wellbeing'
import { setEventFlag, type EventDefinition } from '../../engine/eventEngine'
import { adjustCash, adjustEnergy, adjustRelationship, currentActiveIncomeHuf, fmt } from './helpers'

// A fittségi szint (lásd engine/actions.ts exerciseAction/doctorCheckupAction
// és a config/health.ts GYM_MONTHLY_FITNESS_GAIN) az 50-es alapszinthez
// képesti eltérésével arányosan csökkenti/növeli a betegség- és
// kiégés-esélyt - 0,3x..1,7x közé szorítva, hogy sosem tűnjön el teljesen.
function fitnessFactor(state: { health: { fitnessLevel: number } }): number {
  const delta = state.health.fitnessLevel - FITNESS_INITIAL
  return Math.max(0.3, Math.min(1.7, 1 - delta * FITNESS_ILLNESS_CHANCE_REDUCTION_PER_POINT))
}

function illnessChance(state: { age: number; player: { energy: number }; health: { fitnessLevel: number } }): number {
  const ageFactor =
    1 +
    (Math.max(0, state.age - ILLNESS_AGE_SCALING_START_AGE) / (80 - ILLNESS_AGE_SCALING_START_AGE)) *
      (ILLNESS_AGE_SCALING_MAX_MULTIPLIER - 1)
  const lowEnergyFactor = state.player.energy < ENERGY_LOW_THRESHOLD ? ILLNESS_LOW_ENERGY_MULTIPLIER : 1
  return ILLNESS_BASE_CHANCE_PER_MONTH * ageFactor * lowEnergyFactor * fitnessFactor(state)
}

export const egeszsegEvents: EventDefinition[] = [
  {
    id: 'betegseg_serules',
    category: 'egeszseg',
    cooldownMonths: 3,
    condition: () => true,
    monthlyChance: illnessChance,
    text: () => 'Megbetegedtél, vagy megsérültél valamiben. Egy darabig nem tudsz teljes gőzzel dolgozni.',
    choices: [
      {
        id: 'pihensz',
        label: 'Kiveszed a pihenőt, és rendesen felépülsz',
        isDefault: true,
        apply: (state) => {
          const lossHuf = currentActiveIncomeHuf(state) * ILLNESS_INCOME_LOSS_RATIO
          const next = adjustEnergy(adjustCash(state, -lossHuf), ILLNESS_REST_ENERGY_GAIN)
          return { state: next, feedText: `Pihentél, amíg felépültél - ${fmt(lossHuf)} kiesett bevétel, de sokkal jobban vagy.` }
        },
      },
      {
        id: 'tovabb_dolgozol',
        label: 'Fogaidat összeszorítva tovább dolgozol',
        apply: (state) => {
          const lossHuf = currentActiveIncomeHuf(state) * ILLNESS_PUSH_THROUGH_INCOME_LOSS_RATIO
          const next = adjustEnergy(adjustCash(state, -lossHuf), -ILLNESS_PUSH_THROUGH_ENERGY_LOSS)
          return {
            state: next,
            feedText: `Betegen is dolgoztál tovább - kevesebbet vesztettél (${fmt(lossHuf)}), de az energiád megsínylette.`,
          }
        },
      },
    ],
  },
  {
    id: 'jarvany',
    category: 'egeszseg',
    cooldownMonths: 24,
    condition: () => true,
    monthlyChance: () => EPIDEMIC_CHANCE_PER_MONTH,
    text: () => 'Egy új járvány söpör végig az országon. A hatóságok korlátozásokat vezetnek be.',
    choices: [
      {
        id: 'otthoni_munka',
        label: 'Átállsz otthoni munkára, ahol csak lehet',
        isDefault: true,
        apply: (state) => {
          const lossHuf = currentActiveIncomeHuf(state) * EPIDEMIC_HOME_OFFICE_INCOME_LOSS_RATIO
          return {
            state: adjustCash(state, -lossHuf),
            feedText: `A járvány alatt otthonról dolgoztál - ${fmt(lossHuf)} bevételkiesés, de megúsztad a nagyját.`,
          }
        },
      },
      {
        id: 'teljes_leallas',
        label: 'Nálad nincs otthoni munka lehetőség, leáll minden',
        apply: (state) => {
          const lossHuf = currentActiveIncomeHuf(state) * EPIDEMIC_FULL_STOP_INCOME_LOSS_RATIO
          const next = adjustEnergy(adjustCash(state, -lossHuf), -EPIDEMIC_FULL_STOP_ENERGY_LOSS)
          return {
            state: next,
            feedText: `A járvány alatt gyakorlatilag leállt a kereseted (${fmt(lossHuf)} kiesés), és ez megviselt.`,
          }
        },
      },
    ],
  },
  {
    id: 'szures',
    category: 'egeszseg',
    cooldownMonths: 18,
    condition: (state) => state.age >= SCREENING_MIN_AGE,
    monthlyChance: () => SCREENING_CHANCE_PER_MONTH,
    text: () => 'A háziorvosod felhív, hogy ideje lenne egy általános szűrővizsgálaton átesni.',
    choices: [
      {
        id: 'elmegy',
        label: `Elmész a szűrésre (${fmt(SCREENING_COST_HUF)})`,
        isDefault: true,
        apply: (state) => {
          const next = setEventFlag(adjustCash(state, -SCREENING_COST_HUF), 'atesett_szuresen')
          return { state: next, feedText: 'Elmentél a szűrésre - minden rendben van, legalább most már biztos vagy benne.' }
        },
      },
      {
        id: 'elhalasztja',
        label: 'Most nincs rá időd, elhalasztod',
        apply: (state) => ({ state, feedText: 'Elhalasztottad a szűrővizsgálatot - talán majd legközelebb.' }),
      },
    ],
  },
  {
    id: 'kiegas',
    category: 'egeszseg',
    cooldownMonths: 6,
    condition: (state) => state.player.energy < BURNOUT_THRESHOLD_ENERGY,
    monthlyChance: (state) => BURNOUT_CHANCE_PER_MONTH * fitnessFactor(state),
    text: () => 'Napok óta alig bírsz kikelni az ágyból - a kiégés tünetei egyre erősebbek.',
    choices: [
      {
        id: 'pihenot_veszel_ki',
        label: 'Kiveszel egy komolyabb pihenőt',
        isDefault: true,
        apply: (state) => {
          const lossHuf = currentActiveIncomeHuf(state) * BURNOUT_REST_INCOME_LOSS_RATIO
          const next = adjustEnergy(adjustCash(state, -lossHuf), BURNOUT_REST_ENERGY_GAIN)
          return { state: next, feedText: `Kivettél egy pihenőt a kiégés ellen - ${fmt(lossHuf)}-ba került, de újra bírod.` }
        },
      },
      {
        id: 'figyelmen_kivul_hagyod',
        label: 'Nincs időd rá, továbbra is hajtasz',
        apply: (state) => {
          const next = adjustRelationship(
            adjustEnergy(state, -BURNOUT_IGNORE_ENERGY_LOSS),
            -BURNOUT_IGNORE_RELATIONSHIP_LOSS,
          )
          return { state: next, feedText: 'Figyelmen kívül hagytad a kiégés jeleit - ez meglátszott rajtad, és a környezeteden is.' }
        },
      },
    ],
  },
]
