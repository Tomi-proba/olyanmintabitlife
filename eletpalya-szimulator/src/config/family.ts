// Magánélet: párkapcsolat, összeköltözés, házasság, gyerek. A speccel
// összhangban szándékosan könnyű, nem túlírt rendszer.

export type RelationshipStatus = 'jar_valakivel' | 'osszekoltoztek' | 'hazasok'

export const PARTNER_QUALITY_INITIAL = 50
// ASSUMPTION: alapesély egy hónapban, hogy egyedülállóként megismersz
// valakit; a játékos saját kapcsolati mutatója (player.relationship)
// módosítja - zárkózottabb/leterheltebb embereknek nehezebb.
export const FIND_PARTNER_BASE_CHANCE_PER_MONTH = 0.035

export const PARTNER_QUALITY_DRIFT_RANGE: [number, number] = [-2, 3]
export const PARTNER_QUALITY_LOW_THRESHOLD = 25
export const BREAKUP_CHANCE_GIVEN_LOW_QUALITY_PER_MONTH = 0.08
// ASSUMPTION: szakítással/költözéssel járó egyszeri költség.
export const BREAKUP_COST_HUF = 150_000

export const COHABITATION_MIN_MONTHS_TOGETHER = 6
export const MARRIAGE_MIN_MONTHS_TOGETHER = 12
// ASSUMPTION: egy egyszerű, átlagos esküvő költsége.
export const WEDDING_COST_HUF = 2_000_000

export const MAX_CHILDREN = 4
// ASSUMPTION: egyszeri (babaváró felszerelés stb.) és havi
// (gondozás/oktatás) költség gyerekenként.
export const CHILD_ONE_TIME_COST_HUF = 500_000
export const CHILD_MONTHLY_COST_HUF = 80_000
// ASSUMPTION: a CSOK/Babaváró-jellegű állami támogatások nettó hatását
// közelítő, egyszerűsített egyszeri támogatás gyerekenként (a valós
// rendszer hitel-jellegű és feltételekhez kötött; itt egy ezt közelítő
// vissza nem térítendő összegre van leegyszerűsítve).
export const CHILD_STATE_SUPPORT_HUF = 1_000_000

// Ha túl sokat dolgozol (lásd engine/wellbeing.ts), a player.relationship
// (barátok/család) mutató csökken - ez már ott kezelve van. Itt csak az
// hat vissza, hogy alacsony player.relationship nehezíti a párkapcsolatot.
export const LOW_PLAYER_RELATIONSHIP_THRESHOLD = 30
export const LOW_PLAYER_RELATIONSHIP_PARTNER_QUALITY_PENALTY = 1
