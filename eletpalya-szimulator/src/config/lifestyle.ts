// Életmód: egyszeri vagy visszatérő, diszkrecionális kiadások, amik az
// energiát/kapcsolatokat mozgatják, nem csak a pénztárcát. ASSUMPTION:
// minden konkrét összeg/hatás becslés.

// --- Autó ---
export const CAR_PURCHASE_PRICE_HUF = 4_500_000
export const CAR_LOAN_ANNUAL_RATE = 0.09
export const CAR_LOAN_TERM_YEARS = 6
export const CAR_LEASE_MONTHLY_HUF = 95_000
export const CAR_MAINTENANCE_MONTHLY_HUF = 35_000
// Having a car makes a sole trader's work a bit more efficient (gets to
// jobs faster, can carry more gear) - a small, flat income bonus.
export const CAR_TRADE_INCOME_BONUS_RATIO = 0.05

// --- Telefon / ruha (egyszeri, flavor jellegű vásárlások) ---
export const PHONE_UPGRADE_COST_HUF = 350_000
export const PHONE_UPGRADE_RELATIONSHIP_GAIN = 2
export const CLOTHES_SHOPPING_COST_HUF = 60_000
export const CLOTHES_SHOPPING_RELATIONSHIP_GAIN = 1

// --- Edzőterem (havi, tartós) ---
export const GYM_MONTHLY_COST_HUF = 15_000
export const GYM_MONTHLY_FITNESS_GAIN = 3

// --- Hobbi/kiruccanás (egyszeri) ---
export const HOBBY_OUTING_COST_HUF = 40_000
export const HOBBY_OUTING_ENERGY_GAIN = 8
export const HOBBY_OUTING_RELATIONSHIP_GAIN = 4

export const TRAVEL_TRIP_COST_HUF = 450_000
export const TRAVEL_TRIP_ENERGY_GAIN = 20
export const TRAVEL_TRIP_RELATIONSHIP_GAIN = 10
