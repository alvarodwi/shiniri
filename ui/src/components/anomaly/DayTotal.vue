<script setup lang="ts">
// The day's haul in the order of the game's Total Reward screen: modules, then gear. Takes Anomaly
// sheet rows, so the form's preview and a logged day add up the same way.
import { computed } from 'vue'

import ModuleRock from './ModuleRock.vue'

import GearPreview from '@/components/gear/GearPreview.vue'
import StickyNote from '@/components/StickyNote.vue'
import { dayTotal } from '@/services/anomaly/anomalyRows'
import type { Cell } from '@/types/sheet'

const props = defineProps<{ rows: Cell[][]; index: number; missing?: number }>()
const total = computed(() => dayTotal(props.rows))
</script>

<template>
  <StickyNote :index="index" aria-labelledby="day-total" class="flex flex-col gap-4">
    <h3 id="day-total" class="font-display pt-1 text-xl font-semibold">Total reward</h3>
    <ul class="flex flex-wrap items-center gap-x-5 gap-y-4 pb-2">
      <li><ModuleRock :count="total.modules" class="size-16" /></li>
      <li
        v-for="g in total.gear"
        :key="`${g.manufacturer} ${g.classType} ${g.slot}`"
        class="relative w-18"
      >
        <GearPreview
          :manufacturer="g.manufacturer"
          :class-type="g.classType"
          :slot-type="g.slot"
          quiet
        />
        <span
          aria-hidden="true"
          class="count-sticker absolute -right-1.5 -bottom-1.5 rotate-5 px-1.5 text-sm font-semibold"
          >×{{ g.count }}</span
        >
        <span class="sr-only"
          >{{ g.manufacturer }} {{ g.classType }} {{ g.slot }}, {{ g.count }}</span
        >
      </li>
      <li
        v-if="missing"
        class="rule-ink grid size-18 place-items-center rounded-[3px] border-2 border-dashed text-center text-sm leading-tight tabular-nums"
      >
        {{ missing }} to pick
      </li>
    </ul>
  </StickyNote>
</template>
