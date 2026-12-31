// The sources the form offers. Liberation rows exist in the sheet as history only.
export const EXCHANGE_SOURCES = [
  'Gold Mileage',
  'Silver Mileage',
  'Union Chip',
  'Bonus Recruit',
] as const

export type ExchangeSource = (typeof EXCHANGE_SOURCES)[number]

// The liberation units a union chip can buy, by exact name (never a prefix).
export const LIBERATION_UNITS = ['Sin', 'Quency', 'Guilty', 'Nihilister'] as const

// What Bonus Recruit points can buy through 2027, by exact name. The game changes this list now and then.
export const BONUS_RECRUIT_UNITS = [
  'Liter',
  'Naga',
  'Alice',
  'Tia',
  'Helm',
  'Moran',
  'Mast: Romantic Maid',
] as const

// Form state, kept as typed; exchangeRows turns it into sheet rows.
export type ExchangeEntry = {
  date: string
  source: string
  target: string
  copies: string
  notes: string
}
