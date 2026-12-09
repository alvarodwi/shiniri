<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'

import { FOLD_DELAY_MS, calm } from '@/components/gear/fold'
import GearCard from '@/components/gear/GearCard.vue'
import SaveButton from '@/components/SaveButton.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { GEAR_MAX_ITEMS } from '@/config/limits'
import { isCardComplete, newCard } from '@/services/gear/gearRows'
import { useGearStore } from '@/stores/gearStore'
import { GEAR_SOURCES } from '@/types/gear'
import type { GearCard as GearCardType, GearSource } from '@/types/gear'

// Every source starts with "Manufacturer"; the row drops it so each label fits one line on a phone.
const SOURCE_OPTIONS = Object.entries(GEAR_SOURCES).map(([value, label]) => ({
  value,
  label: label.replace('Manufacturer ', ''),
}))

const store = useGearStore()

// The card being worked on stays open; finished ones fold to a line so the next one is in reach.
const open = ref(0)
const openIdx = computed(() => Math.min(open.value, store.count - 1))
const done = (i: number) => isCardComplete(store.cards[i]!, store.source)
const blank = (i: number) => JSON.stringify(store.cards[i]) === JSON.stringify(newCard())
const ready = computed(
  () => store.activeCards.filter((c) => isCardComplete(c, store.source)).length,
)

// Moving on by hand lands the card at the top; moving on by itself ('nearest') only scrolls if the
// next card is out of view, so finishing a card never throws the page.
async function reveal(i: number, block: ScrollLogicalPosition = 'start') {
  open.value = i
  await nextTick()
  document
    .getElementById(`gear-card-${i}`)
    ?.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' })
}

// The last pick of a card gets a moment to be seen before the card folds and the next one opens.
function advance(i: number) {
  if (!store.firstIncomplete) return
  const next = store.firstIncomplete - 1
  if (calm()) reveal(next)
  else setTimeout(() => open.value === i && reveal(next), FOLD_DELAY_MS)
}

function update(i: number, patch: Partial<GearCardType>) {
  const was = done(i)
  undo.value = null
  store.setCard(i, patch)
  if (!was && done(i)) advance(i)
}

function copy(i: number) {
  undo.value = null
  store.copyCard(i)
  if (done(i)) advance(i)
}

// A removed card can be put back until the next add or save.
// One step back for the last remove or source switch: `run` puts it back, `msg` says what happened.
const undo = ref<{ msg: string; run: () => void } | null>(null)

function add() {
  undo.value = null
  store.setCount(store.count + 1)
  reveal(store.count - 1)
}

// Card 1 is never removed, only cleared, so a wrong first pick can start over.
function remove(i: number) {
  const card = store.cards[i]!
  if (i === 0) {
    undo.value = {
      msg: 'Cleared #1.',
      run: () => {
        store.cards[0] = card
      },
    }
    store.cards[0] = newCard()
    reveal(0)
    return
  }
  undo.value = {
    msg: `Removed #${i + 1}.`,
    run: () => {
      store.restoreCard(i, card)
      reveal(i)
    },
  }
  store.removeCard(i)
  open.value = Math.min(open.value > i ? open.value - 1 : open.value, store.count - 1)
}

// A floating Undo that lingers is a trap, so it also lapses on its own.
let undoTimer: ReturnType<typeof setTimeout> | undefined
watch(undo, (u) => {
  clearTimeout(undoTimer)
  if (u) undoTimer = setTimeout(() => (undo.value = null), 8000)
})

function restore() {
  undo.value?.run()
  undo.value = null
}

// Picks mean different things per source, so a switch clears them; Undo brings them back.
function pickSource(source: GearSource) {
  if (source === store.source) return
  const was = {
    source: store.source,
    cards: JSON.parse(JSON.stringify(store.cards)) as GearCardType[],
  }
  const hadPicks = store.activeCards.some((_, i) => !blank(i))
  store.setSource(source)
  open.value = 0
  undo.value = hadPicks
    ? {
        msg: 'Switched source and cleared the items.',
        run: () => {
          store.source = was.source
          store.cards = was.cards
        },
      }
    : null
}

// After a save one blank card is left and the saved note sits under the Day note: go back up.
watch(
  () => store.status,
  (st) => {
    if (st !== 'saved') return
    open.value = 0
    undo.value = null
    scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' })
  },
)

const saveHint = computed(() =>
  !store.date
    ? 'Pick a date to save.'
    : store.firstIncomplete
      ? store.count > 1
        ? `${ready.value} of ${store.count} ready. Finish item ${store.firstIncomplete} ›`
        : 'Finish item 1 ›'
      : '',
)

// The hint is also the way to the missing piece.
function jump() {
  if (store.date) return reveal(store.firstIncomplete - 1)
  const date = document.getElementById('gear-date')
  date?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' })
  date?.focus()
}

// Same format as the date field below, so the two never disagree.
const headDate = computed(() =>
  store.date
    ? new Date(`${store.date}T00:00`).toLocaleDateString(undefined, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })
    : '',
)

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

// Arms is gacha (log what came out); a Selection Box is a choice (log what was picked).
const HINTS: Record<GearSource, string> = {
  arms: 'Gacha: log what each Arms gave you.',
  box: 'Your pick: log what you chose.',
  furnace: 'Per attempt: target, both sacrifices, result.',
}
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-36">
    <header class="flex flex-col gap-1 pt-4">
      <p class="running-head flex justify-between tabular-nums">
        <span>Journal</span><span>{{ headDate }}</span>
      </p>
      <h2 class="page-title text-center">Gear</h2>
    </header>

    <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Day">
      <label for="gear-date" class="field-label pt-1">Date</label>
      <input id="gear-date" v-model="store.date" type="date" class="input-line w-full" />
      <span class="field-label pt-2">Source</span>
      <TapGroup
        label="Source"
        variant="box"
        :options="SOURCE_OPTIONS"
        :selected="store.source"
        @pick="pickSource($event as GearSource)"
      />
      <p class="pt-1 pb-1 text-sm italic">
        {{ HINTS[store.source] }}
      </p>
    </StickyNote>

    <!-- The last save, as a pencilled apricot note; the key replays the stick-on per save. -->
    <StickyNote
      v-if="store.lastSaved.length"
      :key="store.lastSaved[0]!.updatedRange"
      color="apricot"
      remark
      role="status"
      class="stick-on font-hand mt-5 self-start text-base"
    >
      <p
        v-for="(saved, n) in store.lastSaved"
        :key="saved.updatedRange"
        class="pt-1"
        :title="saved.updatedRange"
      >
        Saved {{ n === 0 ? plural(saved.count, 'item') : plural(saved.count, 'attempt') }} to
        {{ n === 0 ? 'Gear' : 'Furnace' }}<template v-if="saved.lines.length">:</template
        ><template v-else>.</template>
        <span v-for="line in saved.lines" :key="line" class="block pl-2">{{ line }}</span>
      </p>
    </StickyNote>

    <div class="flex flex-col gap-5 pt-6">
      <GearCard
        v-for="(card, i) in store.activeCards"
        :key="i"
        :card="card"
        :index="i"
        :source="store.source"
        :complete="done(i)"
        :collapsed="i !== openIdx && done(i)"
        :can-copy="store.source === 'box' && i > 0 && blank(i)"
        :clearable="i === 0 && !blank(0)"
        @update="update(i, $event)"
        @copy="copy(i)"
        @remove="remove(i)"
        @open="reveal(i)"
      />
      <button
        v-if="store.count < GEAR_MAX_ITEMS"
        type="button"
        class="btn-tape focus w-full"
        @click="add"
      >
        Add another
      </button>
      <p v-else class="ink-soft text-center text-sm">
        {{ GEAR_MAX_ITEMS }} items is the most one save takes.
      </p>
    </div>

    <div class="savebar flex flex-col gap-2">
      <p v-if="undo" role="status" class="ink-soft flex items-center justify-between gap-2 text-sm">
        {{ undo.msg }}
        <button
          type="button"
          class="focus min-h-11 min-w-11 font-semibold underline underline-offset-4"
          @click="restore"
        >
          Undo
        </button>
      </p>
      <div class="flex items-end gap-3">
        <button
          v-if="saveHint && !store.error"
          id="save-hint"
          type="button"
          class="focus ink-soft min-h-12 flex-1 text-left text-sm underline decoration-dotted underline-offset-4"
          @click="jump"
        >
          {{ saveHint }}
        </button>
        <div :class="saveHint && !store.error ? 'w-40 shrink-0' : 'w-full'">
          <SaveButton
            :store="store"
            :aria-describedby="saveHint && !store.error ? 'save-hint' : undefined"
            >{{ `Save ${store.count} ${store.count === 1 ? 'item' : 'items'}` }}</SaveButton
          >
        </div>
      </div>
    </div>
  </main>
</template>
