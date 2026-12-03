<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import { caseArt } from '@/components/gear/art'
import TapGroup from '@/components/TapGroup.vue'
import {
  MAX_LEVEL,
  ICON,
  MAX_STOCK,
  RESOURCES,
  fundsTotal,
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
// What counts towards what you have; one choice for both results, kept per device. An old `true` meant boxes.
const stored = readLocal(USE_KEY)
const use = ref<Mode>(
  MODES.find((m) => m.value === stored)?.value ?? (stored === true ? 'boxes' : 'hand'),
)
watch(use, (v) => saveLocal(USE_KEY, v))

const boxes = computed<Rates>(() => ({
  credits: props.rates ? total(props.rates, props.counts, 'credits') : 0,
  battleData: props.rates ? total(props.rates, props.counts, 'battleData') : 0,
  coreDust: props.rates ? total(props.rates, props.counts, 'coreDust') : 0,
}))
const funds = computed<Rates>(() => ({
  credits: props.rates ? fundsTotal(props.rates, props.counts, 'credits') : 0,
  battleData: props.rates ? fundsTotal(props.rates, props.counts, 'battleData') : 0,
  coreDust: props.rates ? fundsTotal(props.rates, props.counts, 'coreDust') : 0,
}))

// What the results spend: the hand, plus the boxes and then the investment funds as far as picked.
const have = computed<Rates>(() => {
  const add = (r: Resource) =>
    hand.value[r] +
    (use.value === 'hand' ? 0 : boxes.value[r]) +
    (use.value === 'funds' ? funds.value[r] : 0)
  return { credits: add('credits'), battleData: add('battleData'), coreDust: add('coreDust') }
})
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

// One line on whether the goal is within reach, so the figures below read as its evidence.
const verdict = computed(() => {
  const short = toGoal.value.filter((t) => t.gap < 0).map((t) => LABEL[t.r])
  return short.length
    ? `Not enough yet. Short on ${new Intl.ListFormat('en').format(short)}.`
    : `Enough to reach level ${goal.value}.`
})
// Open the editable section from the start when the page has nothing to go on.
const startOpen = props.latest.synchroLevel === null || props.latest.stock === null

const setHand = (r: Resource, input: HTMLInputElement) =>
  (hand.value[r] = wholeUpTo(input.valueAsNumber, MAX_STOCK))
const n = (x: number) => Math.floor(x).toLocaleString('en-US')
// Short of the need reads in the error colour; the Short label says it without colour.
const gapClass = (x: number) => (x < 0 ? 'text-accent-ink font-bold' : '')
const plural = (x: number, one: string, many: string) => (x === 1 ? one : many)
// The boxes that cover a shortfall, "more" once boxes or funds are already counted; no break inside "1H box".
const boxWord = (count: number) =>
  `${use.value === 'hand' ? '' : 'more '}1H\u00a0${plural(count, 'box', 'boxes')}`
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
      <span v-if="synchro !== null" class="ink-soft">You're at synchro level {{ synchro }}.</span>
      <p v-else class="text-accent-ink">
        No synchro level logged in Profile. Type one under Edit what you have.
      </p>
    </section>

    <section class="flex flex-col gap-1 text-sm">
      <span class="field-label">Resources to use</span>
      <TapGroup
        label="Resources to use"
        :options="MODES"
        :selected="use"
        @pick="use = $event as Mode"
      />
      <p v-if="!rates" class="text-accent-ink">
        No outpost rates, so boxes and funds count as nothing and 1H box counts stay hidden. Set the
        outpost level on Resource gen.
      </p>
    </section>

    <section v-if="synchro !== null" class="rule flex flex-col gap-3 border-t pt-3 text-sm">
      <span class="field-label">{{
        goal === null ? 'To reach your goal' : `To reach level ${goal}`
      }}</span>
      <p v-if="goal === null" class="ink-soft">Type a goal level above.</p>
      <p v-else-if="goal <= synchro" class="ink-soft">Already at level {{ synchro }}.</p>
      <p v-else-if="!need" class="text-accent-ink">
        The level table has no cost row for every level before {{ goal }}, so the total can't be
        worked out.
      </p>
      <template v-else>
        <p class="font-semibold" aria-live="polite">{{ verdict }}</p>
        <div v-for="t in toGoal" :key="t.r" class="flex flex-col gap-1">
          <CurrencyLabel :currency="ICON[t.r]">{{ LABEL[t.r] }}</CurrencyLabel>
          <dl class="flex flex-col tabular-nums">
            <div class="flex justify-between gap-3">
              <dt class="ink-soft">Need</dt>
              <dd>{{ n(t.need) }}</dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="ink-soft">{{ HAVE_LABEL[use] }}</dt>
              <dd>{{ n(t.have) }}</dd>
            </div>
            <div class="flex justify-between gap-3" :class="gapClass(t.gap)">
              <dt :class="t.gap < 0 ? '' : 'ink-soft font-normal'">
                {{ t.gap < 0 ? 'Short' : 'Spare' }}
              </dt>
              <dd>{{ n(Math.abs(t.gap)) }}</dd>
            </div>
          </dl>
          <!-- What closes the Short row, as one sentence led by its figure. The crate is the box itself, so it is clear which one is meant; the error wash ties it to the shortfall above. -->
          <p v-if="t.boxes !== null" class="err-tint -mx-2 flex items-center gap-2 px-2 py-1">
            <img :src="caseArt(t.r)" alt="" class="size-6 shrink-0 object-contain" />
            <span class="text-pretty">
              <b class="text-base font-semibold">×&nbsp;{{ n(t.boxes) }}</b>
              {{ boxWord(t.boxes) }} needed to cover it
            </span>
          </p>
        </div>
      </template>
    </section>

    <section v-if="run" class="rule flex flex-col gap-1 border-t pt-3 text-sm">
      <span class="field-label">Possible level-ups</span>
      <p class="text-lg font-semibold tabular-nums">
        +{{ run.levels }} {{ plural(run.levels, 'level-up', 'level-ups') }} → level
        {{ synchro! + run.levels }}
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

    <details :open="startOpen" class="fold rule border-t pt-1 text-sm">
      <summary class="focus flex min-h-11 cursor-pointer items-center gap-2">
        <span class="field-label">Edit what you have</span>
        <span class="ink-soft">
          {{
            latest.stock
              ? `Profile snapshot, ${latest.stock.date}`
              : 'No snapshot has all three currencies'
          }}
        </span>
        <span class="fold-caret i-ph-caret-down-bold ink-soft ml-auto" aria-hidden="true" />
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
