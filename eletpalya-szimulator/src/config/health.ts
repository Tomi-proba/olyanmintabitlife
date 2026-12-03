// Egészség/fittségi szint (0-100): emeli a sport/edzőterem, lassan kopik
// idővel edzés nélkül. Magasabb fittség csökkenti a betegség/kiégés
// esélyét (lásd content/events/egeszseg.ts). ASSUMPTION: a konkrét
// hatásméretek becslések.
export const FITNESS_INITIAL = 50
export const FITNESS_MONTHLY_DECAY = 1.5
export const EXERCISE_ACTION_FITNESS_GAIN = 6
export const EXERCISE_ACTION_ENERGY_COST = 5
export const DOCTOR_CHECKUP_COST_HUF = 30_000
export const DOCTOR_CHECKUP_FITNESS_GAIN = 2
// Minden 10 fittségi pont a betegség/kiégés esélyét ennyivel csökkenti
// (szorzóként), az 50-es alapszinthez képest.
export const FITNESS_ILLNESS_CHANCE_REDUCTION_PER_POINT = 0.006
