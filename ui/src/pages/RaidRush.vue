<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { elementArt } from '@/components/gear/art'
import SeasonStepper from '@/components/SeasonStepper.vue'
import RushChart from '@/components/soloRaid/RushChart.vue'
import StickyNote from '@/components/StickyNote.vue'
import { rushYear, rushYears } from '@/services/soloRaid/rush'
import { MONTHS } from '@/services/stats/format'
import { cellGameDay } from '@/services/stats/rules'
import { useSoloRaidStore } from '@/stores/soloRaidStore'
import { WEAKNESSES } from '@/types/soloRaid'
import type { Weakness } from '@/types/soloRaid'
import { gameDay } from '@/utils/gameDay'

// Read-only: a year of Solo Raid from the rows the Solo tab loads. Opened first, it loads them itself.
// Not cachedSheetsApi (ADR 0018): the same read sets the season Solo's next save writes, so it stays live.
const store = useSoloRaidStore()
onMounted(() => {
  if (!store.records.length && store.status === 'idle') store.load()
})

const byYear = computed(() => rushYears(store.records))
const years = computed(() => [...byYear.value.keys()])
const picked = ref<number | null>(null)
const year = computed(() =>
  picked.value !== null && years.value.includes(picked.value)
    ? picked.value
    : rushYear(years.value, gameDay()),
)
const seasons = computed(() => (year.value === null ? [] : byYear.value.get(year.value)!))
const newestFirst = computed(() => [...seasons.value].reverse())

const month = (date: string) => {
  const day = cellGameDay(date)
  return day ? MONTHS[Number(day.slice(5, 7)) - 1] : ''
}
const isWeakness = (w: string): w is Weakness => (WEAKNESSES as readonly string[]).includes(w)
// A raw sheet number (unformatted cell, or mock data) gets separators like the formatted ones.
const withSeparators = (s: string) => (/^\d+$/.test(s) ? Number(s).toLocaleString('en-US') : s)
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-32">
    <p v-if="store.status === 'loading'" role="status" class="ink-soft py-8">Reading the sheet…</p>
    <div v-else-if="store.status === 'error' && !store.records.length" class="py-6">
      <p role="alert" class="text-accent-ink">{{ store.error }}</p>
      <button type="button" class="focus press mt-2 underline" @click="store.load()">
        Read the sheet again
      </button>
    </div>
    <p v-else-if="year === null" class="ink-soft py-8">
      No Solo Raid season logged from 2026 on yet.
    </p>
    <template v-else>
      <SeasonStepper
        class="mt-1"
        label="Year"
        :seasons="years"
        :season="year"
        @pick="picked = $event"
      >
        <span>{{ seasons.length }} {{ seasons.length === 1 ? 'season' : 'seasons' }}</span>
      </SeasonStepper>

      <StickyNote :index="0" class="mt-5" aria-label="Rank chart">
        <RushChart :seasons="seasons" />
      </StickyNote>

      <StickyNote :index="1" class="mt-5" aria-label="Seasons">
        <!-- Six columns must fit a phone: weakness as its icon, and smaller type below sm. -->
        <table class="w-full text-xs tabular-nums sm:text-sm">
          <thead>
            <tr class="field-label text-left">
              <th scope="col" class="py-1 pr-2 font-normal">Season</th>
              <th scope="col" class="py-1 pr-2 font-normal">Month</th>
              <th scope="col" class="py-1 pr-2 font-normal">Boss</th>
              <th scope="col" class="py-1 pr-2 font-normal">
                <span class="sr-only">Weakness</span>
              </th>
              <th scope="col" class="py-1 pr-2 text-right font-normal">Damage</th>
              <th scope="col" class="py-1 text-right font-normal">Rank</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in newestFirst" :key="s.season">
              <th scope="row" class="py-1 pr-2 text-left font-normal">{{ s.season }}</th>
              <td class="py-1 pr-2">{{ month(s.date) }}</td>
              <td class="py-1 pr-2">{{ s.boss }}</td>
              <td class="py-1 pr-2">
                <img
                  v-if="isWeakness(s.weakness)"
                  :src="elementArt(s.weakness)"
                  :alt="s.weakness"
                  :title="s.weakness"
                  class="size-5"
                /><template v-else>{{ s.weakness }}</template>
              </td>
              <td class="py-1 pr-2 text-right whitespace-nowrap">{{ withSeparators(s.damage) }}</td>
              <td class="py-1 text-right whitespace-nowrap">{{ s.rank || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </StickyNote>
    </template>
  </main>
</template>
