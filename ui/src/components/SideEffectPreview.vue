<script setup lang="ts">
import { computed } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'

// What this entry does to a balance the form can't see: before → after, a bar toward the next
// `step` (none for a step of 1), and how many steps are ready. A negative after is a warning, never a block.
const props = defineProps<{
  label: string
  currency?: 'gold_mileage' | 'silver_mileage' | 'gems' | 'recruit_voucher' | 'adv_recruit_voucher'
  before: number
  after: number
  step: number
  ready: string // what one step buys, as "{n} sparks ready"
  since?: string
  short?: string // the warning when after < 0
}>()

const fmt = (n: number) => n.toLocaleString('en-US')
const steps = computed(() => Math.floor(Math.max(props.after, 0) / props.step))
const crossed = computed(() => steps.value > Math.floor(Math.max(props.before, 0) / props.step))
const fill = computed(() => (Math.max(props.after, 0) % props.step) / props.step)
</script>

<template>
  <div class="flex flex-col gap-1 text-sm" aria-live="polite">
    <p class="flex flex-wrap items-center gap-x-2 tabular-nums">
      <CurrencyLabel v-if="currency" :currency="currency" class="ink-soft">{{
        label
      }}</CurrencyLabel>
      <span v-else class="ink-soft">{{ label }}</span>
      <span class="font-semibold">{{ fmt(before) }}</span>
      <span class="i-ph-arrow-right ink-soft self-center" aria-hidden="true" />
      <span class="sr-only">to</span>
      <span class="font-semibold" :class="crossed && 'text-gold'">{{ fmt(after) }}</span>
      <span v-if="steps" :class="crossed ? 'text-gold font-semibold' : 'ink-soft'">
        · {{ ready.replace('{n}', fmt(steps)) }}
      </span>
    </p>
    <div
      v-if="after >= 0 && step > 1"
      class="h-1.5 w-full bg-[var(--well)]"
      role="progressbar"
      :aria-label="`${label} toward the next ${step}`"
      :aria-valuenow="Math.max(after, 0) % step"
      aria-valuemin="0"
      :aria-valuemax="step"
    >
      <div
        class="h-full"
        :class="crossed ? 'bg-gold' : 'bg-graphite/60 dark:bg-glass/60'"
        :style="{ width: `${fill * 100}%` }"
      />
    </div>
    <p
      v-else-if="after < 0 && short"
      role="status"
      class="border-gold flex items-start gap-2 border-2 px-3 py-2 text-sm"
    >
      <span
        class="i-ph-warning-diamond-duotone text-gold mt-0.5 shrink-0 text-lg"
        aria-hidden="true"
      />
      <span>{{ short }}</span>
    </p>
    <p v-if="since" class="ink-soft text-xs">
      Since Profile {{ since }}; same-day logs not counted.
    </p>
  </div>
</template>
