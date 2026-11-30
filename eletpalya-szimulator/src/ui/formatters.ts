import type { GameDate } from '../engine/state'

const HUF_FORMATTER = new Intl.NumberFormat('hu-HU', {
  maximumFractionDigits: 0,
})

export function formatHuf(value: number): string {
  return `${HUF_FORMATTER.format(Math.round(value))} Ft`
}

const MONTH_NAMES_HU = [
  'január',
  'február',
  'március',
  'április',
  'május',
  'június',
  'július',
  'augusztus',
  'szeptember',
  'október',
  'november',
  'december',
]

export function formatDate(date: GameDate): string {
  return `${date.year}. ${MONTH_NAMES_HU[date.month - 1]}`
}
