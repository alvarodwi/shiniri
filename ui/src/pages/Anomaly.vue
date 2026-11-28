<script setup lang="ts">
import { onMounted, watch } from 'vue'

import RunCard from '@/components/anomaly/RunCard.vue'
import { bossArt } from '@/components/gear/art'
import SavedStamp from '@/components/SavedStamp.vue'
import { ANOMALY_TAB } from '@/config/sheets'
import { useAnomalyStore } from '@/stores/anomalyStore'
import { BOSSES } from '@/types/anomaly'
import type { Boss } from '@/types/anomaly'

const store = useAnomalyStore()
const sheetUrl = `https://docs.google.com/spreadsheets/d/${ANOMALY_TAB.spreadsheetId}/edit`

onMounted(() => store.load())
watch(
  () => store.date,
  // Clearing the date input yields '', which matches no day.
  (d) => d && store.readDay().catch((e) => (store.error = (e as Error).message)),
)
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-32">
    <div class="flex flex-wrap items-center gap-3 py-4">
      <h2 class="page-title">Anomaly</h2>
      <input
        v-model="store.date"
        type="date"
        aria-label="Date"
        class="focus rule-ink paper min-h-11 border px-2"
      />
      <label v-if="!store.locked" class="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          class="size-5"
          :checked="store.doubleDay"
          @change="store.setDoubleDay(($event.target as HTMLInputElement).checked)"
        />
        Double day
      </label>
    </div>

    <p v-if="store.status === 'loading'" role="status" class="ink-soft py-8">Reading the sheet…</p>

    <section v-else-if="store.locked" aria-label="Logged runs">
      <p class="ink-soft text-sm">
        {{ store.loggedRows.length }} rows already logged for {{ store.date }}.
      </p>
      <ol>
        <li
          v-for="(row, i) in store.loggedRows"
          :key="i"
          class="rule flex flex-col gap-1 border-b py-3"
        >
          <span class="flex items-center gap-2">
            <img
              v-if="BOSSES.includes(row[1] as Boss)"
              :src="bossArt(row[1] as Boss)"
              alt=""
              class="size-8 object-cover"
            />
            <span v-else class="size-8" />
            <span class="font-bold">#{{ i + 1 }}</span>
            <span>
              {{ row[1] }} · stage {{ row[2] }} · {{ row[3] === 'TRUE' ? 'dropped' : 'no drop' }} ·
              {{ row[4] }} modules
              <template v-if="row[5]">· {{ row[5] }} {{ row[6] }}</template></span
            >
          </span>
          <span v-if="row[8]" class="ink-soft pl-12 text-sm">{{ row[8] }}</span>
        </li>
      </ol>
      <!-- Editing the sheet on a phone is painful, so the fix hint shows on larger screens only. -->
      <p class="ink-soft hidden py-3 text-sm sm:block">
        Fix mistakes directly in the
        <a :href="sheetUrl" target="_blank" rel="noopener" class="focus underline">sheet</a>.
      </p>
    </section>

    <template v-else>
      <RunCard
        v-for="(run, i) in store.activeRuns"
        :key="i"
        :run="run"
        :index="i"
        @defaults="store.setBossOrStage(i, $event)"
        @update="store.setRun(i, $event)"
      />
    </template>

    <p v-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
    <!-- A failed first read leaves no runs to show, so offer the way out. -->
    <button
      v-if="store.status === 'error' && !store.runs.length"
      type="button"
      class="focus press rule-ink paper min-h-11 self-start border px-4"
      @click="store.load()"
    >
      Try again
    </button>
    <SavedStamp v-for="saved in store.lastSaved" :key="saved.updatedRange"
      >Saved {{ saved.count }} rows to {{ saved.updatedRange }}.</SavedStamp
    >

    <div v-if="!store.locked && store.runs.length" class="savebar">
      <p v-if="store.missingGear" id="save-hint" class="ink-soft pb-2 text-center text-sm">
        Pick the gear for run {{ store.missingGear }} to save.
      </p>
      <button
        type="button"
        class="btn-save"
        :aria-describedby="store.missingGear ? 'save-hint' : undefined"
        :disabled="!store.canSave"
        @click="store.save()"
      >
        {{ store.status === 'saving' ? 'Saving…' : `Save ${store.dailyLimit} runs` }}
      </button>
    </div>
  </main>
</template>
