import {
  BIG_ORDER_BONUS_RANGE_HUF,
  BIG_ORDER_CHANCE_PER_MONTH,
  BIG_ORDER_EXTRA_HOURS_ENERGY_LOSS,
  BIG_ORDER_REPUTATION_THRESHOLD,
  CASH_JOB_CAUGHT_CHANCE,
  CASH_JOB_EXTRA_RATIO,
  CASH_JOB_FINE_RANGE_HUF,
  CASH_JOB_OFFER_CHANCE_PER_MONTH,
  COMPETITOR_BUYOUT_CHANCE_PER_MONTH,
  COMPETITOR_BUYOUT_COST_HUF,
  COMPETITOR_BUYOUT_REPUTATION_BONUS,
  EMPLOYEE_QUIT_IF_REFUSED_CHANCE,
  EMPLOYEE_RAISE_REQUEST_CHANCE_PER_MONTH,
  EMPLOYEE_RAISE_REQUEST_RATIO,
  FRIEND_BUSINESS_OFFER_CAPITAL_HUF,
  FRIEND_BUSINESS_OFFER_CHANCE_PER_MONTH,
  FRIEND_BUSINESS_OFFER_OWNERSHIP_SHARE,
  NAV_AUDIT_CHANCE_PER_MONTH_SELF_EMPLOYED,
  NAV_AUDIT_FINE_CHANCE_GIVEN_AUDIT,
  NAV_AUDIT_FINE_RANGE_HUF,
  NAV_AUDIT_HIDE_CAUGHT_CHANCE,
  NAV_AUDIT_HIDE_CAUGHT_FINE_MULTIPLIER,
  NAV_AUDIT_HIDE_SAVINGS_RATIO,
  UNPAID_INVOICE_CHANCE_PER_MONTH,
  UNPAID_INVOICE_LEGAL_COST_HUF,
  UNPAID_INVOICE_LEGAL_RECOVERY_CHANCE,
  UNPAID_INVOICE_LOSS_RATIO_RANGE,
} from '../../config/events'
import { foundCompany } from '../../engine/company'
import type { EventDefinition } from '../../engine/eventEngine'
import { rngChance, rngRange } from '../../engine/rng'
import {
  adjustCash,
  adjustEnergy,
  anyDepartmentWithEmployees,
  currentActiveIncomeHuf,
  fmt,
  hasCompanyEmployees,
  isSoleTrader,
  soleTraderReputationScore,
} from './helpers'

export const vallalkozasEvents: EventDefinition[] = [
  {
    id: 'nav_ellenorzes',
    category: 'vallalkozas',
    cooldownMonths: 12,
    condition: isSoleTrader,
    monthlyChance: () => NAV_AUDIT_CHANCE_PER_MONTH_SELF_EMPLOYED,
    text: () => 'Értesítést kaptál: a NAV ellenőrzést indít a vállalkozásodnál.',
    choices: [
      {
        id: 'egyuttmukodsz',
        label: 'Rendesen együttműködsz, mindent bemutatsz',
        isDefault: true,
        apply: (state, rng) => {
          if (rngChance(rng, NAV_AUDIT_FINE_CHANCE_GIVEN_AUDIT)) {
            const fineHuf = rngRange(rng, NAV_AUDIT_FINE_RANGE_HUF[0], NAV_AUDIT_FINE_RANGE_HUF[1])
            return { state: adjustCash(state, -fineHuf), feedText: `A NAV-ellenőrzésen hibát találtak - ${fmt(fineHuf)} bírságot kaptál.` }
          }
          return { state, feedText: 'A NAV-ellenőrzés rendben lezajlott, nem lett belőle bírság.' }
        },
      },
      {
        id: 'eltitkolsz_valamit',
        label: 'Megpróbálsz eltitkolni egy készpénzes tranzakciót',
        apply: (state, rng) => {
          if (rngChance(rng, NAV_AUDIT_HIDE_CAUGHT_CHANCE)) {
            const fineHuf =
              rngRange(rng, NAV_AUDIT_FINE_RANGE_HUF[0], NAV_AUDIT_FINE_RANGE_HUF[1]) * NAV_AUDIT_HIDE_CAUGHT_FINE_MULTIPLIER
            return {
              state: adjustCash(state, -fineHuf),
              feedText: `Lebuktál az eltitkolt bevétellel - szigorú, megemelt bírságot (${fmt(fineHuf)}) szabtak ki rád.`,
            }
          }
          const savedHuf = currentActiveIncomeHuf(state) * NAV_AUDIT_HIDE_SAVINGS_RATIO
          return {
            state: adjustCash(state, savedHuf),
            feedText: `Sikerült eltitkolnod egy tranzakciót, megspóroltál rajta ${fmt(savedHuf)}-ot - de ez kockázatos volt.`,
          }
        },
      },
    ],
  },
  {
    id: 'nagy_megrendeles',
    category: 'vallalkozas',
    cooldownMonths: 6,
    condition: (state) => isSoleTrader(state) && soleTraderReputationScore(state) >= BIG_ORDER_REPUTATION_THRESHOLD,
    monthlyChance: () => BIG_ORDER_CHANCE_PER_MONTH,
    text: () => 'A jó híred miatt egy nagy megrendelés érkezett - de csak extra munkával férsz bele az időbe.',
    choices: [
      {
        id: 'elvallalod',
        label: 'Elvállalod, extra órákkal',
        isDefault: true,
        apply: (state, rng) => {
          const bonusHuf = rngRange(rng, BIG_ORDER_BONUS_RANGE_HUF[0], BIG_ORDER_BONUS_RANGE_HUF[1])
          const next = adjustEnergy(adjustCash(state, bonusHuf), -BIG_ORDER_EXTRA_HOURS_ENERGY_LOSS)
          return { state: next, feedText: `Elvállaltad a nagy megrendelést - ${fmt(bonusHuf)} plusz bevétel, de alaposan kifárasztott.` }
        },
      },
      {
        id: 'visszautasitod',
        label: 'Visszautasítod, nincs rá kapacitásod',
        apply: (state) => ({ state, feedText: 'Visszautasítottad a nagy megrendelést - nem volt rá kapacitásod.' }),
      },
    ],
  },
  {
    id: 'nem_fizeto_ugyfel',
    category: 'vallalkozas',
    cooldownMonths: 6,
    condition: isSoleTrader,
    monthlyChance: () => UNPAID_INVOICE_CHANCE_PER_MONTH,
    text: () => 'Egy ügyfél nem fizette ki a számládat, hiába hívtad fel többször is.',
    choices: [
      {
        id: 'jogi_utra_tereled',
        label: `Jogi útra tereled (${fmt(UNPAID_INVOICE_LEGAL_COST_HUF)} ügyvédi díj)`,
        apply: (state, rng) => {
          const lossRatio = rngRange(rng, UNPAID_INVOICE_LOSS_RATIO_RANGE[0], UNPAID_INVOICE_LOSS_RATIO_RANGE[1])
          const invoiceHuf = currentActiveIncomeHuf(state) * lossRatio
          if (rngChance(rng, UNPAID_INVOICE_LEGAL_RECOVERY_CHANCE)) {
            return {
              state: adjustCash(state, invoiceHuf - UNPAID_INVOICE_LEGAL_COST_HUF),
              feedText: `A jogi út kifizetődött - visszakaptad a ${fmt(invoiceHuf)}-ot, az ügyvédi díj levonása után.`,
            }
          }
          return {
            state: adjustCash(state, -UNPAID_INVOICE_LEGAL_COST_HUF - invoiceHuf),
            feedText: `A jogi út nem vezetett eredményre - elúszott a ${fmt(invoiceHuf)} számla, plusz az ügyvédi díj.`,
          }
        },
      },
      {
        id: 'elengeded',
        label: 'Elengeded, nem éri meg a vesződség',
        isDefault: true,
        apply: (state, rng) => {
          const lossRatio = rngRange(rng, UNPAID_INVOICE_LOSS_RATIO_RANGE[0], UNPAID_INVOICE_LOSS_RATIO_RANGE[1])
          const lossHuf = currentActiveIncomeHuf(state) * lossRatio
          return { state: adjustCash(state, -lossHuf), feedText: `Elengedted a tartozást - ${fmt(lossHuf)} veszteség, de megspórolt egy csomó bosszúságot.` }
        },
      },
    ],
  },
  {
    id: 'keszpenzes_ajanlat',
    category: 'vallalkozas',
    cooldownMonths: 8,
    condition: (state) => isSoleTrader(state) || !!state.company,
    monthlyChance: () => CASH_JOB_OFFER_CHANCE_PER_MONTH,
    text: () => 'Egy ügyfél készpénzben, számla nélkül fizetne - jóval többet, mint a hivatalos áradnál.',
    choices: [
      {
        id: 'elfogadod',
        label: 'Elfogadod a készpénzes ajánlatot',
        apply: (state, rng) => {
          const bonusHuf = currentActiveIncomeHuf(state) * CASH_JOB_EXTRA_RATIO
          if (rngChance(rng, CASH_JOB_CAUGHT_CHANCE)) {
            const fineHuf = rngRange(rng, CASH_JOB_FINE_RANGE_HUF[0], CASH_JOB_FINE_RANGE_HUF[1])
            return {
              state: adjustCash(state, bonusHuf - fineHuf),
              feedText: `A feketemunka kiderült - a ${fmt(bonusHuf)} plusz bevétel mellé ${fmt(fineHuf)} bírságot is kaptál.`,
            }
          }
          return { state: adjustCash(state, bonusHuf), feedText: `Elfogadtad a számla nélküli munkát - ${fmt(bonusHuf)} extra, adózatlan bevétel.` }
        },
      },
      {
        id: 'visszautasitod',
        label: 'Visszautasítod, mindent szabályosan számlázol',
        isDefault: true,
        apply: (state) => ({ state, feedText: 'Visszautasítottad a számla nélküli ajánlatot - a szabályok szerint dolgoztál tovább.' }),
      },
    ],
  },
  {
    id: 'alkalmazott_fizetesemelest_ker',
    category: 'vallalkozas',
    cooldownMonths: 6,
    condition: hasCompanyEmployees,
    monthlyChance: () => EMPLOYEE_RAISE_REQUEST_CHANCE_PER_MONTH,
    text: () => 'A legjobb alkalmazottad fizetésemelést kér, különben azzal fenyeget, hogy elmegy.',
    choices: [
      {
        id: 'megadod',
        label: 'Megadod az emelést',
        isDefault: true,
        apply: (state) => {
          const department = anyDepartmentWithEmployees(state)!
          const employee = department.employees[0]
          const raisedWageHuf = Math.round(employee.netWageHuf * (1 + EMPLOYEE_RAISE_REQUEST_RATIO))
          const employees = department.employees.map((e) => (e.id === employee.id ? { ...e, netWageHuf: raisedWageHuf } : e))
          const departments = { ...state.company!.departments, [department.trade]: { ...department, employees } }
          return {
            state: { ...state, company: { ...state.company!, departments } },
            feedText: `Megadtad az emelést - a dolgozód bére mostantól ${fmt(raisedWageHuf)}/hó.`,
          }
        },
      },
      {
        id: 'megtagadod',
        label: 'Megtagadod az emelést',
        apply: (state, rng) => {
          const department = anyDepartmentWithEmployees(state)!
          const employee = department.employees[0]
          if (rngChance(rng, EMPLOYEE_QUIT_IF_REFUSED_CHANCE)) {
            const employees = department.employees.filter((e) => e.id !== employee.id)
            const departments = { ...state.company!.departments, [department.trade]: { ...department, employees } }
            return {
              state: { ...state, company: { ...state.company!, departments } },
              feedText: 'Megtagadtad az emelést - a dolgozód felmondott, és másnál keres szerencsét.',
            }
          }
          return { state, feedText: 'Megtagadtad az emelést - a dolgozód zúgolódva, de maradt.' }
        },
      },
    ],
  },
  {
    id: 'versenytars_felvasarlas',
    category: 'vallalkozas',
    cooldownMonths: 24,
    condition: (state) => !!state.company && state.company.companyCashHuf >= COMPETITOR_BUYOUT_COST_HUF,
    monthlyChance: () => COMPETITOR_BUYOUT_CHANCE_PER_MONTH,
    text: () => 'Egy kisebb konkurens vállalkozás eladó - megvásárolhatnád az ügyfélkörét és a jó hírét.',
    choices: [
      {
        id: 'megveszed',
        label: `Megveszed (${fmt(COMPETITOR_BUYOUT_COST_HUF)})`,
        apply: (state) => {
          const departmentEntries = Object.entries(state.company!.departments)
          const [trade, department] = departmentEntries[0]
          const boosted = { ...department!, reputationScore: Math.min(100, department!.reputationScore + COMPETITOR_BUYOUT_REPUTATION_BONUS) }
          const departments = { ...state.company!.departments, [trade]: boosted }
          return {
            state: {
              ...state,
              company: { ...state.company!, companyCashHuf: state.company!.companyCashHuf - COMPETITOR_BUYOUT_COST_HUF, departments },
            },
            feedText: `Megvetted a konkurenst - a hírneved nőtt, cserébe ${fmt(COMPETITOR_BUYOUT_COST_HUF)}-ba került.`,
          }
        },
      },
      {
        id: 'nem_veszed_meg',
        label: 'Nem vágsz bele',
        isDefault: true,
        apply: (state) => ({ state, feedText: 'Úgy döntöttél, nem veszed meg a konkurenst.' }),
      },
    ],
  },
  {
    id: 'barat_kozos_ceg_ajanlata',
    category: 'vallalkozas',
    cooldownMonths: 36,
    condition: (state) => !state.company,
    monthlyChance: () => FRIEND_BUSINESS_OFFER_CHANCE_PER_MONTH,
    text: () =>
      `Egy barátod felajánlja, hogy közösen alapítsatok Kft.-t - a tőke az apjától jönne (${fmt(FRIEND_BUSINESS_OFFER_CAPITAL_HUF)}), cserébe ${Math.round(FRIEND_BUSINESS_OFFER_OWNERSHIP_SHARE * 100)}% tulajdonrészt kérne.`,
    choices: [
      {
        id: 'belevagsz',
        label: 'Belevágsz',
        apply: (state) => {
          const yourShareHuf = FRIEND_BUSINESS_OFFER_CAPITAL_HUF * (1 - FRIEND_BUSINESS_OFFER_OWNERSHIP_SHARE)
          const company = { ...foundCompany('villanyszerelo', 'kiva', 50, 6_500), companyCashHuf: yourShareHuf }
          return {
            state: { ...state, company, career: { label: 'Kft. tulajdonos-ügyvezető', netMonthlyIncomeHuf: 0, weeklyHours: 0 } },
            feedText: `Belevágtál a közös vállalkozásba - ${fmt(yourShareHuf)} jutott a cég számlájára a te részedről, a többi a barátodé.`,
          }
        },
      },
      {
        id: 'nem_vagsz_bele',
        label: 'Nem vágsz bele, túl kockázatosnak tartod',
        isDefault: true,
        apply: (state) => ({ state, feedText: 'Visszautasítottad a barátod üzleti ajánlatát.' }),
      },
    ],
  },
]
