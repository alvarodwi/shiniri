<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import { caseArt } from '@/components/gear/art'
import CountInput from '@/components/outpost/CountInput.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import {
  CURRENCY,
  LABEL,
  MAX_LEVEL,
  MAX_STOCK,
  MODES,
  RESOURCES,
  fundsTotal,
  levelUps,
  mapResources,
  needFor,
  oneHourBoxes,
  readLocal,
  saveLocal,
  settle,
  toLevel,
  total,
  type Counts,
  type Latest,
  type Mode,
  type Rates,
  type Resource,
} from '@/services/outpost/outpost'
import { behind, goalDate, paceHorizon, levelBy, levelPace } from '@/services/outpost/pace'
import { addDays, daysBetween } from '@/services/stats/rules'
import { prettyDate, useLevelStore } from '@/stores/levelStore'
import { gameDay } from '@/utils/gameDay'
import { stickerStyle } from '@/utils/sticker'

const props = defineProps<{
  latest: Latest
  costs: Map<number, Rates>
  // Outpost rates at the chosen level; without them the boxes count as nothing.
  rates: Rates | undefined
  counts: Counts
}>()

const GOAL_KEY = 'shiniri.outpost.goal'
// What the reach line spends, by mode.
const SPENDING: Record<Mode, string> = {
  hand: 'What you have now',
  boxes: 'What you have with the boxes',
  funds: 'What you have with boxes and funds',
}

// Typed values win over the snapshot, and none of it is logged.
const synchro = ref<number | null>(props.latest.synchroLevel)
const hand = ref<Rates>(mapResources((r) => props.latest.stock?.have[r] ?? 0))
// The next milestone (every fifth level) above where you stand, unless you typed one.
const nextMilestone = (l: number | null) => (l === null ? null : l + 5 - (l % 5))
const goal = ref<number | null>(
  toLevel(Number(readLocal(GOAL_KEY))) ?? nextMilestone(synchro.value),
)
watch(goal, (g) => saveLocal(GOAL_KEY, g))
// Owned by the page, shared with the Total on Resource gen.
const mode = defineModel<Mode>('mode', { required: true })

// What the boxes, or the investment funds, are worth per resource; nothing without rates.
const worth = (sum: typeof total) =>
  computed(() => mapResources((r) => (props.rates ? sum(props.rates, props.counts, r) : 0)))
const boxes = worth(total)
const funds = worth(fundsTotal)

// What the results spend: the hand, plus the boxes and then the investment funds as far as picked.
const have = computed(() =>
  mapResources(
    (r) =>
      hand.value[r] +
      (mode.value === 'hand' ? 0 : boxes.value[r]) +
      (mode.value === 'funds' ? funds.value[r] : 0),
  ),
)
const run = computed(() =>
  synchro.value === null ? null : levelUps(props.costs, synchro.value, have.value),
)
const need = computed(() =>
  synchro.value !== null && goal.value !== null
    ? needFor(props.costs, synchro.value, goal.value)
    : null,
)
// Per resource: what the goal needs, what you'd have, the signed gap, and the 1H boxes that close it.
const toGoal = computed(() =>
  need.value
    ? RESOURCES.map((r) => {
        const gap = have.value[r] - need.value![r]
        return {
          r,
          need: need.value![r],
          have: have.value[r],
          gap,
          boxes: props.rates ? oneHourBoxes(-gap, props.rates, r) : null,
        }
      })
    : [],
)

// One line on whether the goal is within reach, so the figures below read as its evidence.
// The goal note shows its answer only for a goal above you that the table can price.
const ready = computed(
  () => goal.value !== null && synchro.value !== null && goal.value > synchro.value && !!need.value,
)
const shortRows = computed(() => toGoal.value.filter((t) => t.gap < 0))
const coveredRows = computed(() => toGoal.value.filter((t) => t.gap >= 0))
const list = (rows: { r: Resource }[]) =>
  new Intl.ListFormat('en').format(rows.map((t) => LABEL[t.r]))
const verdict = computed(() => {
  const k = shortRows.value.length
  if (!k) return 'You have enough.'
  return k === RESOURCES.length ? 'Short on all three.' : `Short on ${list(shortRows.value)}.`
})
// Covered resources need no row of their own; one line names them with what's left over.
const covered = computed(() =>
  coveredRows.value.length === RESOURCES.length
    ? `All covered, with ${coveredRows.value.map((t) => `${n(t.gap)} ${LABEL[t.r]}`).join(', ')} to spare.`
    : `${list(coveredRows.value)} covered.`,
)
// Where spending everything, a level at a time, stops, and why: two sentences, one line each.
const reach = computed(() => {
  if (!run.value || synchro.value === null) return null
  const to = synchro.value + run.value.levels
  return {
    where: run.value.levels
      ? `${SPENDING[mode.value]} gets you to level ${to} (+${run.value.levels}).`
      : `${SPENDING[mode.value]} leaves you at level ${to}.`,
    // A resource name never breaks across lines.
    why:
      run.value.stoppedBy === 'table'
        ? 'The level table ends there.'
        : `${LABEL[run.value.stoppedBy].replace(' ', '\u00a0')} runs out first.`,
  }
})
// Open the editable section from the start when the page has nothing to go on.
const startOpen = props.latest.synchroLevel === null || props.latest.stock === null

// The level-up pace, from the milestones the Level tab logs, so a save there moves it at once.
const levelLog = useLevelStore()
const today = gameDay()
const pace = computed(() => levelPace(levelLog.history, today))
const paceLine = computed(() =>
  pace.value ? `≈ ${pace.value.days.toFixed(1)} days a level, ${pace.value.window}.` : null,
)
// The goal read through the pace: a day for it, or nothing to show.
const when = computed(() => {
  if (!pace.value || synchro.value === null || goal.value === null || goal.value <= synchro.value)
    return null
  const d = goalDate(pace.value.days, synchro.value, goal.value, today)
  if (d === null) return 'Too far out to guess.'
  const days = daysBetween(today, d)
  return `At your pace, around ${prettyDate(d)} (in ~${days} ${plural(days, 'day', 'days')}).`
})
const lag = computed(() =>
  pace.value && synchro.value !== null
    ? behind(levelLog.history, pace.value.days, synchro.value, run.value?.levels ?? 0, today)
    : null,
)
// A date a pace can answer for: today up to the day it adds the capped levels.
const DATE_KEY = 'shiniri.outpost.byDate'
const isDay = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= today
const byDate = ref(
  isDay(readLocal(DATE_KEY)) ? (readLocal(DATE_KEY) as string) : addDays(today, 30),
)
watch(byDate, (d) => saveLocal(DATE_KEY, d))
const maxDate = computed(() => (pace.value ? paceHorizon(pace.value.days, today) : undefined))
const byLevel = computed(() =>
  pace.value && synchro.value !== null && isDay(byDate.value) && byDate.value <= maxDate.value!
    ? levelBy(pace.value.days, synchro.value, byDate.value, today)
    : null,
)

const n = (x: number) => Math.floor(x).toLocaleString('en-US')
const plural = (x: number, one: string, many: string) => (x === 1 ? one : many)
// The boxes that cover a shortfall, "more" once boxes or funds are already counted; no break inside "1H box".
const boxWord = (count: number) =>
  `${mode.value === 'hand' ? '' : 'more '}1H\u00a0${plural(count, 'box', 'boxes')}`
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
    <StickyNote
      v-if="synchro !== null"
      :index="1"
      class="flex flex-col gap-3 text-sm"
      aria-label="Goal"
    >
      <p v-if="goal === null" class="pt-1">Type a goal level above.</p>
      <p v-else-if="goal <= synchro" class="pt-1">Already at level {{ synchro }}.</p>
      <p v-else-if="!need" role="alert" class="text-accent-ink pt-1">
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
            shortRows.length > 0 &&
            'underline decoration-wavy decoration-[1.5px] underline-offset-[5px]'
          "
          aria-live="polite"
          >{{ verdict }}</span
        >
      </h3>
      <!-- How far what you have goes today, under the verdict so the head reads goal, verdict, reach. -->
      <p v-if="reach" class="-mt-1 flex flex-col" aria-live="polite">
        <span>{{ reach.where }}</span>
        <span>{{ reach.why }}</span>
      </p>
      <p v-if="when" class="-mt-1 tabular-nums" aria-live="polite">{{ when }}</p>
      <template v-if="ready">
        <div v-for="(t, i) in shortRows" :key="t.r" class="flex flex-col gap-1">
          <p class="flex items-center justify-between gap-3 tabular-nums">
            <CurrencyLabel :currency="CURRENCY[t.r]">{{ LABEL[t.r] }}</CurrencyLabel>
            <span class="text-base font-semibold">{{ n(-t.gap) }}</span>
          </p>
          <p v-if="t.boxes !== null" class="flex items-center gap-3 ps-1 pt-1 tabular-nums">
            <img
              :src="caseArt(t.r)"
              alt=""
              class="sticker size-6 shrink-0 object-contain"
              :style="stickerStyle(i + 1)"
            />
            <span>≈ {{ n(t.boxes) }} {{ boxWord(t.boxes) }}</span>
          </p>
        </div>
        <p v-if="coveredRows.length" class="ink-soft">
          {{ covered }}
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
              <tr v-for="t in toGoal" :key="t.r">
                <th scope="row" class="py-1 text-left font-normal">{{ LABEL[t.r] }}</th>
                <td class="py-1 text-right">{{ n(t.need) }}</td>
                <td class="py-1 text-right">{{ n(hand[t.r]) }}</td>
                <td v-if="mode !== 'hand'" class="py-1 text-right">{{ n(boxes[t.r]) }}</td>
                <td v-if="mode === 'funds'" class="py-1 text-right">{{ n(funds[t.r]) }}</td>
              </tr>
            </tbody>
          </table>
        </details>
      </template>
    </StickyNote>

    <!-- The same goal read through history: the pace, how far behind it you stand, a date's level. -->
    <StickyNote
      v-if="synchro !== null"
      :index="2"
      class="flex flex-col gap-3 text-sm tabular-nums"
      aria-label="Pace"
    >
      <span class="field-label pt-1">Pace</span>
      <p v-if="!pace">Log two level-ups to see a pace.</p>
      <template v-else>
        <p class="font-hand">{{ paceLine }}</p>
        <p v-if="lag && lag.levels > 0" class="flex flex-col" aria-live="polite">
          <span
            >On pace you'd be about {{ lag.expected }} by now; you're at {{ synchro }},
            {{ lag.levels }} behind.</span
          >
          <span v-if="lag.backed"
            >Your stock already pays for {{ lag.backed }} of them ({{
              synchro + lag.backed
            }}).</span
          >
        </p>
        <p v-else-if="lag" aria-live="polite">
          {{ lag.levels === 0 ? 'Right on pace.' : `About ${-lag.levels} ahead of pace.` }}
        </p>
        <label class="flex flex-col gap-1">
          <span class="field-label">By date</span>
          <input
            v-model="byDate"
            type="date"
            :min="today"
            :max="maxDate"
            class="input-line w-full"
          />
        </label>
        <p v-if="byLevel !== null" aria-live="polite">
          By {{ prettyDate(byDate) }}, around level {{ byLevel }}.
        </p>
        <p v-else class="ink-soft">Pick a day from today up to {{ prettyDate(maxDate!) }}.</p>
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
