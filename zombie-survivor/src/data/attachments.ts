import type { AttachmentConfig } from '../types/attachment'

// Every entry here is a straight tradeoff (something gets better, usually
// something else gets worse) so the Gunsmith's green/red stat deltas
// always have something to show. A new attachment is just a new entry +
// adding its id to the relevant weapon's availableSlots check - nothing
// in WeaponStatsCalculator or GunsmithScene needs to change.
export const ATTACHMENTS: AttachmentConfig[] = [
  // Cső (barrel)
  {
    id: 'silencer',
    name: 'Hangtompító',
    slot: 'barrel',
    modifiers: { damageMult: 0.9, spreadMult: 0.95 },
  },
  {
    id: 'compensator',
    name: 'Kompenzátor',
    slot: 'barrel',
    modifiers: { recoilMult: 0.7, rangeAddPx: -20 },
  },
  {
    id: 'long_barrel',
    name: 'Hosszított cső',
    slot: 'barrel',
    modifiers: { rangeAddPx: 90, spreadMult: 0.85, fireRateMult: 0.95 },
  },

  // Irányzék (optic)
  {
    id: 'red_dot',
    name: 'Red dot',
    slot: 'optic',
    modifiers: { spreadMult: 0.9 },
  },
  {
    id: 'holo',
    name: 'Holo',
    slot: 'optic',
    modifiers: { spreadMult: 0.82, fireRateMult: 0.97 },
  },
  {
    id: 'scope',
    name: 'Távcső',
    slot: 'optic',
    modifiers: { spreadMult: 0.6, rangeAddPx: 70, fireRateMult: 0.85 },
  },

  // Alsó (underbarrel)
  {
    id: 'grip',
    name: 'Markolat',
    slot: 'underbarrel',
    modifiers: { recoilMult: 0.75, spreadMult: 0.92 },
  },
  {
    id: 'laser',
    name: 'Lézer',
    slot: 'underbarrel',
    modifiers: { spreadMult: 0.8, recoilMult: 1.05 },
  },

  // Tár (magazine)
  {
    id: 'extended_mag',
    name: 'Bővített tár',
    slot: 'magazine',
    modifiers: { magazineSizeMult: 1.5, reloadTimeMult: 1.15 },
  },
  {
    id: 'quick_mag',
    name: 'Gyorstár',
    slot: 'magazine',
    modifiers: { reloadTimeMult: 0.7, magazineSizeMult: 0.9 },
  },

  // Tus (stock)
  {
    id: 'stable_stock',
    name: 'Stabil tus',
    slot: 'stock',
    modifiers: { recoilMult: 0.8, spreadMult: 0.92 },
  },
  {
    id: 'light_stock',
    name: 'Könnyű tus',
    slot: 'stock',
    modifiers: { fireRateMult: 1.08, recoilMult: 1.15 },
  },
]

export function attachmentsForSlot(slot: AttachmentConfig['slot']): AttachmentConfig[] {
  return ATTACHMENTS.filter((attachment) => attachment.slot === slot)
}
