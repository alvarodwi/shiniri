<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import {
  RESOURCES,
  levelUps,
  needFor,
  total,
  type Latest,
  type Rates,
  type Resource,
} from '@/services/outpost/outpost'

const props = defineProps<{
  latest: Latest
  costs: Map<number, Rates>
  // Outpost rates at the chosen level; without them the boxes count as nothing.
  rates: Rates | undefined
  counts: Record<number, number>
}>()

const LABEL: Record<Resource, string> = {
  credits: 'Credits',
  battleData: 'Battle Data',
  coreDust: 'Core Dust',
}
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
  Number(localStorage.getItem(GOAL_KEY)) || nextMilestone(synchro.value),
)
watch(goal, (g) =>
  g ? localStorage.setItem(GOAL_KEY, String(g)) : localStorage.removeItem(GOAL_KEY),
)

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

const setNumber = (input: HTMLInputElement) => input.valueAsNumber
const setHand = (r: Resource, input: HTMLInputElement) =>
  (hand.value[r] = Math.max(0, Math.floor(setNumber(input)) || 0))
const n = (x: number) => Math.floor(x).toLocaleString('en-US')
const signed = (x: number) => (x >= 0 ? '+' : '−') + n(Math.abs(x))
</script>

<template>
  <div class="flex flex-col gap-4">
    <section class="flex flex-col gap-2 text-sm">
      <span class="field-label">In hand</span>
      <label v-for="r in RESOURCES" :key="r" class="flex items-center gap-3">
        <span class="w-24">{{ LABEL[r] }}</span>
        <input
          :value="hand[r]"
          type="number"
          inputmode="numeric"
          min="0"
          class="input-line w-40"
          @input="setHand(r, $event.target as HTMLInputElement)"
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

    <section class="flex flex-col gap-2 text-sm">
      <label class="flex items-center gap-3">
        <span class="w-24">Synchro level</span>
        <input
          :value="synchro ?? ''"
          type="number"
          inputmode="numeric"
          min="1"
          class="input-line w-24"
          @input="synchro = setNumber($event.target as HTMLInputElement) || null"
        />
      </label>
      <label class="flex items-center gap-3">
        <span class="w-24">Goal level</span>
        <input
          :value="goal ?? ''"
          type="number"
          inputmode="numeric"
          min="1"
          class="input-line w-24"
          @input="goal = setNumber($event.target as HTMLInputElement) || null"
        />
      </label>
    </section>

    <p v-if="synchro === null" class="text-accent-ink text-sm">
      No synchro level logged in Profile. Type one.
    </p>

    <section v-for="s in runs" :key="s.name" class="flex flex-col gap-1 text-sm">
      <span class="field-label">{{ s.name }}</span>
      <p class="flex justify-between">
        <span>Level-ups</span>
        <span>{{ s.levels }} → level {{ synchro! + s.levels }}</span>
      </p>
      <p class="flex justify-between">
        <span>Held back by</span>
        <span>{{ s.stoppedBy === 'table' ? 'LevelTable ends' : LABEL[s.stoppedBy] }}</span>
      </p>
      <p v-for="r in RESOURCES" :key="r" class="ink-soft flex justify-between">
        <span>{{ LABEL[r] }} left</span>
        <span>{{ n(s.left[r]) }}</span>
      </p>
    </section>

    <section v-if="synchro !== null && goal !== null" class="flex flex-col gap-1 text-sm">
      <span class="field-label">To reach level {{ goal }}</span>
      <p v-if="goal <= synchro" class="ink-soft">Already there.</p>
      <p v-else-if="!need" class="text-accent-ink">
        LevelTable has no row for every level up to {{ goal }}.
      </p>
      <template v-else>
        <p v-for="r in RESOURCES" :key="r" class="flex justify-between gap-3">
          <span>{{ LABEL[r] }}</span>
          <span class="text-right">
            need {{ n(need[r]) }} · have {{ n(hand[r]) }} ({{ signed(hand[r] - need[r]) }}) · with
            boxes
            {{ signed(withBoxes[r] - need[r]) }}
          </span>
        </p>
      </template>
    </section>
  </div>
</template>
