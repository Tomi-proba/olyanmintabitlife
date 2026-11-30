// Szoftveres mellékvállalkozás (B2B SaaS) paraméterei.

// ASSUMPTION: hány hónapig fejleszted a terméket, mielőtt az első
// ügyfeleket szerzed - egy egyszemélyes MVP-re.
export const SAAS_DEVELOPMENT_MONTHS = 6
export const SAAS_DEVELOPMENT_WEEKLY_HOURS = 25

// ASSUMPTION: havidíj egy B2B ügyfélnek, és a megszerzés fajlagos
// költsége (mennyi marketingköltésből lesz átlagosan egy új ügyfél).
export const SAAS_PRICE_PER_CUSTOMER_HUF = 15_000
export const SAAS_CUSTOMER_ACQUISITION_COST_HUF = 45_000

// Lemorzsolódás (churn): havi arány, amivel a meglévő ügyfelek
// lemondanak. A minőség (qualityScore) csökkenti. ASSUMPTION.
export const SAAS_BASE_MONTHLY_CHURN_RATE = 0.05
export const SAAS_MIN_MONTHLY_CHURN_RATE = 0.015

// Szerverköltség ügyfelenként + egy fix havi alapköltség (domain,
// eszközök). ASSUMPTION.
export const SAAS_SERVER_COST_PER_CUSTOMER_HUF = 800
export const SAAS_FIXED_MONTHLY_COST_HUF = 25_000

// Minőség (0-100): a fejlesztésre fordított idő/befektetés növeli,
// lassan kopik ha elhanyagolod. Magasabb minőség -> kevesebb churn,
// jobb konverzió a marketingköltésből.
export const SAAS_QUALITY_DECAY_PER_MONTH = 0.5

// Csőd: ha ennyi egymást követő hónapban nincs ügyfeled és veszteséges
// vagy legalábbis nem nyereséges a vállalkozás, automatikusan bezár.
export const SAAS_BANKRUPTCY_MONTHS_WITHOUT_CUSTOMERS = 6

// Eladás: ARR (MRR * 12) többszöröse, ASSUMPTION egy korai fázisú,
// egyszemélyes B2B SaaS-ra.
export const SAAS_SALE_ARR_MULTIPLE = 3
