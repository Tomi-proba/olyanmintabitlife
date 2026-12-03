// Diplomás (pénzügy/kontrolling/elemzői) karrierút paraméterei.

export type CareerLevel = 'junior' | 'medior' | 'senior' | 'vezeto'

export type CareerLevelDefinition = {
  label: string
  // ASSUMPTION: budapesti pénzügy/kontrolling/elemzői BRUTTÓ bérsávok
  // 2026-ra (a nettó a `grossToNetEmploymentIncome` 15% SZJA + 18,5% TB
  // - és 25 év alatt SZJA-mentesség - szabályával adódik ebből).
  // Célzott nettó tartomány 25+ évesnél kb. 500-650k / 700-950k /
  // 1,0-1,4M / 1,5-2,2M.
  grossWageRangeHuf: [number, number]
  // Hónapok, amik után egyáltalán szóba jöhet az előléptetés.
  minMonthsBeforePromotion: number
  // Teljesítménypontszám-küszöb (0-100) az előléptetéshez.
  minPerformanceForPromotion: number
}

export const CAREER_LEVELS: Record<CareerLevel, CareerLevelDefinition> = {
  junior: {
    label: 'Junior pénzügyi elemző',
    grossWageRangeHuf: [750_000, 980_000],
    minMonthsBeforePromotion: 12,
    minPerformanceForPromotion: 55,
  },
  medior: {
    label: 'Medior kontroller',
    grossWageRangeHuf: [1_050_000, 1_430_000],
    minMonthsBeforePromotion: 18,
    minPerformanceForPromotion: 60,
  },
  senior: {
    label: 'Senior pénzügyi elemző',
    grossWageRangeHuf: [1_500_000, 2_100_000],
    minMonthsBeforePromotion: 24,
    minPerformanceForPromotion: 65,
  },
  vezeto: {
    label: 'Pénzügyi vezető',
    grossWageRangeHuf: [2_250_000, 3_300_000],
    // Nincs tovább - a "vezeto" a létra teteje ennél a pályánál.
    minMonthsBeforePromotion: Infinity,
    minPerformanceForPromotion: Infinity,
  },
}

export const CAREER_LEVEL_ORDER: CareerLevel[] = ['junior', 'medior', 'senior', 'vezeto']

// ASSUMPTION: a diplomás karrier heti óraszáma - teljes állás.
export const CORPORATE_CAREER_WEEKLY_HOURS = 42

// Havi teljesítmény-pontszám sodródása: enyhén pozitív véletlen bolyongás,
// hogy a promóciós esély ne csak a hónapok számától függjön.
export const PERFORMANCE_DRIFT_RANGE: [number, number] = [-3, 4]
// Egyszeri véletlen elem az előléptetés eldöntésében a küszöbök mellett.
export const PROMOTION_CHANCE_GIVEN_ELIGIBLE = 0.12

// ASSUMPTION: alapvető havi elbocsátási esély - alacsony, de nem nulla;
// rossz teljesítménynél megszorzódik.
export const LAYOFF_BASE_CHANCE_PER_MONTH = 0.004
export const LAYOFF_LOW_PERFORMANCE_THRESHOLD = 25
export const LAYOFF_LOW_PERFORMANCE_MULTIPLIER = 6

// Állásváltás: a spec szerint "gyakran nagyobb béremeléssel" jár.
// ASSUMPTION: a béremelés sávja, és egy kis esély, hogy átmenetileg
// állás nélkül marad a játékos a váltás hónapjában.
export const JOB_SWITCH_RAISE_RANGE: [number, number] = [0.05, 0.25]
export const JOB_SWITCH_UNEMPLOYMENT_CHANCE = 0.08

// --- Fizetésemelés kérése (a játékos aktívan kezdeményezi, nem esemény) ---
// ASSUMPTION: a siker esélye a teljesítménypontszámmal arányos, max.
// esély teljesítménynél; energiaköltség, hogy ne lehessen spam-elni.
export const REQUEST_RAISE_ENERGY_COST = 5
export const REQUEST_RAISE_MAX_SUCCESS_CHANCE = 0.6
export const REQUEST_RAISE_RAISE_RATIO = 0.08

// --- Túlóra (a játékos aktívan kezdeményezi) ---
export const OVERTIME_BONUS_HUF = 80_000
export const OVERTIME_ENERGY_COST = 8
