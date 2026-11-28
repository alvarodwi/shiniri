<script setup lang="ts">
import { computed, onMounted } from 'vue'

import LevelChart from '@/components/level/LevelChart.vue'
import SavedStamp from '@/components/SavedStamp.vue'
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
  <main class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <div class="flex flex-wrap items-center gap-3 pt-4">
      <h2 class="page-title">Level</h2>
      <input
        v-model="store.date"
        type="date"
        aria-label="Date"
        class="focus rule-ink paper min-h-11 border px-2"
      />
    </div>

    <p v-if="store.status === 'loading'" class="ink-soft py-8">Reading the sheet…</p>
    <template v-else>
      <LevelChart :points="store.history" />

      <label class="flex flex-col gap-1 text-sm">
        <span class="field-label">Level reached</span>
        <input
          :value="store.target ?? ''"
          type="number"
          inputmode="numeric"
          :step="LEVEL_STEP"
          :min="LEVEL_STEP"
          class="focus rule-ink paper min-h-11 w-32 border px-2"
          @input="setTarget($event.target as HTMLInputElement)"
        />
      </label>

      <label class="flex flex-col gap-1 text-sm">
        <span class="field-label">Notes</span>
        <input
          v-model="store.note"
          type="text"
          class="focus rule-ink paper min-h-11 border px-2"
          placeholder="Optional"
        />
      </label>

      <div class="ink-soft min-h-10 text-sm" aria-live="polite">
        <p>{{ logged }}</p>
        <p class="line-clamp-1">{{ hint }}</p>
      </div>
      <p class="text-accent-ink min-h-5 text-sm">{{ store.dateProblem }}</p>
    </template>

    <p v-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
    <SavedStamp v-if="store.lastSaved" :key="store.lastSaved.updatedRange"
      >Saved {{ rows(store.lastSaved.count) }} to {{ store.lastSaved.updatedRange }}.</SavedStamp
    >

    <div class="savebar">
      <button type="button" class="btn-save" :disabled="!store.canSave" @click="store.save()">
        {{ store.status === 'saving' ? 'Saving…' : 'Save level' }}
      </button>
    </div>
  </main>
</template>
