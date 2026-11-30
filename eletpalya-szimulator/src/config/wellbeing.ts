// Időkeret/energia/stressz paraméterek. A havi időkeret feletti munka
// fárasztja a játékost (energia csökken) és rontja a kapcsolatait; alacsony
// energia nagyobb betegség/sérülés-esélyt és rosszabb munkateljesítményt
// hoz magával (lásd engine/events.ts és engine/career.ts).

// Egyetem/főiskola heti óraterhelése, amíg a diploma hátravan - ez a
// gyakornoki/mellékállásos munkaidő MELLETT jelentkezik.
export const UNIVERSITY_STUDY_WEEKLY_HOURS = 15
// Egy elindult (nem fejlesztés alatt álló) SaaS fenntartása is visz időt,
// bár kevesebbet, mint a fejlesztési fázis.
export const SAAS_ONGOING_WEEKLY_HOURS = 12

export const WEEKS_PER_MONTH = 52 / 12

export const ENERGY_RECOVERY_PER_MONTH_UNDER_BUDGET = 4
export const ENERGY_DRAIN_PER_OVERAGE_HOUR = 0.15
export const ENERGY_MAX = 100
export const ENERGY_MIN = 0
export const ENERGY_LOW_THRESHOLD = 25 // ez alatt nő a betegség/sérülés esélye és romlik a teljesítmény
export const ENERGY_CRITICAL_THRESHOLD = 10

export const RELATIONSHIP_DRAIN_PER_OVERAGE_HOUR = 0.08
export const RELATIONSHIP_RECOVERY_PER_MONTH_UNDER_BUDGET = 1.2
export const RELATIONSHIP_MAX = 100
export const RELATIONSHIP_MIN = 0
