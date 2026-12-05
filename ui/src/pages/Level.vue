<script setup lang="ts">
import { computed, onMounted } from 'vue'

import LevelChart from '@/components/level/LevelChart.vue'
import StickyNote from '@/components/StickyNote.vue'
import { LEVEL_MAX_JUMP, LEVEL_STEP } from '@/config/limits'
import { useLevelStore } from '@/stores/levelStore'

const store = useLevelStore()

onMounted(() => store.load())

const rows = (n: number) => `${n} ${n === 1 ? 'row' : 'rows'}`

// Two fixed lines, so the form and Save never move while the target changes.
const logged = computed(() =>
  store.last === null
    ? 'Nothing logged yet.'
    : `Last logged: ${store.last}${store.lastDate ? ` on ${store.lastDate}` : ''}.`,
)
const hint = computed(() => {
  const steps = store.steps
  if (steps.length) {
    const list = steps.length > 3 ? `${steps[0]} … ${steps[steps.length - 1]}` : steps.join(', ')
    return `Writes ${rows(steps.length)}: ${list}`
  }
  return store.last === null
    ? `Enter a multiple of ${LEVEL_STEP}.`
    : `Enter a multiple of ${LEVEL_STEP} above ${store.last}, at most ${LEVEL_MAX_JUMP} levels.`
})

// An emptied box reads as NaN; null keeps Save disabled without a misleading number.
function setTarget(input: HTMLInputElement) {
  store.target = input.value === '' ? null : Number(input.value)
}
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-32">
    <header class="flex flex-col gap-1 pt-4">
      <p class="running-head flex justify-between tabular-nums">
        <span>Journal</span><span>{{ store.date }}</span>
      </p>
      <h2 class="page-title text-center">Level</h2>
    </header>

    <p v-if="store.status === 'loading'" role="status" class="ink-soft py-8">Reading the sheet…</p>
    <template v-else>
      <LevelChart
        :points="store.history"
        :target="store.steps.length ? store.target : null"
        :date="store.date"
        class="pt-5"
      />

      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Level">
        <label for="level-date" class="field-label pt-1">Date</label>
        <input id="level-date" v-model="store.date" type="date" class="input-line w-full" />
        <label for="level-target" class="field-label pt-2">Level reached</label>
        <input
          id="level-target"
          :value="store.target ?? ''"
          type="number"
          inputmode="numeric"
          :step="LEVEL_STEP"
          :min="LEVEL_STEP"
          class="input-line w-full tabular-nums"
          @input="setTarget($event.target as HTMLInputElement)"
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

      <div class="ink-soft min-h-10 pt-4 text-sm tabular-nums" aria-live="polite">
        <p>{{ logged }}</p>
        <p class="line-clamp-1">{{ hint }}</p>
      </div>
      <p class="text-accent-ink min-h-5 text-sm">{{ store.dateProblem }}</p>
    </template>

    <p v-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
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
        Saved {{ rows(store.lastSaved.count) }} to {{ store.lastSaved.updatedRange }}.
      </p>
    </StickyNote>

    <div class="savebar">
      <button type="button" class="btn-save" :disabled="!store.canSave" @click="store.save()">
        {{ store.status === 'saving' ? 'Saving…' : 'Save level' }}
      </button>
    </div>
  </main>
</template>
