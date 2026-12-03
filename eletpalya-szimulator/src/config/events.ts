// Élő eseményrendszer paraméterei. Minden esemény a saját
// monthlyChance-ét sorsolja ki függetlenül a többitől (lásd
// engine/eventEngine.ts) - ez adja a "0-3 esemény/hónap" érzetet anélkül,
// hogy mesterséges közös esélykeretet kellene fenntartani.
// Ha egy hónapban ennél több esemény sorsolódna ki egyszerre, egy
// véletlen részhalmazt tartunk meg belőlük, hogy a játékost ne árasszuk el.
export const MAX_EVENTS_PER_MONTH = 3
// Ha egy esemény nem ad meg saját cooldownMonths-ot, ennyi hónapig nem jön
// fel újra, miután lefutott.
export const DEFAULT_EVENT_COOLDOWN_MONTHS = 6

// --- Egészség ---
// ASSUMPTION: alapeséllyel induló, korral és alacsony energiával
// növekvő havi esély kiesett munkaidőre.
export const ILLNESS_BASE_CHANCE_PER_MONTH = 0.008
export const ILLNESS_AGE_SCALING_START_AGE = 40
export const ILLNESS_AGE_SCALING_MAX_MULTIPLIER = 3 // 80 évesen kb. 3x az alapeséllyel
export const ILLNESS_LOW_ENERGY_MULTIPLIER = 2.5
export const ILLNESS_INCOME_LOSS_RATIO = 0.3
export const ILLNESS_REST_ENERGY_GAIN = 20
export const ILLNESS_PUSH_THROUGH_ENERGY_LOSS = 20
export const ILLNESS_PUSH_THROUGH_INCOME_LOSS_RATIO = 0.1

export const EPIDEMIC_CHANCE_PER_MONTH = 0.004
export const EPIDEMIC_HOME_OFFICE_INCOME_LOSS_RATIO = 0.1
export const EPIDEMIC_FULL_STOP_INCOME_LOSS_RATIO = 0.5
export const EPIDEMIC_FULL_STOP_ENERGY_LOSS = 10

export const SCREENING_CHANCE_PER_MONTH = 0.02
export const SCREENING_COST_HUF = 25_000
export const SCREENING_MIN_AGE = 35

export const BURNOUT_THRESHOLD_ENERGY = 25
export const BURNOUT_CHANCE_PER_MONTH = 0.1
export const BURNOUT_REST_ENERGY_GAIN = 35
export const BURNOUT_REST_INCOME_LOSS_RATIO = 0.15
export const BURNOUT_IGNORE_ENERGY_LOSS = 10
export const BURNOUT_IGNORE_RELATIONSHIP_LOSS = 5

// --- Vállalkozás/munka ---
export const NAV_AUDIT_CHANCE_PER_MONTH_SELF_EMPLOYED = 0.003
export const NAV_AUDIT_FINE_CHANCE_GIVEN_AUDIT = 0.4
export const NAV_AUDIT_FINE_RANGE_HUF: [number, number] = [100_000, 2_000_000]
export const NAV_AUDIT_HIDE_CAUGHT_CHANCE = 0.5
export const NAV_AUDIT_HIDE_SAVINGS_RATIO = 0.15
export const NAV_AUDIT_HIDE_CAUGHT_FINE_MULTIPLIER = 2.5

export const BIG_ORDER_CHANCE_PER_MONTH = 0.02
export const BIG_ORDER_REPUTATION_THRESHOLD = 70
export const BIG_ORDER_BONUS_RANGE_HUF: [number, number] = [200_000, 1_500_000]
export const BIG_ORDER_EXTRA_HOURS_ENERGY_LOSS = 10

export const UNPAID_INVOICE_CHANCE_PER_MONTH = 0.015
export const UNPAID_INVOICE_LOSS_RATIO_RANGE: [number, number] = [0.1, 0.4]
export const UNPAID_INVOICE_LEGAL_RECOVERY_CHANCE = 0.5
export const UNPAID_INVOICE_LEGAL_COST_HUF = 60_000

export const CASH_JOB_OFFER_CHANCE_PER_MONTH = 0.012
export const CASH_JOB_EXTRA_RATIO = 0.3
export const CASH_JOB_CAUGHT_CHANCE = 0.15
export const CASH_JOB_FINE_RANGE_HUF: [number, number] = [500_000, 3_000_000]

export const EMPLOYEE_RAISE_REQUEST_CHANCE_PER_MONTH = 0.03
export const EMPLOYEE_RAISE_REQUEST_RATIO = 0.15
export const EMPLOYEE_QUIT_IF_REFUSED_CHANCE = 0.6

export const JOB_INTERVIEW_RAISE_RANGE: [number, number] = [0.05, 0.2]
export const JOB_INTERVIEW_NEGOTIATION_SUCCESS_CHANCE = 0.5
export const JOB_INTERVIEW_NEGOTIATION_FAIL_PENALTY_RATIO = 0.3 // a sikertelen alku ennyivel kisebb emelést hagy

export const RELOCATION_OFFER_CHANCE_PER_MONTH = 0.006
export const RELOCATION_RAISE_RATIO = 0.3
export const RELOCATION_MOVING_COST_HUF = 800_000
export const RELOCATION_RELATIONSHIP_LOSS = 15

export const COMPETITOR_BUYOUT_CHANCE_PER_MONTH = 0.01
export const COMPETITOR_BUYOUT_COST_HUF = 4_000_000
export const COMPETITOR_BUYOUT_REPUTATION_BONUS = 15

// --- Ingatlan ---
export const SPECIAL_ASSESSMENT_CHANCE_PER_MONTH_PER_PROPERTY = 0.006
export const SPECIAL_ASSESSMENT_COST_RANGE_HUF: [number, number] = [150_000, 800_000]

export const TENANT_HARDSHIP_CHANCE_PER_MONTH_PER_RENTAL = 0.015
export const TENANT_HARDSHIP_RENT_DISCOUNT_RATIO = 0.4
export const TENANT_HARDSHIP_MONTHS = 3

export const DISCOUNT_PROPERTY_OFFER_CHANCE_PER_MONTH = 0.01
export const DISCOUNT_PROPERTY_MIN_CASH_HUF = 20_000_000
export const DISCOUNT_PROPERTY_PRICE_DISCOUNT_RATIO = 0.2
export const DISCOUNT_PROPERTY_SIZE_SQM = 55
export const DISCOUNT_PROPERTY_OCCUPIED_YEARS = 2

// --- Pénz/befektetés ---
export const FRIEND_LOAN_REQUEST_CHANCE_PER_MONTH = 0.02
export const FRIEND_LOAN_REQUEST_RANGE_HUF: [number, number] = [50_000, 500_000]
export const FRIEND_LOAN_DEFAULT_CHANCE = 0.3
export const FRIEND_LOAN_REPAID_RELATIONSHIP_GAIN = 8
export const FRIEND_LOAN_REFUSE_RELATIONSHIP_LOSS = 10
export const FRIEND_LOAN_DEFAULT_RELATIONSHIP_LOSS = 20

export const FRIEND_BUSINESS_OFFER_CHANCE_PER_MONTH = 0.004
export const FRIEND_BUSINESS_OFFER_CAPITAL_HUF = 3_000_000
export const FRIEND_BUSINESS_OFFER_OWNERSHIP_SHARE = 0.5

export const SPECULATIVE_INVESTMENT_OFFER_CHANCE_PER_MONTH = 0.015
export const SPECULATIVE_INVESTMENT_AMOUNT_RANGE_HUF: [number, number] = [200_000, 2_000_000]
export const SPECULATIVE_INVESTMENT_WIN_CHANCE = 0.45
export const SPECULATIVE_INVESTMENT_WIN_MULTIPLIER = 2.2
export const SPECULATIVE_INVESTMENT_LOSS_MULTIPLIER = 1 // a teljes tét elveszik vesztéskor

export const SCAM_ATTEMPT_CHANCE_PER_MONTH = 0.01
export const SCAM_LOSS_RANGE_HUF: [number, number] = [100_000, 1_000_000]
export const SCAM_SUSPICION_SUCCESS_CHANCE = 0.6

export const WINDFALL_CHANCE_PER_MONTH = 0.012
export const WINDFALL_AMOUNT_RANGE_HUF: [number, number] = [50_000, 400_000]

// --- Kapcsolatok/család ---
export const FRIEND_BIRTHDAY_CHANCE_PER_MONTH = 0.03
export const FRIEND_BIRTHDAY_GIFT_COST_HUF = 20_000
export const FRIEND_BIRTHDAY_ATTEND_RELATIONSHIP_GAIN = 6
export const FRIEND_BIRTHDAY_SKIP_RELATIONSHIP_LOSS = 8

export const FAMILY_HELP_REQUEST_CHANCE_PER_MONTH = 0.01
export const FAMILY_HELP_REQUEST_AMOUNT_RANGE_HUF: [number, number] = [100_000, 600_000]
export const FAMILY_HELP_GIVE_RELATIONSHIP_GAIN = 10
export const FAMILY_HELP_REFUSE_RELATIONSHIP_LOSS = 15

export const FRIENDSHIP_ARGUMENT_CHANCE_PER_MONTH = 0.015
export const FRIENDSHIP_ARGUMENT_RELATIONSHIP_LOSS = 12
export const FRIENDSHIP_APOLOGY_RELATIONSHIP_RECOVERY = 7

export const OLD_FRIEND_RESURFACES_CHANCE_PER_MONTH = 0.01
export const OLD_FRIEND_RESURFACES_RELATIONSHIP_GAIN = 5

// --- Hétköznapi véletlen ---
export const SMALL_LUCK_CHANCE_PER_MONTH = 0.02
export const SMALL_LUCK_AMOUNT_RANGE_HUF: [number, number] = [10_000, 80_000]

export const SMALL_MISFORTUNE_CHANCE_PER_MONTH = 0.02
export const SMALL_MISFORTUNE_AMOUNT_RANGE_HUF: [number, number] = [15_000, 120_000]

export const FREE_EXPERIENCE_CHANCE_PER_MONTH = 0.015
export const FREE_EXPERIENCE_RELATIONSHIP_GAIN = 4
export const FREE_EXPERIENCE_ENERGY_GAIN = 6

export const WEATHER_EXTREME_CHANCE_PER_MONTH = 0.02
export const WEATHER_EXTREME_COST_HUF = 35_000

export const CHARITY_REQUEST_CHANCE_PER_MONTH = 0.015
export const CHARITY_DONATION_HUF = 20_000
export const CHARITY_DONATE_RELATIONSHIP_GAIN = 3
