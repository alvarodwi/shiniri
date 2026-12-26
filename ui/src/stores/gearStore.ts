import { defineStore } from 'pinia'

import { GEAR_MAX_ITEMS } from '@/config/limits'
import { FURNACE_TAB, GEAR_TAB } from '@/config/sheets'
import { isCardComplete, newCard, rowsFor } from '@/services/gear/gearRows'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { writeTabsAtEnd } from '@/services/sheets/tabWriter'
import type { WriteTarget } from '@/services/sheets/tabWriter'
import { sheetsApi } from '@/stores/authStore'
import type { GearCard, GearSource } from '@/types/gear'
import { gameDay } from '@/utils/gameDay'

const isBlank = (c: GearCard) => JSON.stringify(c) === JSON.stringify(newCard())
const piece = (g: { manufacturer: string | null; classType: string | null; slot: string | null }) =>
  [g.manufacturer, g.classType, g.slot].filter(Boolean).join(' ')

function describe(c: GearCard, source: string, tab: number) {
  if (tab === 1) return `${c.target} from ${piece(c.sacrifices[0])} + ${piece(c.sacrifices[1])}`
  return piece({ ...c, manufacturer: source === 'furnace' ? c.target : c.manufacturer })
}

type State = {
  date: string
  source: GearSource
  count: number
  cards: GearCard[]
  status: 'idle' | 'saving' | 'saved' | 'error'
  error: string | null
  lastSaved: { updatedRange: string; count: number; lines: string[] }[]
}

export const useGearStore = defineStore('gear', {
  state: (): State => ({
    date: gameDay(),
    source: 'arms',
    count: 1,
    cards: [newCard()],
    status: 'idle',
    error: null,
    lastSaved: [],
  }),

  getters: {
    // Cards past the count stay in `cards` (hidden, not saved), so raising it again restores them.
    activeCards: (state) => state.cards.slice(0, state.count),
    isDirty(): boolean {
      return !this.activeCards.every(isBlank)
    },
    // 1-based number of the first card still missing a pick, or 0.
    firstIncomplete(): number {
      return this.activeCards.findIndex((c) => !isCardComplete(c, this.source)) + 1
    },
    // Clearing the date input yields '', which would write a blank date.
    canSave(): boolean {
      return !!this.date && this.status !== 'saving' && !this.firstIncomplete
    },
  },

  actions: {
    setCount(n: number) {
      this.count = Math.min(GEAR_MAX_ITEMS, Math.max(1, Math.trunc(n) || 1))
      while (this.cards.length < this.count) {
        const card = newCard()
        // Furnace attempts usually chase the same target, so a new one starts from the last.
        if (this.source === 'furnace')
          card.target = this.cards[this.cards.length - 1]?.target ?? null
        this.cards.push(card)
      }
    },

    removeCard(index: number) {
      if (this.count < 2) return
      this.cards.splice(index, 1)
      this.count -= 1
    },

    // Puts a removed card back where it was, if there is room.
    restoreCard(index: number, card: GearCard) {
      if (this.count >= GEAR_MAX_ITEMS) return
      this.cards.splice(index, 0, card)
      this.count += 1
    },

    // "Same as the card above": a deep copy, so editing one never touches the other.
    copyCard(index: number) {
      if (index > 0) this.cards[index] = JSON.parse(JSON.stringify(this.cards[index - 1]))
    },

    // A card's fields mean different things per source (a furnace result is not an Arms drop), so
    // a switch starts every card blank rather than carrying picks over unseen.
    setSource(source: GearSource) {
      if (source === this.source) return
      this.source = source
      this.cards = this.cards.map(() => newCard())
    },

    // The furnace result is always the target's manufacturer.
    setCard(index: number, patch: Partial<GearCard>) {
      const card = { ...this.cards[index], ...patch }
      if (patch.target) card.manufacturer = patch.target
      this.cards[index] = card
    },

    async save(api: SheetsApi = sheetsApi) {
      if (!this.canSave) return
      this.status = 'saving'
      this.error = null
      this.lastSaved = []
      try {
        const { t9Manu, furnace } = rowsFor(this.date, this.source, this.activeCards)
        const targets: WriteTarget[] = [{ tab: GEAR_TAB, rows: t9Manu }]
        if (furnace.length) targets.push({ tab: FURNACE_TAB, rows: furnace })
        const { updatedRanges } = await writeTabsAtEnd(api, targets, 'Gear')
        this.lastSaved = targets.map((t, i) => ({
          updatedRange: updatedRanges[i],
          count: t.rows.length,
          // What was logged, for the receipt: the Gear tab lists pieces, the Furnace tab attempts.
          lines: this.activeCards.map((c) => describe(c, this.source, i)),
        }))
        this.count = 1
        this.cards = [newCard()]
        this.status = 'saved'
      } catch (e) {
        this.status = 'error'
        this.error = (e as Error).message
      }
    },
  },
})
