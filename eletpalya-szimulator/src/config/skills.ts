// Készségek: minden - a jogosítvány kivételével - 0-5 szintű, egyszeri
// pénzbeli költséggel azonnal fejleszthető egy szintet, és kisebb, de
// tartós jövedelem-/hatékonyságbónuszt ad a megfelelő pályán.
// ASSUMPTION: a bónuszok nagyságrendje kalibrálatlan becslés, a
// finomhangolás tárgya.
export const MAX_SKILL_LEVEL = 5

export const DRIVING_LICENSE_COST_HUF = 350_000

export const LANGUAGE_STUDY_COST_HUF = 120_000
// Diplomás karrier nettó bér bónusz szintenként.
export const LANGUAGE_CAREER_WAGE_BONUS_PER_LEVEL = 0.03

export const SALES_STUDY_COST_HUF = 90_000
// Szerelő vállalkozói jövedelem bónusz szintenként.
export const SALES_TRADE_INCOME_BONUS_PER_LEVEL = 0.02

export const MANAGEMENT_STUDY_COST_HUF = 150_000
// Kft. tulajdonosi óraigény csökkenés (óra/hó) szintenként.
export const MANAGEMENT_OWNER_HOURS_REDUCTION_PER_LEVEL = 4

export const PROGRAMMING_STUDY_COST_HUF = 100_000
// SaaS nettó bevétel bónusz szintenként.
export const PROGRAMMING_SAAS_INCOME_BONUS_PER_LEVEL = 0.03
