// Véletlen események, amik NEM fedik a már meglévő pálya-specifikus
// mechanikákat (pl. a szerelő hibázás/hírnév, a cégi alkalmazott-felmondás,
// az ingatlan üresjárat/javítás/bérlőkár, vagy a tőzsdei válság már külön
// modellezve vannak a saját moduljukban). Ez a fájl az ott ki NEM fedett
// spec-pontokat tölti ki: betegség/sérülés, NAV-ellenőrzés, nagy
// megrendelés/jó értékelés, nem fizető ügyfél, közös költség terhére
// nagy felújítás.

// --- Egészség (betegség/sérülés) ---
// ASSUMPTION: alapeséllyel induló, korral és alacsony energiával
// növekvő havi esély kiesett munkaidőre.
export const ILLNESS_BASE_CHANCE_PER_MONTH = 0.008
export const ILLNESS_AGE_SCALING_START_AGE = 40
export const ILLNESS_AGE_SCALING_MAX_MULTIPLIER = 3 // 80 évesen kb. 3x az alapeséllyel
export const ILLNESS_LOW_ENERGY_MULTIPLIER = 2.5
// A havi aktív (munka-jellegű) jövedelem ekkora hányada esik ki a kiesett
// munkaidő miatt.
export const ILLNESS_INCOME_LOSS_RATIO = 0.3
export const ILLNESS_ENERGY_HIT = 15

// --- NAV-ellenőrzés ---
// ASSUMPTION: egyéni vállalkozóknál évi kb. 3-4%-os esély egy
// ellenőrzésre, abból kb. 40%-ban lesz bírság.
export const NAV_AUDIT_CHANCE_PER_MONTH_SELF_EMPLOYED = 0.003
export const NAV_AUDIT_FINE_CHANCE_GIVEN_AUDIT = 0.4
export const NAV_AUDIT_FINE_RANGE_HUF: [number, number] = [100_000, 2_000_000]

// --- Nagy megrendelés / jó értékelés miatti megrendelés-ugrás ---
// Csak jó hírnévnél jöhet - ez egy pozitív "jutalom" esemény.
export const BIG_ORDER_CHANCE_PER_MONTH = 0.02
export const BIG_ORDER_REPUTATION_THRESHOLD = 70
export const BIG_ORDER_BONUS_RANGE_HUF: [number, number] = [200_000, 1_500_000]

// --- Nem fizető ügyfél ---
export const UNPAID_INVOICE_CHANCE_PER_MONTH = 0.015
export const UNPAID_INVOICE_LOSS_RATIO_RANGE: [number, number] = [0.1, 0.4]

// --- Közös költség terhére nagy felújítás (csak saját tulajdonú
// ingatlanra; a céges/holding tulajdonú ingatlanok saját kockázati
// köre már a property.ts javítás/kár eseményeiben kezelve van) ---
export const SPECIAL_ASSESSMENT_CHANCE_PER_MONTH_PER_PROPERTY = 0.006
export const SPECIAL_ASSESSMENT_COST_RANGE_HUF: [number, number] = [150_000, 800_000]
