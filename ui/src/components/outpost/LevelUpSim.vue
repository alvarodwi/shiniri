<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import {
  MAX_LEVEL,
  MAX_STOCK,
  RESOURCES,
  levelUps,
  needFor,
  readLocal,
  saveLocal,
  settle,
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

const runs = computed(() =>
  synchro.value === null
    ? []
    : [
        { name: 'In hand', have: hand.value },
        { name: 'In hand + boxes', have: withBoxes.value },
      ].map((s) => ({ ...s, ...levelUps(props.costs, synchro.value!, s.have) })),
)
const need = computed(() =>
  synchro.value !== null && goal.value !== null
    ? needFor(props.costs, synchro.value, goal.value)
    : null,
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
    <section class="flex flex-col gap-3 text-sm">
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
      <span class="ink-soft">
        {{
          latest.stock
            ? `Default from the ${latest.stock.date} snapshot.`
            : 'No snapshot has all three currencies.'
        }}
      </span>
    </section>

    <section class="grid grid-cols-2 gap-3 text-sm">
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
    </section>

    <p v-if="synchro === null" class="text-accent-ink text-sm">
      No synchro level logged in Profile. Type one.
    </p>

    <section v-for="s in runs" :key="s.name" class="rule flex flex-col gap-1 border-t pt-3 text-sm">
      <span class="field-label">{{ s.name }}</span>
      <p class="flex justify-between">
        <span>Level-ups</span>
        <span>{{ s.levels }} → level {{ synchro! + s.levels }}</span>
      </p>
      <p class="flex justify-between">
        <span>Held back by</span>
        <span :class="s.stoppedBy === 'table' ? '' : 'text-accent-ink font-bold'">{{
          s.stoppedBy === 'table' ? 'No more levels in the table' : LABEL[s.stoppedBy]
        }}</span>
      </p>
      <p v-for="r in RESOURCES" :key="r" class="ink-soft flex justify-between">
        <CurrencyLabel :currency="ICON[r]">{{ LABEL[r] }} left</CurrencyLabel>
        <span>{{ n(s.left[r]) }}</span>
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
        <div v-for="r in RESOURCES" :key="r" class="flex flex-col gap-1">
          <CurrencyLabel :currency="ICON[r]">{{ LABEL[r] }}</CurrencyLabel>
          <div class="grid grid-cols-3 gap-3 tabular-nums">
            <p class="flex flex-col"><span class="ink-soft text-xs">Need</span>{{ n(need[r]) }}</p>
            <p class="flex flex-col" :class="gapClass(hand[r] - need[r])">
              <span class="ink-soft text-xs font-normal">In hand</span
              >{{ signed(hand[r] - need[r]) }}
            </p>
            <p class="flex flex-col" :class="gapClass(withBoxes[r] - need[r])">
              <span class="ink-soft text-xs font-normal">With boxes</span
              >{{ signed(withBoxes[r] - need[r]) }}
            </p>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>
