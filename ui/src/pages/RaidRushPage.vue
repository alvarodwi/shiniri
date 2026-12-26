<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import RaidBoss from '@/components/RaidBoss.vue'
import SeasonStepper from '@/components/SeasonStepper.vue'
import RushChart from '@/components/soloRaid/RushChart.vue'
import StickyNote from '@/components/StickyNote.vue'
import { elementArt } from '@/services/art/art'
import { propertyOf } from '@/services/bosses/bosses'
import {
  bestSeason,
  rushTotal,
  rushYear,
  rushYears,
  unknownWeakness,
  unreadableSeasons,
} from '@/services/soloRaid/rush'
import { frameTier, showRank } from '@/services/soloRaid/soloRaidRows'
import type { SoloRecord } from '@/services/soloRaid/soloRaidRows'
import { MONTHS, formatCount, formatLarge } from '@/services/stats/format'
import { useSoloRaidStore } from '@/stores/soloRaidStore'
import { WEAKNESSES } from '@/types/soloRaid'
import type { Weakness } from '@/types/soloRaid'
import { NOTE_COLORS, noteTilt } from '@/utils/sticker'

// Read-only: a year of Solo Raid from the rows the Solo tab loads. Opened first, it loads them itself.
// Not cachedSheetsApi (ADR 0018): the same read sets the season Solo's next save writes, so it stays live.
const store = useSoloRaidStore()
onMounted(() => {
  if (!store.records.length && store.status === 'idle') void store.load()
})

const emit = defineEmits<{ open: [season: number] }>()
// Solo's store holds the errors of its saves too. Only a failed read concerns this page.
const unread = computed(() => store.reread && !store.refused)

const byYear = computed(() => rushYears(store.records))
const years = computed(() => [...byYear.value.keys()])
const unreadable = computed(() => unreadableSeasons(store.records))
const picked = ref<number | null>(null)
const year = computed(() =>
  picked.value !== null && years.value.includes(picked.value)
    ? picked.value
    : rushYear(byYear.value),
)
const seasons = computed(() => (year.value === null ? [] : byYear.value.get(year.value)!))
const newestFirst = computed(() => [...seasons.value].reverse())
const unknown = computed(() => unknownWeakness(seasons.value))
const best = computed(() => bestSeason(seasons.value))
const rush = computed(() => rushTotal(seasons.value))
// Every weakness gets a line, so one not fought yet this year shows as a gap to fill.
const rushLines = computed(() =>
  WEAKNESSES.map((w) => ({ w, s: rush.value.best.find((s) => s.weakness.trim() === w) })),
)

const month = (at: string | null) => (at ? MONTHS[Number(at.slice(5, 7)) - 1] : '')
const isWeakness = (w: string): w is Weakness => (WEAKNESSES as readonly string[]).includes(w)
const subLine = (s: SoloRecord) =>
  [month(s.month), s.damage !== null && formatCount(s.damage)].filter(Boolean).join(' · ')
// Fixed per-year boss tilts and per-season tag colours (never random), so each step turns up its own.
const BOSS_TILT = [8, -7, 5]
const bossTilt = (y: number) => ({ rotate: `${BOSS_TILT[y % BOSS_TILT.length]}deg` })
const seasonTag = (n: number) => ({
  background: `var(--note-${NOTE_COLORS[n % NOTE_COLORS.length]})`,
  rotate: `${noteTilt(n) * 3}deg`,
})
</script>

<template>
  <div class="rush flex w-full max-w-xl flex-col px-4 pb-32">
    <p v-if="store.status === 'loading'" role="status" class="ink-soft py-8">Reading the sheet…</p>
    <div v-else-if="unread && !store.records.length" class="py-6">
      <p role="alert" class="text-accent-ink">{{ store.error }}</p>
      <button type="button" class="btn-tape focus mt-3 self-start" @click="store.load()">
        <span class="tape-emoji rotate-8" aria-hidden="true">🔄</span>Read the sheet again
      </button>
    </div>
    <p v-else-if="year === null" class="ink-soft py-8">
      No Solo Raid season logged from 2026 on yet.
    </p>
    <template v-else>
      <!-- A failed reload keeps the last read on screen, so say it is the last read. -->
      <div v-if="unread" class="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
        <p role="alert" class="text-accent-ink">
          Couldn't read the sheet again, so this is the last read. {{ store.error }}
        </p>
        <button type="button" class="btn-tape focus" @click="store.load()">
          <span class="tape-emoji rotate-8" aria-hidden="true">🔄</span>Retry
        </button>
      </div>
      <SeasonStepper
        class="mt-1"
        label="Year"
        :seasons="years"
        :season="year"
        @pick="picked = $event"
      >
        <span>{{ seasons.length }} {{ seasons.length === 1 ? 'season' : 'seasons' }}</span>
      </SeasonStepper>
      <p v-if="unreadable.length" role="alert" class="text-accent-ink py-3">
        {{ unreadable.length === 1 ? 'Season' : 'Seasons' }} {{ unreadable.join(', ') }}
        {{ unreadable.length === 1 ? 'has' : 'have' }} no readable month in column B of SoloRaid, so
        Rush leaves {{ unreadable.length === 1 ? 'it' : 'them' }} out. Fix it in the sheet, then
        reload.
      </p>

      <p v-if="unknown.length" role="alert" class="text-accent-ink py-3">
        {{ unknown.length === 1 ? 'Season' : 'Seasons' }} {{ unknown.join(', ') }}
        {{ unknown.length === 1 ? 'has' : 'have' }} an unknown weakness in SoloRaid, so the Raid
        Rush total leaves {{ unknown.length === 1 ? 'it' : 'them' }} out. Fix it in the sheet, then
        reload.
      </p>

      <!-- The year's headline: its best rank, the one number Rush is for (as Recap's count). -->
      <StickyNote
        :key="year"
        :index="0"
        class="best relative mt-7"
        aria-label="Best rank of the year"
      >
        <template v-if="best">
          <RaidBoss
            class="best-boss"
            :style="bossTilt(year)"
            :name="best.boss"
            :property="propertyOf(best.weakness)"
          />
          <div class="flex flex-wrap items-end gap-x-3 gap-y-2 pr-16">
            <p class="best-rank">{{ showRank(best.rank!) }}</p>
            <p class="font-hand pb-2 text-sm leading-snug">
              <span class="block">the year's best</span>
              <span class="block">season {{ best.season }}, {{ best.boss }}</span>
              <span class="block">tier {{ frameTier(best.rank!) }} frame</span>
            </p>
          </div>
        </template>
        <p v-else class="font-hand py-4 text-lg">no rank yet this year</p>
      </StickyNote>

      <StickyNote v-if="rush.total" :index="1" class="mt-5" aria-labelledby="rush-total">
        <p id="rush-total" class="field-label">Raid Rush total</p>
        <p class="rush-total mt-1">{{ formatLarge(rush.total) }}</p>
        <p class="ink-soft text-sm tabular-nums">{{ formatCount(rush.total) }}</p>
        <ul class="mt-3 flex flex-col gap-1.5 tabular-nums">
          <li v-for="{ w, s } in rushLines" :key="w" class="flex items-center gap-2">
            <img :src="elementArt(w)" :alt="w" class="size-5 shrink-0" />
            <template v-if="s">
              <span class="min-w-0 truncate"
                >{{ s.boss }} <span class="ink-soft text-sm">· season {{ s.season }}</span></span
              >
              <span class="ml-auto whitespace-nowrap">{{ formatLarge(s.damage!) }}</span>
            </template>
            <span v-else class="ink-soft text-sm italic">not fought this year</span>
          </li>
        </ul>
        <p class="ink-soft mt-3 text-sm">
          Raid Rush only counts that year's Solo Raid records. This adds your best total damage per
          weakness from {{ year }} seasons.
        </p>
      </StickyNote>

      <StickyNote :index="2" class="mt-5" aria-label="Rank chart">
        <RushChart :seasons="seasons" />
      </StickyNote>

      <!-- A contents page of the year, newest first; a line opens its season in Solo. -->
      <section class="pt-7" aria-labelledby="rush-seasons">
        <h3 id="rush-seasons" class="running-head text-center">
          <span aria-hidden="true">— </span>Seasons<span aria-hidden="true"> —</span>
        </h3>
        <ul class="mt-2 flex flex-col">
          <li v-for="s in newestFirst" :key="s.season">
            <button
              type="button"
              class="focus press grid w-full grid-cols-[2.5rem_1fr] items-center gap-3 py-2.5 text-left"
              @click="emit('open', s.season)"
            >
              <span
                class="count-sticker grid h-8 place-items-center text-sm font-semibold"
                :style="seasonTag(s.season)"
                ><span class="sr-only">Season </span>{{ s.season }}</span
              >
              <span class="min-w-0">
                <span class="season-line">
                  <span class="min-w-0 font-bold">{{ s.boss }}</span>
                  <span class="leader" aria-hidden="true" />
                  <span v-if="s.rank" class="whitespace-nowrap tabular-nums">{{
                    showRank(s.rank)
                  }}</span>
                  <span v-else class="ink-soft whitespace-nowrap italic">no rank yet</span>
                </span>
                <span class="ink-soft mt-0.5 flex items-center gap-1.5 text-sm italic tabular-nums">
                  <img
                    v-if="isWeakness(s.weakness)"
                    :src="elementArt(s.weakness)"
                    :alt="s.weakness"
                    class="size-4"
                  />{{ subLine(s) }}
                </span>
                <span class="sr-only">, open in Solo</span>
              </span>
            </button>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<style scoped>
.rush-total {
  font-family: 'Zen Old Mincho', Literata, serif;
  font-size: 3rem;
  line-height: 1;
  font-variant-numeric: tabular-nums lining-nums;
}
.best-rank {
  font-family: 'Zen Old Mincho', Literata, serif;
  font-size: clamp(4rem, 21vw, 6rem);
  line-height: 0.85;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums lining-nums;
}
/* The sticker may overhang the note but never the screen. */
.rush {
  overflow-x: clip;
}
/* The boss as a die-cut sticker overhanging the note's corner (Recap's colour-art keyline), kept
   inside the 16px gutter at its tilt and clear of the stepper above. */
.best-boss {
  position: absolute;
  top: -1.25rem;
  right: -10px;
  display: grid;
  place-items: center;
  width: 4.75rem;
  height: 4.75rem;
  pointer-events: none;
  font-family: 'Zen Old Mincho', Literata, serif;
  font-size: 2.5rem;
  filter: drop-shadow(1.5px 0 0 var(--keyline)) drop-shadow(-1.5px 0 0 var(--keyline))
    drop-shadow(0 1.5px 0 var(--keyline)) drop-shadow(0 -1.5px 0 var(--keyline))
    drop-shadow(0 3px 3px rgb(0 0 0 / 0.25));
}
/* A contents line: the leaders sit on the last line of a boss name that wraps (as Banners). */
.season-line {
  display: flex;
  align-items: last baseline;
  gap: 0.375rem;
  line-height: 1.35;
}
.leader {
  flex: 1;
  min-width: 1rem;
  border-bottom: 2px dotted var(--line);
  translate: 0 -0.3em;
}
/* The one moment: a new year's headline is pressed on at its tilt. */
.best {
  animation: press 320ms cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes press {
  from {
    opacity: 0;
    transform: translateY(14px) scale(0.96);
  }
}
@media (prefers-reduced-motion: reduce) {
  .best {
    animation: none;
  }
}
</style>
