<script setup lang="ts">
import { computed } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'

// What this entry does to the balances the form can't see, as one tally: per balance before → after,
// a bar toward the next `step` (none for a step of 1) and how many steps are ready. A negative after
// is a warning on its row, never a block. Falsy rows are skipped, so a page can list them with `&&`.
export type Effect = {
  label: string
  currency?: 'gold_mileage' | 'silver_mileage' | 'gems' | 'recruit_voucher' | 'adv_recruit_voucher'
  before: number
  after: number
  step: number
  ready: string // what one step buys, as "{n} sparks ready"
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
        fill: (left % r.step) / r.step,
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
    <h4 class="field-label">After this save</h4>
    <ul class="flex flex-col gap-1.5">
      <li v-for="r in list" :key="r.label">
        <!-- The way to the next step is a highlighter swipe behind the row, as long as the progress. -->
        <p
          class="relative isolate -mx-1 flex flex-wrap items-center gap-x-2 px-1 py-0.5 tabular-nums"
        >
          <span
            v-if="r.after >= 0 && r.step > 1"
            class="highlight-mark"
            :style="{ width: `${r.fill * 100}%` }"
            role="progressbar"
            :aria-label="`${r.label} toward the next ${r.step}`"
            :aria-valuenow="Math.max(r.after, 0) % r.step"
            aria-valuemin="0"
            :aria-valuemax="r.step"
          />
          <CurrencyLabel v-if="r.currency" :currency="r.currency" class="ink-soft">{{
            r.label
          }}</CurrencyLabel>
          <span v-else class="ink-soft">{{ r.label }}</span>
          <span class="font-semibold">{{ fmt(r.before) }}</span>
          <span class="i-ph-arrow-right ink-soft" aria-hidden="true" />
          <span class="sr-only">to</span>
          <span class="font-semibold">{{ fmt(r.after) }}</span>
          <span v-if="r.steps" class="italic" :class="r.crossed && 'font-semibold'">
            · {{ r.ready.replace('{n}', fmt(r.steps)) }}
          </span>
        </p>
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
      class="font-hand ink-soft mt-1 origin-left rotate-[-1.5deg] text-[0.8125rem] font-semibold"
    >
      <template v-if="s.labels">{{ s.labels }}: </template>since Profile {{ s.date }}, same-day logs
      not counted
    </p>
  </section>
</template>
