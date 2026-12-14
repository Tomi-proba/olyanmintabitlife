import { ATTACHMENTS } from '../data/attachments'
import type { AttachmentSlotType } from '../types/attachment'
import type { WeaponStats } from '../types/weapon'

// slot -> equipped attachment id, or undefined/omitted for an empty slot.
export type EquippedAttachments = Partial<Record<AttachmentSlotType, string>>

// The one place that turns a base weapon + its equipped attachments into
// the numbers actually used for firing - Player.ts, the HUD and
// GunsmithScene all call this instead of touching base stats directly, so
// a new attachment or a new stat modifier field only has to be handled
// here.
export function computeFinalStats(base: WeaponStats, equipped: EquippedAttachments): WeaponStats {
  let damageMult = 1
  let fireRateMult = 1
  let magazineSizeMult = 1
  let reloadTimeMult = 1
  let spreadMult = 1
  let rangeAddPx = 0
  let recoilMult = 1

  for (const attachmentId of Object.values(equipped)) {
    if (!attachmentId) continue
    const attachment = ATTACHMENTS.find((a) => a.id === attachmentId)
    if (!attachment) continue
    const m = attachment.modifiers
    if (m.damageMult !== undefined) damageMult *= m.damageMult
    if (m.fireRateMult !== undefined) fireRateMult *= m.fireRateMult
    if (m.magazineSizeMult !== undefined) magazineSizeMult *= m.magazineSizeMult
    if (m.reloadTimeMult !== undefined) reloadTimeMult *= m.reloadTimeMult
    if (m.spreadMult !== undefined) spreadMult *= m.spreadMult
    if (m.rangeAddPx !== undefined) rangeAddPx += m.rangeAddPx
    if (m.recoilMult !== undefined) recoilMult *= m.recoilMult
  }

  return {
    ...base,
    damage: base.damage * damageMult,
    fireRateRpm: base.fireRateRpm * fireRateMult,
    magazineSize: Math.max(1, Math.round(base.magazineSize * magazineSizeMult)),
    reloadTimeMs: Math.max(100, Math.round(base.reloadTimeMs * reloadTimeMult)),
    spreadDeg: Math.max(0, base.spreadDeg * spreadMult),
    rangePx: Math.max(40, base.rangePx + rangeAddPx),
    recoil: Math.max(0, base.recoil * recoilMult),
  }
}
