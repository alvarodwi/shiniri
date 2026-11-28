import { asText } from '@/services/anomaly/anomalyRows'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { ssrPool } from '@/services/nikke/nikkePool'
import { MOLD_TYPES } from '@/types/molds'
import type { MoldsEntry, MoldType } from '@/types/molds'
import type { Cell } from '@/types/sheet'

const MAKERS = ['missilis', 'elysion', 'tetra']

export const isPerfect = (t: MoldType): boolean => t.includes('Perfect')

// What the picker offers. Yellow Mold is retired: it stays in MOLD_TYPES for old rows and stats, but
// is no longer pickable.
export const MOLD_MAKERS = ['Elysion', 'Missilis', 'Tetra', 'Pilgrim'] as const // gear picker order
export const MOLD_OTHERS = ['HQ', 'Purple'] as const
export const MOLD_FAMILIES = [...MOLD_MAKERS, ...MOLD_OTHERS] as const

// The sheet string for a family and variant, or null when that mold doesn't exist (Purple Perfect).
export function moldType(family: string, perfect: boolean): MoldType | null {
  const t = `${family}${perfect ? ' Perfect' : ''} Mold`
  return (MOLD_TYPES as readonly string[]).includes(t) ? (t as MoldType) : null
}

export const moldFamily = (t: MoldType): string => t.replace(' Perfect', '').replace(' Mold', '')

// The SSRs a mold can give, never a limited one: every overspec one for Pilgrim, one manufacturer's
// non-overspec for the other manufacturer molds, else the mixed pool.
export function moldPool(nikkes: Nikke[], t: MoldType): Nikke[] {
  const maker = t.split(' ')[0].toLowerCase()
  if (maker === 'pilgrim') {
    return ssrPool(nikkes, { overspec: true, limited: false }).filter((n) => n.overspec)
  }
  const plain = ssrPool(nikkes, { overspec: false, limited: false })
  if (!MAKERS.includes(maker)) return plain
  return plain.filter((n) => n.manufacturer.toLowerCase() === maker)
}

// Columns A-F of Molds, or null while a field is missing or invalid. ssr is the number of names, so
// it can never disagree with result.
export function toRow(e: MoldsEntry): Cell[] | null {
  const amount = e.amount.trim()
  if (!e.date || !e.moldType || !/^\d+$/.test(amount)) return null
  const n = Number(amount)
  if (n < 1 || e.names.length > n) return null
  if (isPerfect(e.moldType) && e.names.length !== n) return null
  return [e.date, e.moldType, n, e.names.length, asText(e.names.join(', ')), asText(e.notes.trim())]
}
