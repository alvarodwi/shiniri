<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'

import DayTotal from '@/components/anomaly/DayTotal.vue'
import ModuleRock from '@/components/anomaly/ModuleRock.vue'
import RunCard from '@/components/anomaly/RunCard.vue'
import DayNote from '@/components/DayNote.vue'
import GearPreview from '@/components/gear/GearPreview.vue'
import SaveButton from '@/components/SaveButton.vue'
import ScreenshotDialog from '@/components/ScreenshotDialog.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { ANOMALY_TAB } from '@/config/sheets'
import { isRunComplete, toRow } from '@/services/anomaly/anomalyRows'
import { readScreenshot } from '@/services/anomaly/readScreenshot'
import { TEMPLATES } from '@/services/anomaly/readTemplates'
import { bossArt } from '@/services/art/art'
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
  () => store.openDay(),
)

// The rows a save would write, so the preview totals exactly what lands in the sheet.
const draftRows = computed(() => store.activeRuns.map((run) => toRow(store.date, run)))
const gearToPick = computed(() => store.activeRuns.filter((r) => !isRunComplete(r)).length)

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

const forDate = computed(() =>
  store.date
    ? ` for ${new Date(`${store.date}T00:00:00`).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })}`
    : '',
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

    <!-- Closed while it saves: the form starts over once the write lands. -->
    <StickyNote
      :index="0"
      class="mt-5 flex flex-col gap-2"
      aria-label="Day"
      :inert="store.status === 'saving'"
    >
      <label for="anomaly-date" class="field-label pt-1">Date</label>
      <input id="anomaly-date" v-model="store.date" type="date" class="input-line w-full" />
      <DayNote
        v-model:date="store.date"
        form="anomaly"
        :dirty="store.isDirty"
        :saving="store.status === 'saving'"
      />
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
      <!-- Why a save was refused, or that the day couldn't be read again. -->
      <div v-if="store.error">
        <p role="alert" class="text-accent-ink">{{ store.error }}</p>
        <button
          v-if="store.reread"
          type="button"
          class="btn-tape focus mt-3"
          @click="store.openDay()"
        >
          Read the sheet again
        </button>
      </div>
      <!-- A cleared date has no next day. -->
      <button v-if="store.date" type="button" class="btn-tape focus self-start" @click="nextDay">
        <span class="tape-emoji rotate-8" aria-hidden="true">📅</span>Log the next day
      </button>
      <DayTotal :rows="store.loggedRows" :index="1" />
      <!-- One row per logged run, laid out like the rounds on the game's Total Reward screen. -->
      <StickyNote :index="2" tag="ol" class="flex flex-col gap-6 py-6">
        <li v-for="(row, i) in store.loggedRows" :key="i" class="flex items-center gap-3">
          <span class="flex w-8 shrink-0 flex-col items-center leading-none">
            <span class="font-display text-3xl leading-none font-semibold tabular-nums">{{
              i + 1
            }}</span>
            <span class="pt-1 text-xs">Run</span>
          </span>
          <span class="rule-ink flex min-h-16 min-w-0 flex-1 items-center gap-2.5 border-l pl-3">
            <ModuleRock :count="Number(row[4]) || 0" :index="i + 3" class="size-12" />
            <span v-if="row[5]" class="w-16 shrink-0">
              <GearPreview
                :manufacturer="row[6] as Manufacturer"
                :class-type="row[5] as ClassType"
                :slot-type="row[7] as Slot"
              />
            </span>
            <span class="ml-1.5 flex min-w-0 flex-1 flex-col text-sm leading-snug">
              <span class="font-semibold break-words">{{ row[1] }}</span>
              <span class="tabular-nums">Stage {{ row[2] }}</span>
              <span v-if="row[3] !== 'TRUE'">No drop</span>
              <span v-if="row[8]" class="break-words italic">{{ row[8] }}</span>
            </span>
            <!-- Beside a gear tile a phone has no room for both the art and "Container" on one line. -->
            <img
              v-if="BOSSES.includes(row[1] as Boss)"
              :src="bossArt(row[1] as Boss)"
              alt=""
              class="sticker size-9 shrink-0 object-contain"
              :class="row[5] && 'max-sm:hidden'"
              :style="stickerStyle(i)"
            />
          </span>
        </li>
      </StickyNote>
      <!-- Editing the sheet on a phone is painful, so the link shows on larger screens only. -->
      <a
        :href="sheetUrl"
        target="_blank"
        rel="noopener"
        class="focus ink-soft hidden text-sm underline underline-offset-3 sm:inline"
        >Open the sheet</a
      >
    </section>

    <div v-else class="flex flex-col gap-5 pt-6" :inert="store.status === 'saving'">
      <RunCard
        v-for="(run, i) in store.activeRuns"
        :key="i"
        :run="run"
        :index="i"
        :touched="store.touched[i] ?? false"
        @defaults="store.setBossOrStage(i, $event)"
        @update="store.setRun(i, $event)"
      />
      <DayTotal
        v-if="store.runs.length"
        :rows="draftRows"
        :index="store.dailyLimit + 1"
        :missing="gearToPick"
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
        :read="() => store.openDay()"
        :reason="store.date ? '' : 'Pick a date to save.'"
        :hint="store.missingGear ? `Pick the gear for run ${store.missingGear} ›` : ''"
        @hint="goToRun(store.missingGear)"
        >{{ `Save ${store.dailyLimit} runs${forDate}` }}</SaveButton
      >
    </div>
  </main>
</template>
