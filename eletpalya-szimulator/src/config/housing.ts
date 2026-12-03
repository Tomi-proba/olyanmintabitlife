// Lakhatási módok a saját otthon vásárlása ELŐTT/HELYETT - mind a
// STARTING_RENT_HUF-nak megfelelő, évente a mindenkori inflációval
// együtt mozgó "piaci bérleti alap" (baseRentHuf) arányában van kifejezve,
// hogy a váltás ne törje meg az inflációs indexálást.
export type HousingMode = 'szuloknel' | 'kollegium' | 'alberlet_lakotarssal' | 'alberlet_egyedul' | 'sajat_lakas'

// ASSUMPTION: a spec "vissza a szülőkhöz / kollégium / lakótárs / egyedül"
// skáláját közelítő arányok a teljes, egyedül lakott bérlet költségéhez
// (arány 1) képest. "sajat_lakas" nem erről a skáláról számolódik - azt a
// property.ts/buyPropertyAction már külön, az OWN_HOME_UTILITIES_MONTHLY_HUF
// rezsiköltséggel kezeli.
export const HOUSING_COST_RATIO: Record<Exclude<HousingMode, 'sajat_lakas'>, number> = {
  szuloknel: 0,
  kollegium: 0.17,
  alberlet_lakotarssal: 0.5,
  alberlet_egyedul: 1,
}

export const HOUSING_MODE_LABELS: Record<HousingMode, string> = {
  szuloknel: 'A szüleidnél laksz',
  kollegium: 'Kollégiumban laksz',
  alberlet_lakotarssal: 'Albérlet lakótárssal',
  alberlet_egyedul: 'Albérlet egyedül',
  sajat_lakas: 'Saját lakás',
}
