<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import TapGroup from '@/components/TapGroup.vue'
import {
  MAX_LEVEL,
  MAX_STOCK,
  RESOURCES,
  levelUps,
  needFor,
  oneHourBoxes,
  readLocal,
  saveLocal,
  settle,
  shortFor,
  toLevel,
  total,
  wholeUpTo,
  type Counts,
  type Latest,
  type Rates,
  type Resource,
} from '@/services/outpost/outpost'

const props = defineProps<{
  latest: Latest
  costs: Map<number, Rates>
  // Outpost rates at the chosen level; without them the boxes count as nothing.
  rates: Rates | undefined
  counts: Counts
}>()

const LABEL: Record<Resource, string> = {
  credits: 'Credits',
  battleData: 'Battle Data',
  coreDust: 'Core Dust',
}
const ICON = { credits: 'credits', battleData: 'battle_data', coreDust: 'core_dust' } as const
const GOAL_KEY = 'shiniri.outpost.goal'
const BOXES_KEY = 'shiniri.outpost.useBoxes'
const MODES = [
  { value: 'hand', label: 'In hand' },
  { value: 'boxes', label: '+ Boxes' },
]

// Typed values win over the snapshot, and none of it is logged.
const synchro = ref<number | null>(props.latest.synchroLevel)
const hand = ref<Record<Resource, number>>({
  credits: props.latest.stock?.have.credits ?? 0,
  battleData: props.latest.stock?.have.battleData ?? 0,
  coreDust: props.latest.stock?.have.coreDust ?? 0,
})
// The next milestone (every fifth level) above where you stand, unless you typed one.
const nextMilestone = (l: number | null) => (l === null ? null : l + 5 - (l % 5))
const goal = ref<number | null>(
  toLevel(Number(readLocal(GOAL_KEY))) ?? nextMilestone(synchro.value),
)
watch(goal, (g) => saveLocal(GOAL_KEY, g))
// Whether the boxes count towards what you have; one choice for both results, kept per device.
const useBoxes = ref(readLocal(BOXES_KEY) === true)
watch(useBoxes, (v) => saveLocal(BOXES_KEY, v))

const boxes = computed<Rates>(() => ({
  credits: props.rates ? total(props.rates, props.counts, 'credits') : 0,
  battleData: props.rates ? total(props.rates, props.counts, 'battleData') : 0,
  coreDust: props.rates ? total(props.rates, props.counts, 'coreDust') : 0,
}))
const withBoxes = computed<Rates>(() => ({
  credits: hand.value.credits + boxes.value.credits,
  battleData: hand.value.battleData + boxes.value.battleData,
  coreDust: hand.value.coreDust + boxes.value.coreDust,
}))

// What the results spend: the hand alone, or the hand plus the boxes.
const have = computed(() => (useBoxes.value ? withBoxes.value : hand.value))
const run = computed(() =>
  synchro.value === null ? null : levelUps(props.costs, synchro.value, have.value),
)
// What the next level-up still lacks, only for the resources that are short; null once the table ends.
const nextShort = computed(() => {
  const short =
    run.value && synchro.value !== null
      ? shortFor(props.costs, synchro.value + run.value.levels, run.value.left)
      : null
  return short ? RESOURCES.filter((r) => short[r] > 0).map((r) => ({ r, short: short[r] })) : []
})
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

const setHand = (r: Resource, input: HTMLInputElement) =>
  (hand.value[r] = wholeUpTo(input.valueAsNumber, MAX_STOCK))
const n = (x: number) => Math.floor(x).toLocaleString('en-US')
// Short of the need reads in the error colour; the sign still says it without colour.
const gapClass = (x: number) => (x < 0 ? 'text-accent-ink font-bold' : '')
const signed = (x: number) => (x >= 0 ? '+' : '−') + n(Math.abs(x))
</script>

<template>
  <div class="flex flex-col gap-4">
    <section class="flex flex-col gap-1 text-sm">
      <label class="flex flex-col gap-1">
        <span class="field-label">Goal level</span>
        <input
          :value="goal ?? ''"
          type="number"
          inputmode="numeric"
          min="1"
          :max="MAX_LEVEL"
          step="1"
          class="input-line"
          @input="goal = toLevel(($event.target as HTMLInputElement).valueAsNumber)"
          @change="settle($event.target as HTMLInputElement, goal)"
        />
      </label>
      <span v-if="synchro !== null" class="ink-soft">From level {{ synchro }}.</span>
      <p v-else class="text-accent-ink">
        No synchro level logged in Profile. Type one under Edit what you have.
      </p>
    </section>

    <section class="flex flex-col gap-1 text-sm">
      <span class="field-label">Count</span>
      <TapGroup
        label="What to count"
        :options="MODES"
        :selected="useBoxes ? 'boxes' : 'hand'"
        @pick="useBoxes = $event === 'boxes'"
      />
      <p v-if="!rates" class="text-accent-ink">
        No outpost rates: boxes count as nothing and box counts stay hidden. Set the outpost level
        on Resource gen.
      </p>
    </section>

    <section
      v-if="synchro !== null && goal !== null"
      class="rule flex flex-col gap-3 border-t pt-3 text-sm"
    >
      <span class="field-label">To reach level {{ goal }}</span>
      <p v-if="goal <= synchro" class="ink-soft">Already there.</p>
      <p v-else-if="!need" class="text-accent-ink">
        The level table has no row for every level up to {{ goal }}.
      </p>
      <template v-else>
        <div v-for="t in toGoal" :key="t.r" class="flex flex-col gap-1">
          <CurrencyLabel :currency="ICON[t.r]">{{ LABEL[t.r] }}</CurrencyLabel>
          <div class="grid grid-cols-3 gap-3 tabular-nums">
            <p class="flex flex-col"><span class="ink-soft text-xs">Need</span>{{ n(t.need) }}</p>
            <p class="flex flex-col">
              <span class="ink-soft text-xs">{{ useBoxes ? 'Hand + boxes' : 'In hand' }}</span>{{
                n(t.have)
              }}
            </p>
            <p class="flex flex-col" :class="gapClass(t.gap)">
              <span class="ink-soft text-xs font-normal">{{
                t.gap < 0 ? 'Short' : 'Spare'
              }}</span>{{ signed(t.gap) }}
            </p>
          </div>
          <p v-if="t.boxes !== null" class="text-accent-ink font-bold">
            {{ n(t.boxes) }} more 1H boxes to cover it
          </p>
        </div>
      </template>
    </section>

    <section v-if="run" class="rule flex flex-col gap-1 border-t pt-3 text-sm">
      <span class="field-label">Possible level-ups</span>
      <p class="text-lg font-semibold tabular-nums">
        +{{ run.levels }} → level {{ synchro! + run.levels }}
      </p>
      <p class="flex justify-between">
        <span>Held back by</span>
        <span :class="run.stoppedBy === 'table' ? '' : 'text-accent-ink font-bold'">{{
          run.stoppedBy === 'table' ? 'No more levels in the table' : LABEL[run.stoppedBy]
        }}</span>
      </p>
      <template v-if="nextShort.length">
        <span class="ink-soft mt-1">For one more level-up, short by</span>
        <p v-for="s in nextShort" :key="s.r" class="flex justify-between tabular-nums">
          <CurrencyLabel :currency="ICON[s.r]">{{ LABEL[s.r] }}</CurrencyLabel>
          <span>{{ n(s.short) }}</span>
        </p>
      </template>
    </section>

    <details class="rule border-t pt-1 text-sm">
      <summary class="focus flex min-h-11 cursor-pointer items-center gap-2">
        <span class="field-label">Edit what you have</span>
        <span class="ink-soft">
          {{
            latest.stock
              ? `Profile snapshot, ${latest.stock.date}`
              : 'No snapshot has all three currencies'
          }}
        </span>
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
            class="input-line"
            @input="synchro = toLevel(($event.target as HTMLInputElement).valueAsNumber)"
            @change="settle($event.target as HTMLInputElement, synchro)"
          />
        </label>
        <label v-for="r in RESOURCES" :key="r" class="flex flex-col gap-1">
          <span class="field-label">
            <CurrencyLabel :currency="ICON[r]">{{ LABEL[r] }} in hand</CurrencyLabel>
          </span>
          <input
            :value="hand[r] || ''"
            type="number"
            inputmode="numeric"
            min="0"
            :max="MAX_STOCK"
            step="1"
            placeholder="0"
            class="input-line"
            @input="setHand(r, $event.target as HTMLInputElement)"
            @change="settle($event.target as HTMLInputElement, hand[r])"
          />
        </label>
      </div>
    </details>
  </div>
</template>
