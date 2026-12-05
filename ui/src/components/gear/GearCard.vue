<script setup lang="ts">
import GearPicker from './GearPicker.vue'
import ManufacturerTaps from './ManufacturerTaps.vue'

import GlossText from '@/components/GlossText.vue'
import StickyNote from '@/components/StickyNote.vue'
import type { GearCard, GearItem, GearSource } from '@/types/gear'

const props = defineProps<{ card: GearCard; index: number; source: GearSource }>()
const emit = defineEmits<{ update: [patch: Partial<GearCard>] }>()

function setSacrifice(i: 0 | 1, patch: Partial<GearItem>) {
  const sacrifices: [GearItem, GearItem] = [...props.card.sacrifices]
  sacrifices[i] = { ...sacrifices[i], ...patch }
  emit('update', { sacrifices })
}
</script>

<template>
  <!-- The Day note is yellow, so items start one colour along. -->
  <StickyNote :index="index + 1" class="flex flex-col gap-4" :aria-label="`Item ${index + 1}`">
    <template v-if="source === 'furnace'">
      <h3 class="flex items-baseline gap-2 pt-1">
        <span class="font-display text-xl tabular-nums">#{{ index + 1 }}</span>
        <span class="field-label">Target manufacturer</span>
      </h3>
      <ManufacturerTaps
        label="Target manufacturer"
        :model-value="card.target"
        @update:model-value="emit('update', { target: $event })"
      />

      <h3 class="field-label"><GlossText text="Sacrifice" hover /></h3>
      <GearPicker
        v-for="i in [0, 1] as const"
        :key="i"
        :label="`Sacrifice ${i + 1}`"
        :manufacturer="card.sacrifices[i].manufacturer"
        :class-type="card.sacrifices[i].classType"
        :slot-type="card.sacrifices[i].slot"
        @pick="setSacrifice(i, $event)"
      />

      <h3 class="field-label">Result</h3>
      <GearPicker
        label="Result"
        lock-manufacturer
        :manufacturer="card.target"
        :class-type="card.classType"
        :slot-type="card.slot"
        @pick="emit('update', $event)"
      />
    </template>

    <GearPicker
      v-else
      label="Gear"
      :manufacturer="card.manufacturer"
      :class-type="card.classType"
      :slot-type="card.slot"
      @pick="emit('update', $event)"
    >
      <span class="font-display pt-1 text-xl tabular-nums">#{{ index + 1 }}</span>
    </GearPicker>
  </StickyNote>
</template>
