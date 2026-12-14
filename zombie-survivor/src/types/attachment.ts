export type AttachmentSlotType = 'barrel' | 'optic' | 'underbarrel' | 'magazine' | 'stock'

export const ATTACHMENT_SLOT_LABELS: Record<AttachmentSlotType, string> = {
  barrel: 'Cső',
  optic: 'Irányzék',
  underbarrel: 'Alsó',
  magazine: 'Tár',
  stock: 'Tus',
}

// All multiplicative except rangeAddPx (ranges differ too much weapon to
// weapon for a flat multiplier to feel consistent) - computeFinalStats()
// in systems/WeaponStatsCalculator.ts is the one place that reads these.
export type StatModifiers = {
  damageMult?: number
  fireRateMult?: number
  magazineSizeMult?: number
  reloadTimeMult?: number
  spreadMult?: number
  rangeAddPx?: number
  recoilMult?: number
}

export type AttachmentConfig = {
  id: string
  name: string
  slot: AttachmentSlotType
  modifiers: StatModifiers
}
