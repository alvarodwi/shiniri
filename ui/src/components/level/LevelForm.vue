<script setup lang="ts">
import { computed, ref } from 'vue'

import DayNote from '@/components/DayNote.vue'
import LevelChart from '@/components/level/LevelChart.vue'
import SaveButton from '@/components/SaveButton.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { LEVEL_STEP } from '@/config/limits'
import { levelChoices } from '@/services/level/levelRows'
import { useLevelStore } from '@/stores/levelStore'
import { prettyDate } from '@/utils/prettyDate'
import { useToday } from '@/utils/today'

const store = useLevelStore()
const today = useToday()

const rows = (n: number) => `${n} ${n === 1 ? 'row' : 'rows'}`

const day = (iso: string) => Date.parse(iso) / 86_400_000

// Most saves are for today, so the date shows as a line and opens its field on a tap.
const editingDate = ref(false)
const showDateField = computed(
  () => editingDate.value || store.date !== today.value || !!store.dateProblem,
)

// A failed first read is not an empty log.
const unread = computed(() => store.reread && store.last === null)

const logged = computed(() => {
  if (unread.value) return "Couldn't read the level log, so the last level is unknown."
  if (store.last === null) return 'Nothing logged yet.'
  const ago = store.lastDate ? Math.round(day(today.value) - day(store.lastDate)) : -1
  const when = ago === 0 ? 'today' : ago === 1 ? 'yesterday' : `${ago} days ago`
  return `Last logged: ${store.last}${store.lastDate ? ` on ${prettyDate(store.lastDate)}${ago >= 0 ? ` (${when})` : ''}` : ''}.`
})

const levelProblem = computed(() => {
  if (store.steps.length) return ''
  if (store.last === null) return `Enter a multiple of ${LEVEL_STEP}.`
  return `Pick how many levels you gained.`
})
// The one reason Save is dead, shown once in the save bar.
const reason = computed(() =>
  store.status === 'saved'
    ? `Saved ${rows(store.lastSaved?.count ?? 0)}. Pick the next level to log more.`
    : (store.dateProblem ?? levelProblem.value),
)
const isProblem = computed(() => store.status !== 'saved')

// The legal jumps, one tap each, by what they really gain: +5 up to the cap.
const jumps = computed(() => {
  const { last } = store
  return last === null
    ? []
    : levelChoices(last).map((level) => ({ value: String(level), label: `+${level - last}` }))
})

// An emptied box reads as NaN; null keeps Save disabled without a misleading number.
function setTarget(input: HTMLInputElement) {
  store.pick(input.value === '' ? null : Number(input.value))
}
// A typed level that is not a multiple of 5 rounds up when the box loses focus.
function snap() {
  const t = store.target
  if (t !== null && t > 0 && t % LEVEL_STEP) store.target = Math.ceil(t / LEVEL_STEP) * LEVEL_STEP
}
</script>

<template>
  <!-- The Level tab on Outpost; the page shell and title are Outpost's. -->
  <div class="flex flex-col">
    <p v-if="store.status === 'loading'" role="status" class="ink-soft min-h-96 py-8">
      Reading the sheet…
    </p>
    <template v-else>
      <LevelChart
        :points="store.history"
        :target="store.steps.length ? store.target : null"
        :date="store.date"
        class="pt-5"
      />

      <!-- Closed while it saves: the form starts over once the write lands. -->
      <StickyNote
        :index="0"
        class="mt-5 flex flex-col gap-2"
        aria-label="Level"
        :inert="store.status === 'saving'"
      >
        <span v-if="jumps.length || unread" class="field-label pt-1">Levels gained</span>
        <label v-else for="level-target" class="field-label pt-1">Synchro level</label>
        <TapGroup
          v-if="jumps.length"
          :options="jumps"
          :selected="store.target === null ? null : String(store.target)"
          label="Levels gained"
          @pick="store.pick(Number($event))"
        />
        <!-- Only the first level ever logged is typed; after that the chips cover every legal jump. -->
        <input
          v-else-if="!unread"
          id="level-target"
          :value="store.target ?? ''"
          type="number"
          inputmode="numeric"
          :step="LEVEL_STEP"
          :min="LEVEL_STEP"
          :aria-invalid="store.target !== null && !store.steps.length ? true : undefined"
          :aria-describedby="
            store.target !== null && !store.steps.length ? 'level-reason' : undefined
          "
          class="input-line w-full tabular-nums"
          @input="setTarget($event.target as HTMLInputElement)"
          @change="snap"
        />
        <p class="ink-soft text-sm tabular-nums" aria-live="polite">{{ logged }}</p>
        <template v-if="showDateField">
          <label for="level-date" class="field-label pt-2">Date</label>
          <input
            id="level-date"
            v-model="store.date"
            type="date"
            class="input-line w-full"
            :aria-invalid="store.dateProblem ? true : undefined"
            :aria-describedby="store.dateProblem ? 'level-reason' : undefined"
            @input="store.edited()"
          />
        </template>
        <p v-else class="ink-soft text-sm tabular-nums">
          Logged for {{ prettyDate(store.date) }}.
          <button type="button" class="focus underline" @click="editingDate = true">Change</button>
        </p>
        <DayNote
          v-model:date="store.date"
          form="level"
          :dirty="store.isDirty"
          :saving="store.status === 'saving'"
        />
        <label for="level-note" class="field-label pt-2">Notes</label>
        <input
          id="level-note"
          v-model="store.note"
          type="text"
          class="input-line w-full"
          placeholder="Optional"
        />
      </StickyNote>
    </template>

    <!-- The last save, as a pencilled apricot note; the key replays the stick-on per save. -->
    <StickyNote
      v-if="store.lastSaved"
      :key="store.lastSaved.updatedRange"
      color="apricot"
      remark
      role="status"
      class="stick-on font-hand mt-6 self-start text-sm"
    >
      <p class="pt-1">
        Saved {{ rows(store.lastSaved.count)
        }}<span class="hidden sm:inline"> to {{ store.lastSaved.updatedRange }}</span>.
      </p>
    </StickyNote>

    <div class="savebar shadow-[0_-6px_10px_-6px_color-mix(in_srgb,var(--ink)_20%,transparent)]">
      <SaveButton :store="store" :reason="reason" :problem="isProblem" reason-id="level-reason"
        >Save level</SaveButton
      >
    </div>
  </div>
</template>

<style scoped>
/* The browser's placeholder tint is too faint on the yellow note. */
#level-target[aria-invalid='true'],
#level-date[aria-invalid='true'] {
  border-style: dashed;
  border-color: var(--err);
}
#level-note::placeholder {
  color: color-mix(in srgb, var(--ink) 65%, transparent);
  opacity: 1;
}
</style>
