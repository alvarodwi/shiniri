<script setup lang="ts">
import { onMounted, watch } from 'vue'

import RunCard from '@/components/anomaly/RunCard.vue'
import { bossArt, rockArt } from '@/components/gear/art'
import GearPreview from '@/components/gear/GearPreview.vue'
import SavedStamp from '@/components/SavedStamp.vue'
import { ANOMALY_TAB } from '@/config/sheets'
import { useAnomalyStore } from '@/stores/anomalyStore'
import { BOSSES } from '@/types/anomaly'
import type { Boss } from '@/types/anomaly'
import type { ClassType, Manufacturer, Slot } from '@/types/gear'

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
    <div class="flex flex-wrap items-center gap-3 pt-4">
      <h2 class="page-title">Anomaly</h2>
      <input v-model="store.date" type="date" aria-label="Date" class="input-line" />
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

    <section v-else-if="store.locked" aria-label="Logged runs" class="flex flex-col gap-5 pt-5">
      <p class="ink-soft text-sm tabular-nums">
        <span class="ink font-semibold">{{ store.loggedRows.length }} runs</span> logged for
        {{ store.date }} · {{ store.loggedRows.filter((r) => r[3] === 'TRUE').length }} dropped
      </p>
      <ol class="flex flex-col gap-3">
        <li
          v-for="(row, i) in store.loggedRows"
          :key="i"
          class="rule flex items-center gap-3 border px-3 py-4"
        >
          <img
            v-if="BOSSES.includes(row[1] as Boss)"
            :src="bossArt(row[1] as Boss)"
            alt=""
            class="rule size-16 shrink-0 border object-cover"
          />
          <span v-else class="size-16 shrink-0" />
          <span class="flex min-w-0 flex-1 flex-col gap-1">
            <span class="flex items-baseline gap-2">
              <span class="font-shop text-xl tabular-nums">#{{ i + 1 }}</span>
              <span class="truncate font-semibold">{{ row[1] }}</span>
            </span>
            <span class="ink-soft text-sm tabular-nums">Stage {{ row[2] }}</span>
            <span
              class="w-fit border px-2 py-0.5 text-xs font-semibold"
              :class="row[3] === 'TRUE' ? 'tap-pick' : 'rule ink-soft'"
            >
              {{ row[3] === 'TRUE' ? 'Dropped' : 'No drop' }}
            </span>
            <span v-if="row[8]" class="text-sm">{{ row[8] }}</span>
          </span>
          <span v-if="row[5]" class="w-20 shrink-0">
            <GearPreview
              :manufacturer="row[6] as Manufacturer"
              :class-type="row[5] as ClassType"
              :slot-type="row[7] as Slot"
            />
          </span>
          <!-- Rock icon with the module count as a badge; dimmed at zero. -->
          <span
            class="relative size-12 shrink-0"
            :class="row[4] === '0' && 'opacity-40'"
            :title="`${row[4]} modules`"
          >
            <img :src="rockArt" alt="" class="size-full object-contain" />
            <span
              aria-hidden="true"
              class="tap-on absolute -right-1 -bottom-1 min-w-5 border px-1 text-center text-xs font-semibold tabular-nums"
              >×{{ row[4] }}</span
            >
            <span class="sr-only">{{ row[4] }} modules</span>
          </span>
        </li>
      </ol>
      <!-- Editing the sheet on a phone is painful, so the fix hint shows on larger screens only. -->
      <p class="ink-soft hidden text-sm sm:block">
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
      class="btn-line paper self-start"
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
