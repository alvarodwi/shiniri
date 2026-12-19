<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'

import RunCard from '@/components/anomaly/RunCard.vue'
import { bossArt, rockArt } from '@/components/gear/art'
import GearPreview from '@/components/gear/GearPreview.vue'
import SaveButton from '@/components/SaveButton.vue'
import ScreenshotDialog from '@/components/ScreenshotDialog.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { ANOMALY_TAB } from '@/config/sheets'
import { readScreenshot } from '@/services/anomaly/readScreenshot'
import { TEMPLATES } from '@/services/anomaly/readTemplates'
import { useAnomalyStore } from '@/stores/anomalyStore'
import { BOSSES } from '@/types/anomaly'
import type { Boss } from '@/types/anomaly'
import type { ClassType, Manufacturer, Slot } from '@/types/gear'
import { stickerStyle } from '@/utils/sticker'

const store = useAnomalyStore()
const screenshot = ref<{ open: () => void } | null>(null)
const sheetUrl = `https://docs.google.com/spreadsheets/d/${ANOMALY_TAB.spreadsheetId}/edit`

onMounted(() => store.load())
watch(
  () => store.date,
  // Clearing the date input yields '', which matches no day.
  (d) => d && store.readDay().catch((e) => (store.error = (e as Error).message)),
)

// What the day yielded: gear pieces (column F is set only for gear drops) and modules.
// A Kraken-only day has no gear, so it leads with modules alone.
const haul = computed(() => {
  const rows = store.loggedRows
  const gears = rows.filter((r) => r[5]).length
  const modules = rows.reduce((n, r) => n + (Number(r[4]) || 0), 0)
  const mods = `${modules} ${modules === 1 ? 'module' : 'modules'}`
  return gears ? `${gears} ${gears === 1 ? 'gear' : 'gears'} · ${mods}` : mods
})

const savedLabel = (s: { updatedRange: string; count: number }) =>
  s.updatedRange.startsWith("'Gear'")
    ? `${s.count} gear ${s.count === 1 ? 'piece' : 'pieces'}`
    : `${s.count} ${s.count === 1 ? 'run' : 'runs'}`

// A day is saved once, so the way on from a logged day is the next one.
const nextDay = () => {
  const d = new Date(`${store.date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  store.date = d.toISOString().slice(0, 10)
}

const prettyDate = computed(() =>
  new Date(`${store.date}T00:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }),
)

// 'nearest' scrolls only when the target is off screen; the cards' scroll-mb keeps it clear of the save bar.
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const ease = () => ({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }) as const
const goToRun = (n: number) => document.getElementById(`run-${n}`)?.scrollIntoView(ease())

// A pick that finishes a run eases the next run still needing gear into view, after a beat so the
// pick is seen.
watch(
  () => store.missingGear,
  (n, was) => {
    if (n > was && was > 0)
      setTimeout(
        () => document.getElementById(`run-${n}`)?.scrollIntoView(ease()),
        calm() ? 0 : 700,
      )
  },
)

// The form resets on save, so the confirmation sits at the top and is brought into view.
const savedNote = ref<InstanceType<typeof StickyNote> | null>(null)
watch(
  () => store.lastSaved[0]?.updatedRange,
  async (r) => {
    if (!r) return
    await nextTick()
    setTimeout(() => savedNote.value?.$el.scrollIntoView(ease()), calm() ? 0 : 700)
  },
)
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-32">
    <header class="flex flex-col gap-1 pt-4">
      <p class="running-head flex justify-between tabular-nums">
        <span>Journal</span>
      </p>
      <h2 class="page-title text-center">Anomaly</h2>
    </header>

    <!-- The last save, as a pencilled apricot note; the key replays the stick-on per save. -->
    <StickyNote
      v-if="store.lastSaved.length"
      ref="savedNote"
      :key="store.lastSaved[0]!.updatedRange"
      color="apricot"
      remark
      role="status"
      class="stick-on font-hand mt-5 self-start text-sm"
    >
      <p v-for="saved in store.lastSaved" :key="saved.updatedRange" class="pt-1">
        Saved {{ savedLabel(saved) }}.
        <span class="ink-soft hidden text-xs sm:inline">{{ saved.updatedRange }}</span>
      </p>
    </StickyNote>

    <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Day">
      <label for="anomaly-date" class="field-label pt-1">Date</label>
      <input id="anomaly-date" v-model="store.date" type="date" class="input-line w-full" />
      <TapGroup
        v-if="!store.locked"
        label="Double day"
        :options="[{ value: 'double', label: 'Double day' }]"
        :selected="store.doubleDay ? ['double'] : []"
        @pick="store.setDoubleDay(!store.doubleDay)"
      />
      <button
        v-if="!store.locked && store.runs.length"
        type="button"
        class="btn-tape focus self-start"
        @click="screenshot?.open()"
      >
        <span class="tape-emoji rotate-8" aria-hidden="true">📸</span>Read a screenshot
      </button>
    </StickyNote>
    <ScreenshotDialog
      ref="screenshot"
      :reader="(img) => readScreenshot(img, TEMPLATES)"
      screen="Total Reward"
      fills="Fills module counts and double day. Check them before saving."
      @read="store.applyScreenshot"
    />

    <p v-if="store.status === 'loading'" role="status" class="ink-soft py-8">Reading the sheet…</p>

    <section v-else-if="store.locked" aria-label="Logged runs" class="flex flex-col gap-5 pt-6">
      <button type="button" class="btn-tape focus self-start" @click="nextDay">
        <span class="tape-emoji rotate-8" aria-hidden="true">📅</span>Log the next day
      </button>
      <p class="ink text-sm font-semibold tabular-nums">{{ haul }}</p>
      <ol class="flex flex-col gap-5">
        <StickyNote
          v-for="(row, i) in store.loggedRows"
          :key="i"
          :index="i + 1"
          tag="li"
          class="flex items-center gap-3 py-4"
        >
          <img
            v-if="BOSSES.includes(row[1] as Boss)"
            :src="bossArt(row[1] as Boss)"
            alt=""
            class="sticker size-16 shrink-0 object-contain"
            :style="stickerStyle(i)"
          />
          <span v-else class="size-16 shrink-0" />
          <span class="flex min-w-0 flex-1 flex-col gap-1">
            <span class="flex items-baseline gap-2">
              <span class="font-display text-xl tabular-nums">#{{ i + 1 }}</span>
              <span class="font-semibold break-words">{{ row[1] }}</span>
            </span>
            <span class="text-sm tabular-nums">Stage {{ row[2] }}</span>
            <span
              class="rule-ink w-fit rounded-[3px] border px-2 py-0.5 text-xs font-semibold"
              :class="row[3] === 'TRUE' && 'tap-pick'"
            >
              {{ row[3] === 'TRUE' ? 'Dropped' : 'No drop' }}
            </span>
            <span v-if="row[8]" class="text-sm italic">{{ row[8] }}</span>
          </span>
          <span v-if="row[5]" class="w-20 shrink-0">
            <GearPreview
              :manufacturer="row[6] as Manufacturer"
              :class-type="row[5] as ClassType"
              :slot-type="row[7] as Slot"
            />
          </span>
          <!-- Rock sticker with the module count as a badge; dimmed at zero. -->
          <span
            class="relative size-12 shrink-0"
            :class="row[4] === '0' && 'opacity-40'"
            :title="`${row[4]} modules`"
          >
            <img
              :src="rockArt"
              alt=""
              class="sticker size-full object-contain"
              :style="stickerStyle(i + 3)"
            />
            <span
              v-if="row[4] !== '0'"
              aria-hidden="true"
              class="tap-pick absolute -right-1 -bottom-1 min-w-5 rounded-[3px] border px-1 text-center text-xs font-semibold tabular-nums"
              >×{{ row[4] }}</span
            >
            <span class="sr-only">{{ row[4] }} modules</span>
          </span>
        </StickyNote>
      </ol>
      <!-- Editing the sheet on a phone is painful, so the link shows on larger screens only. -->
      <a
        :href="sheetUrl"
        target="_blank"
        rel="noopener"
        class="focus ink-soft hidden text-sm underline underline-offset-3 sm:inline"
        >Open the sheet</a
      >
    </section>

    <div v-else class="flex flex-col gap-5 pt-6">
      <RunCard
        v-for="(run, i) in store.activeRuns"
        :key="i"
        :run="run"
        :index="i"
        :touched="store.touched[i] ?? false"
        @defaults="store.setBossOrStage(i, $event)"
        @update="store.setRun(i, $event)"
      />
    </div>

    <p v-if="store.error && !store.runs.length" role="alert" class="text-accent-ink py-3">
      {{ store.error }}
    </p>
    <!-- A failed first read leaves no runs to show, so offer the way out. -->
    <button
      v-if="store.status === 'error' && !store.runs.length"
      type="button"
      class="btn-line paper self-start"
      @click="store.load()"
    >
      Try again
    </button>
    <div v-if="!store.locked && store.runs.length" class="savebar">
      <SaveButton
        :store="store"
        :hint="store.missingGear ? `Pick the gear for run ${store.missingGear} ›` : ''"
        @hint="goToRun(store.missingGear)"
        >{{ `Save ${store.dailyLimit} runs for ${prettyDate}` }}</SaveButton
      >
    </div>
  </main>
</template>
