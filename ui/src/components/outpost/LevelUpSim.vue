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
  type Rates,
  type Resource,
} from '@/services/outpost/outpost'
import { stickerStyle } from '@/utils/sticker'

const props = defineProps<{
  latest: Latest
  costs: Map<number, Rates>
  // Outpost rates at the chosen level; without them the boxes count as nothing.
  rates: Rates | undefined
  counts: Counts
}>()

const GOAL_KEY = 'shiniri.outpost.goal'
// The key predates the funds step, when it held true or false.
const USE_KEY = 'shiniri.outpost.useBoxes'
// Each step adds to the one before.
const MODES = [
  { value: 'hand', label: 'In hand' },
  { value: 'boxes', label: '+ Boxes' },
  { value: 'funds', label: '+ Funds' },
] as const
type Mode = (typeof MODES)[number]['value']
const HAVE_LABEL: Record<Mode, string> = {
  hand: 'In hand',
  boxes: 'In hand + boxes',
  funds: 'In hand + boxes + funds',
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
// What counts towards what you have; one choice for both results, kept per device. An old `true` meant boxes.
const stored = readLocal(USE_KEY)
const mode = ref<Mode>(
  MODES.find((m) => m.value === stored)?.value ?? (stored === true ? 'boxes' : 'hand'),
)
watch(mode, (v) => saveLocal(USE_KEY, v))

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
      ? `What you have now gets you to level ${to} (+${run.value.levels}).`
      : `What you have now leaves you at level ${to}.`,
    // A resource name never breaks across lines.
    why:
      run.value.stoppedBy === 'table'
        ? 'The level table ends there.'
        : `${LABEL[run.value.stoppedBy].replace(' ', '\u00a0')} runs out first.`,
  }
})
// Open the editable section from the start when the page has nothing to go on.
const startOpen = props.latest.synchroLevel === null || props.latest.stock === null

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
                <th scope="col" class="text-right font-normal">{{ HAVE_LABEL[mode] }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="t in toGoal" :key="t.r">
                <th scope="row" class="py-1 text-left font-normal">{{ LABEL[t.r] }}</th>
                <td class="py-1 text-right">{{ n(t.need) }}</td>
                <td class="py-1 text-right">{{ n(t.have) }}</td>
              </tr>
            </tbody>
          </table>
        </details>
      </template>
    </StickyNote>

    <StickyNote :index="2" tag="details" :open="startOpen" class="fold text-sm">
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
