import { asText } from '@/services/anomaly/anomalyRows'
import { parseCopies } from '@/services/exchange/exchangeRows'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { ssrPool } from '@/services/nikke/nikkePool'
import { FREE_PULLS, GUARANTEED, OTHER_TYPES } from '@/types/other'
import type { OtherEntry } from '@/types/other'
import type { Cell } from '@/types/sheet'

// Limited units never come from Extra's sources.
export const otherPool = (nikkes: Nikke[]): Nikke[] =>
  ssrPool(nikkes, { overspec: true, limited: false })

// The New Year recruits come back every year. They start on the last game day of December, so December
// already means the next year.
export function infoSuggestions(type: string, date: string): string[] {
  if (type !== GUARANTEED || !date) return []
  const [year, month] = date.split('-').map(Number)
  const y = month === 12 ? year + 1 : year
  return [`Step Up ${y}`, `New Year SSR Selection Box ${y}`]
}

// Columns A-I of Other, or null while a field is missing or invalid. Only fields the type uses are
// written, so stale form state never reaches the sheet.
export function toRows(e: OtherEntry): Cell[][] | null {
  const type = e.sourceType
  if (!e.date || !(OTHER_TYPES as readonly string[]).includes(type)) return null
  const info = e.sourceInfo.trim()
  const notes = asText(e.notes.trim())

  if (type === GUARANTEED) {
    const times = e.times.trim()
    const gems = e.gems.trim()
    // No names is fine: a Step Up can give no SSR at all.
    if (!info || !/^\d+$/.test(times) || Number(times) < 1) return null
    if (gems && !/^\d+$/.test(gems)) return null
    return [
      [
        e.date,
        type,
        asText(info),
        '',
        gems ? Number(gems) : '',
        Number(times),
        e.names.length,
        asText(e.names.join(', ')),
        notes,
      ],
    ]
  }

  const free = type === FREE_PULLS
  const rateUp = e.rateUpName.trim()
  // A free pull is one pull a day, so each hit is its own save.
  const copies = free ? 1 : parseCopies(e.copies)
  if (e.names.length !== 1 || !copies || (free ? !rateUp : !info)) return null
  return Array.from({ length: copies }, (_, i) => [
    e.date,
    type,
    free ? '' : asText(info),
    free ? asText(rateUp) : '',
    '',
    1,
    1,
    asText(e.names[0]),
    i === copies - 1 ? notes : '',
  ])
}
