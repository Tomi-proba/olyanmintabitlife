// Mellékállások: könnyű, azonnal el-/leindítható extra jövedelemforrás a
// fő pálya mellett - saját óraszámmal (ami a 240 órás havi időkeretbe is
// beleszámít), nem igényel külön képzést. ASSUMPTION minden szám.
export type SideGigType = 'futar' | 'korrepetalas' | 'rendezveny' | 'online_elado'

export type SideGigDefinition = {
  label: string
  netHourlyRateHuf: number
  requiresDrivingLicense?: boolean
  maxWeeklyHours: number
}

export const SIDE_GIGS: Record<SideGigType, SideGigDefinition> = {
  futar: { label: 'Futár', netHourlyRateHuf: 2_200, requiresDrivingLicense: true, maxWeeklyHours: 15 },
  korrepetalas: { label: 'Korrepetálás', netHourlyRateHuf: 4_500, maxWeeklyHours: 8 },
  rendezveny: { label: 'Rendezvényes munka', netHourlyRateHuf: 2_800, maxWeeklyHours: 10 },
  online_elado: { label: 'Online eladás', netHourlyRateHuf: 1_800, maxWeeklyHours: 10 },
}
