<script setup lang="ts">
import { computed } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import { balanceTrack } from '@/services/mileage/mileage'

// What this entry does to the balances the form can't see, as one tally: per balance before → after,
// a bar for what this save changes (`balanceTrack`) and how many steps are ready. A negative after
// is a warning on its row, never a block. Falsy rows are skipped, so a page can list them with `&&`.
export type Effect = {
  label: string
  currency?: 'gold_mileage' | 'silver_mileage' | 'gems' | 'recruit_voucher' | 'adv_recruit_voucher'
  before: number
  after: number
  step: number
  ready: string // what one step buys, as "{n} sparks ready"
  icon?: string // an image path, for a balance with no currency icon (a mold's shards)
  since?: string
  short?: string // the warning when after < 0
}
const props = defineProps<{ rows: (Effect | false | null | undefined)[] }>()

const fmt = (n: number) => n.toLocaleString('en-US')
const list = computed(() =>
  props.rows
    .filter((r): r is Effect => !!r)
    .map((r) => {
      const left = Math.max(r.after, 0)
      const steps = Math.floor(left / r.step)
      return {
        ...r,
        steps,
        crossed: steps > Math.floor(Math.max(r.before, 0) / r.step),
        track: balanceTrack(r.before, r.after, r.step),
      }
    }),
)
// The Profile dates the balances count from, said once: usually every row shares one snapshot.
const sinces = computed(() => {
  const by = new Map<string, string[]>()
  for (const r of list.value) if (r.since) by.set(r.since, [...(by.get(r.since) ?? []), r.label])
  return [...by].map(([date, labels]) => ({ date, labels: by.size > 1 ? labels.join(', ') : '' }))
})
</script>

<template>
  <section v-if="list.length" class="flex flex-col gap-2 text-sm" aria-live="polite">
    <h4 class="field-label">
      {{ list.some((r) => r.after !== r.before) ? 'After this save' : 'Balance' }}
    </h4>
    <ul class="flex flex-col gap-2.5">
      <li v-for="r in list" :key="r.label">
        <p class="flex flex-wrap items-center gap-x-2 tabular-nums">
          <CurrencyLabel v-if="r.currency" :currency="r.currency" class="ink-soft">{{
            r.label
          }}</CurrencyLabel>
          <span v-else-if="r.icon" class="ink-soft inline-flex items-center gap-1.5">
            <img :src="r.icon" alt="" class="sticker-sm size-6" />{{ r.label }}
          </span>
          <span v-else class="ink-soft">{{ r.label }}</span>
          <span class="font-semibold">{{ fmt(r.before) }}</span>
          <template v-if="r.after !== r.before">
            <span class="i-ph-arrow-right ink-soft" aria-hidden="true" />
            <span class="sr-only">to</span>
            <span class="font-semibold">{{ fmt(r.after) }}</span>
          </template>
          <!-- Pushed to the right edge, so a wrapped line stays in one column. -->
          <span v-if="r.steps" class="ml-auto italic" :class="r.crossed && 'font-semibold'">
            {{ r.ready.replace('{n}', fmt(r.steps)) }}
          </span>
        </p>
        <!-- Only when the save changes the balance: kept in pencil, then gained in ink or spent hatched. -->
        <div
          v-if="r.track"
          class="step-track mt-1"
          role="progressbar"
          :aria-label="
            r.track.gain ? `${r.label} toward the next ${r.step}` : `${r.label} left of ${r.before}`
          "
          :aria-valuenow="r.track.now"
          aria-valuemin="0"
          :aria-valuemax="r.track.max"
        >
          <span class="step-kept" :style="{ width: `${r.track.lo * 100}%` }" />
          <span
            :class="r.track.gain ? 'step-gain' : 'step-spent'"
            :style="{ left: `${r.track.lo * 100}%`, width: `${(r.track.hi - r.track.lo) * 100}%` }"
          />
        </div>
        <p v-if="r.after < 0 && r.short" role="status" class="flex items-baseline gap-2 pl-0.5">
          <span class="emoji-sticker -rotate-8 text-base" aria-hidden="true">⚠️</span>
          <span>{{ r.short }}</span>
        </p>
      </li>
    </ul>
    <!-- A margin remark in pencil, once for the whole tally (DESIGN.md, The Pencil Rule). -->
    <p
      v-for="s in sinces"
      :key="s.date"
      class="font-hand ink mt-1 origin-left rotate-[-1.5deg] text-sm font-semibold"
    >
      <template v-if="s.labels">{{ s.labels }}: </template>since Profile {{ s.date }}, same-day logs
      not counted
    </p>
  </section>
</template>
