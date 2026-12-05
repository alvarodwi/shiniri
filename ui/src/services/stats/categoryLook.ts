import type { Category } from './facts'

import type { NoteColor } from '@/utils/sticker'

// Facts is the playful page: every category wears its own pastel note and emoji sticker.
export const CATEGORY_LOOK: Record<Category, { color: NoteColor; emoji: string }> = {
  Interception: { color: 'pink', emoji: '🎯' },
  Gear: { color: 'blue', emoji: '⚙️' },
  Progress: { color: 'mint', emoji: '📈' },
  Raids: { color: 'apricot', emoji: '⚔️' },
  Modes: { color: 'yellow', emoji: '🧩' },
  Pulls: { color: 'pink', emoji: '🎰' },
  Roster: { color: 'mint', emoji: '👯' },
  Overcore: { color: 'apricot', emoji: '🔥' },
  Database: { color: 'blue', emoji: '📚' },
  Spending: { color: 'yellow', emoji: '💸' },
}

// The Stats report's sections borrow the Facts looks where they share a name.
export const REPORT_LOOK: Record<string, { color: NoteColor; emoji: string }> = {
  pulls: CATEGORY_LOOK.Pulls,
  spending: CATEGORY_LOOK.Spending,
  roster: CATEGORY_LOOK.Roster,
  anomaly: { color: 'blue', emoji: '👾' },
  special: { color: 'pink', emoji: '⭐' },
  gear: CATEGORY_LOOK.Gear,
  progress: CATEGORY_LOOK.Progress,
  raids: CATEGORY_LOOK.Raids,
  modes: CATEGORY_LOOK.Modes,
}
// The overview's four figures, by line label (services/report/hero.ts).
export const HERO_EMOJI: Record<string, string> = {
  Pulls: '🎰',
  SSRs: '🌟',
  'SSR rate': '🍀',
  'Active pull days': '📅',
}
