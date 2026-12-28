<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import CountInput from '@/components/outpost/CountInput.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { caseArt } from '@/services/art/art'
import { isDay, nextMilestone, simGoal, simPace } from '@/services/outpost/levelUpSim'
import {
  CURRENCY,
  LABEL,
  MAX_LEVEL,
  MAX_STOCK,
  MODES,
  RESOURCES,
  mapResources,
  readLocal,
  saveLocal,
  settle,
  toLevel,
  type Counts,
  type Latest,
  type Mode,
  type Rates,
} from '@/services/outpost/outpost'
import { addDays } from '@/services/stats/rules'
import { useLevelStore } from '@/stores/levelStore'
import { stickerStyle } from '@/utils/sticker'
import { useToday } from '@/utils/today'

const props = defineProps<{
  latest: Latest
  costs: Map<number, Rates>
  // Outpost rates at the chosen level; without them the boxes count as nothing.
  rates: Rates | undefined
  counts: Counts
}>()

const GOAL_KEY = 'shiniri.outpost.goal'

// Typed values win over the snapshot, and none of it is logged.
const synchro = ref<number | null>(props.latest.synchroLevel)
const hand = ref<Rates>(mapResources((r) => props.latest.stock?.have[r] ?? 0))
// The next milestone above where you stand, unless you typed one.
const goal = ref<number | null>(
  toLevel(Number(readLocal(GOAL_KEY))) ?? nextMilestone(synchro.value),
)
watch(goal, (g) => saveLocal(GOAL_KEY, g))
// Owned by the page, shared with the Total on Resource gen.
const mode = defineModel<Mode>('mode', { required: true })

// The Goal note: what the goal needs against what you'd have, and how far spending it all goes.
const sim = computed(() =>
  synchro.value === null
    ? null
    : simGoal({
        costs: props.costs,
        rates: props.rates,
        counts: props.counts,
        hand: hand.value,
        mode: mode.value,
        synchro: synchro.value,
        goal: goal.value,
      }),
)
// Open the editable section from the start when the page has nothing to go on.
const startOpen = props.latest.synchroLevel === null || props.latest.stock === null

// The level-up pace, from the milestones the Level tab logs, so a save there moves it at once.
const levelLog = useLevelStore()
const today = useToday()
// The lookup row keeps the one value entered last, a level or a date; the note works out the other.
const LOOKUP_KEY = 'shiniri.outpost.paceLookup'
const inAMonth = () => addDays(today.value, 30)
const lookup = ref<number | string | null>(
  (() => {
    const stored = readLocal(LOOKUP_KEY)
    return typeof stored === 'number' || isDay(stored, today.value) ? stored : inAMonth()
  })(),
)
function lookUp(value: number | string | null) {
  lookup.value = value
  saveLocal(LOOKUP_KEY, value)
}
// Once the log reaches the level there is nothing left to look up. The log can load after this note.
watch(
  () => levelLog.history.at(-1)?.level,
  (last) => {
    if (last !== undefined && typeof lookup.value === 'number' && lookup.value <= last)
      lookup.value = inAMonth()
  },
  { immediate: true },
)
// The Pace note, and the goal note's date line.
const paceNote = computed(() =>
  synchro.value === null
    ? null
    : simPace({
        history: levelLog.history,
        today: today.value,
        synchro: synchro.value,
        goal: goal.value,
        lookup: lookup.value,
      }),
)

const n = (x: number) => Math.floor(x).toLocaleString('en-US')
</script>

<template>
  <div class="flex flex-col gap-6">
    <StickyNote :index="0" class="flex flex-col gap-1 text-sm" aria-label="Goal">
      <label for="sim-goal" class="field-label pt-1">Goal level</label>
      <input
        id="sim-goal"
        :value="goal ?? ''"
        type="number"
        inputmode="numeric"
        min="1"
        :max="MAX_LEVEL"
        step="1"
        class="input-line w-full"
        @input="goal = toLevel(($event.target as HTMLInputElement).valueAsNumber)"
        @change="settle($event.target as HTMLInputElement, goal)"
      />
      <span v-if="synchro !== null">You're at synchro level {{ synchro }}.</span>
      <p v-else class="text-accent-ink">
        No synchro level logged in Profile. Type one under Edit what you have.
      </p>
      <span class="field-label pt-3">Resources to use</span>
      <TapGroup
        label="Resources to use"
        variant="box"
        :options="MODES"
        :selected="mode"
        @pick="mode = $event as Mode"
      />
      <p v-if="!rates" class="text-accent-ink">
        No outpost rates, so boxes and funds count as nothing and 1H box counts stay hidden. Set the
        outpost level on Resource gen.
      </p>
    </StickyNote>

    <!-- One answer, led by the goal: what is missing and the 1H boxes that cover it; the working folds away. -->
    <StickyNote v-if="sim" :index="1" class="flex flex-col gap-3 text-sm" aria-label="Goal">
      <p v-if="sim.state === 'noGoal'" class="pt-1">Type a goal level above.</p>
      <p v-else-if="sim.state === 'reached'" class="pt-1">Already at level {{ synchro }}.</p>
      <p v-else-if="sim.state === 'unpriced'" role="alert" class="text-accent-ink pt-1">
        The level table has no cost row for every level before {{ goal }}, so the total can't be
        worked out.
      </p>
      <!-- The goal at chapter-title scale; a shortfall gets the proofreader's wavy ink underline (as Equip's "unlogged"). -->
      <h3 v-else class="flex flex-col gap-1.5 pt-1">
        <span class="font-display flex items-baseline gap-2 leading-none font-semibold">
          <span class="text-2xl">Level</span>
          <span class="text-5xl tabular-nums">{{ goal }}</span>
          <!-- An emoji is a die-cut sticker like the art: keyline from its own glyph, fixed tilt. -->
          <span
            class="sticker ms-auto inline-block text-4xl leading-none"
            :style="stickerStyle(3)"
            aria-hidden="true"
            >🎯</span
          >
        </span>
        <span
          class="text-lg font-bold"
          :class="
            sim.short.length > 0 &&
            'underline decoration-wavy decoration-[1.5px] underline-offset-[5px]'
          "
          aria-live="polite"
          >{{ sim.verdict }}</span
        >
      </h3>
      <!-- When the goal lands and how far what you have goes, so the head reads goal, verdict, date, reach. -->
      <p class="-mt-1 flex flex-col" aria-live="polite">
        <span v-if="paceNote?.goalLine">{{ paceNote.goalLine }}</span>
        <span>{{ sim.reach.where }}</span>
        <span>{{ sim.reach.why }}</span>
      </p>
      <template v-if="sim.state === 'ready'">
        <div v-for="(t, i) in sim.short" :key="t.r" class="flex flex-col gap-1">
          <p class="flex items-center justify-between gap-3 tabular-nums">
            <CurrencyLabel :currency="CURRENCY[t.r]">{{ LABEL[t.r] }}</CurrencyLabel>
            <span class="text-base font-semibold">{{ n(-t.gap) }}</span>
          </p>
          <p v-if="t.boxText !== null" class="flex items-center gap-3 ps-1 pt-1 tabular-nums">
            <img
              :src="caseArt(t.r)"
              alt=""
              class="sticker size-6 shrink-0 object-contain"
              :style="stickerStyle(i + 1)"
            />
            <span>{{ t.boxText }}</span>
          </p>
        </div>
        <p v-if="sim.covered" class="ink-soft">
          {{ sim.covered }}
        </p>
        <details class="fold">
          <summary class="focus flex min-h-11 cursor-pointer items-center gap-2">
            <span class="field-label">Show the working</span>
            <span class="fold-caret i-ph-caret-down-bold ml-auto" aria-hidden="true" />
          </summary>
          <table class="w-full text-xs tabular-nums">
            <thead>
              <tr class="field-label text-left">
                <th scope="col"><span class="sr-only">Resource</span></th>
                <th scope="col" class="text-right font-normal">Need</th>
                <th scope="col" class="text-right font-normal">In hand</th>
                <th v-if="mode !== 'hand'" scope="col" class="text-right font-normal">Boxes</th>
                <th v-if="mode === 'funds'" scope="col" class="text-right font-normal">Funds</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="t in sim.rows" :key="t.r">
                <th scope="row" class="py-1 text-left font-normal">{{ LABEL[t.r] }}</th>
                <td class="py-1 text-right">{{ n(t.need) }}</td>
                <td class="py-1 text-right">{{ n(t.hand) }}</td>
                <td v-if="mode !== 'hand'" class="py-1 text-right">{{ n(t.boxes) }}</td>
                <td v-if="mode === 'funds'" class="py-1 text-right">{{ n(t.funds) }}</td>
              </tr>
            </tbody>
          </table>
        </details>
      </template>
    </StickyNote>

    <!-- Time, from the level log: the pace leads, where you stand against it is the verdict, then what it
         counts from, then the levels ahead as a timetable whose last row answers for any level or date. -->
    <StickyNote
      v-if="synchro !== null"
      :index="2"
      class="flex flex-col gap-3 text-sm tabular-nums"
      aria-label="Pace"
    >
      <template v-if="levelLog.status === 'loading'">
        <span class="field-label pt-1">Pace</span>
        <p role="status" class="font-hand">Reading the level log…</p>
      </template>
      <template v-else-if="levelLog.status === 'error'">
        <span class="field-label pt-1">Pace</span>
        <p role="alert">
          {{ levelLog.reread ? "Couldn't read the level log" : 'The last level was not saved' }}:
          {{ levelLog.error }}
        </p>
        <button
          v-if="levelLog.reread"
          type="button"
          class="btn-tape focus self-start"
          @click="levelLog.load()"
        >
          Read the sheet again
        </button>
      </template>
      <template v-else-if="!paceNote">
        <span class="field-label pt-1">Pace</span>
        <p>Log two level-ups to see a pace.</p>
      </template>
      <template v-else>
        <!-- Set as the goal note's head: the pace at chapter-title scale, then the verdict. -->
        <h3 class="flex flex-col gap-1.5 pt-1">
          <span class="font-display flex items-baseline gap-2 leading-none font-semibold">
            <span class="text-5xl">{{ paceNote.perLevel }}</span>
            <span class="text-2xl">days a level</span>
            <!-- An emoji is a die-cut sticker like the art: keyline from its own glyph, fixed tilt. -->
            <span
              class="sticker ms-auto inline-block text-4xl leading-none"
              :style="stickerStyle(4)"
              aria-hidden="true"
              >⏳</span
            >
          </span>
          <span
            class="text-lg font-bold"
            :class="
              paceNote.behind &&
              'underline decoration-wavy decoration-[1.5px] underline-offset-[5px]'
            "
            aria-live="polite"
            >{{ paceNote.verdict }}</span
          >
        </h3>
        <p class="-mt-1 flex flex-col">
          <span>{{ paceNote.lastLine }}</span>
          <span>{{ paceNote.stepLine }}</span>
        </p>
        <table class="w-full">
          <thead>
            <tr class="field-label">
              <th scope="col" class="pe-2 text-right font-normal">
                <span aria-hidden="true">+</span><span class="sr-only">Levels ahead</span>
              </th>
              <th scope="col" class="px-2 text-left font-normal">Level</th>
              <th scope="col" class="px-2 text-left font-normal">Date</th>
              <th scope="col" class="text-right font-normal">
                Days<span class="sr-only"> from today</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in paceNote.rows" :key="row.level">
              <td class="ink-soft py-1 pe-2 text-right">{{ row.plus }}</td>
              <th scope="row" class="px-2 py-1 text-left font-semibold">{{ row.level }}</th>
              <td class="px-2 py-1 whitespace-nowrap">{{ row.date }}</td>
              <td class="py-1 text-right">{{ row.days }}</td>
            </tr>
            <!-- The gap sets the lookup row apart from the list. -->
            <tr class="[&>*]:!pt-4">
              <td class="ink-soft py-1 pe-2 text-right" aria-hidden="true">#</td>
              <td class="py-1 pe-2">
                <label>
                  <span class="sr-only">Level to look up</span>
                  <input
                    :value="paceNote.lookup.level ?? ''"
                    type="number"
                    inputmode="numeric"
                    :min="paceNote.lookup.minLevel"
                    :max="paceNote.lookup.maxLevel"
                    step="1"
                    class="input-line w-full min-w-16"
                    @input="lookUp(toLevel(($event.target as HTMLInputElement).valueAsNumber))"
                    @change="settle($event.target as HTMLInputElement, paceNote.lookup.level)"
                  />
                </label>
              </td>
              <td class="py-1 pe-2">
                <label>
                  <span class="sr-only">Date to look up</span>
                  <input
                    :value="paceNote.lookup.date ?? ''"
                    type="date"
                    :min="today"
                    :max="paceNote.lookup.maxDate"
                    class="input-line w-full"
                    @input="lookUp(($event.target as HTMLInputElement).value || null)"
                  />
                </label>
              </td>
              <td class="py-1 text-right" aria-live="polite">{{ paceNote.lookup.days }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="paceNote.lookup.rangeLine" class="ink-soft">{{ paceNote.lookup.rangeLine }}</p>
      </template>
    </StickyNote>

    <StickyNote :index="3" tag="details" :open="startOpen" class="fold text-sm">
      <summary class="focus flex min-h-11 cursor-pointer items-center gap-2 pt-1">
        <span class="field-label">Edit what you have</span>
        <span class="text-xs">
          {{
            latest.stock
              ? `Profile snapshot, ${latest.stock.date}`
              : 'No snapshot has all three currencies'
          }}
        </span>
        <span class="fold-caret i-ph-caret-down-bold ml-auto" aria-hidden="true" />
      </summary>
      <div class="flex flex-col gap-3 pt-2">
        <label class="flex flex-col gap-1">
          <span class="field-label">Synchro level</span>
          <input
            :value="synchro ?? ''"
            type="number"
            inputmode="numeric"
            min="1"
            :max="MAX_LEVEL"
            step="1"
            class="input-line w-full"
            @input="synchro = toLevel(($event.target as HTMLInputElement).valueAsNumber)"
            @change="settle($event.target as HTMLInputElement, synchro)"
          />
        </label>
        <label v-for="r in RESOURCES" :key="r" class="flex flex-col gap-1">
          <span class="field-label">
            <CurrencyLabel :currency="CURRENCY[r]">{{ LABEL[r] }} in hand</CurrencyLabel>
          </span>
          <CountInput v-model="hand[r]" :max="MAX_STOCK" />
        </label>
      </div>
    </StickyNote>
  </div>
</template>
