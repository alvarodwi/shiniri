<script setup lang="ts">
import { classArt, gearArt } from './art'
import GearPreview from './GearPreview.vue'
import Glyph from './Glyph.vue'

import { CLASS_TYPES, SLOTS } from '@/types/gear'
import type { ClassType, Manufacturer, Slot } from '@/types/gear'

const props = defineProps<{
  classType: ClassType | null
  slotType: Slot | null
  label: string
  manufacturer?: Manufacturer | null // only names the piece in the caption; the grid never writes it
}>()
const emit = defineEmits<{ pick: [value: { classType: ClassType; slot: Slot }] }>()

const isPicked = (c: ClassType, s: Slot) => props.classType === c && props.slotType === s
</script>

<template>
  <div class="grid grid-cols-[1fr_6.5rem] gap-x-3 gap-y-1">
    <div
      role="group"
      :aria-label="label"
      class="grid grid-cols-[1.5rem_repeat(4,1fr)] items-center gap-1 text-[10px]"
    >
      <span />
      <span v-for="s in SLOTS" :key="s" class="ink-soft text-center">{{ s }}</span>
      <template v-for="c in CLASS_TYPES" :key="c">
        <Glyph :src="classArt(c)" :title="c" />
        <button
          v-for="s in SLOTS"
          :key="s"
          type="button"
          :aria-label="`${c} ${s}`"
          :aria-pressed="isPicked(c, s)"
          class="focus press rule grid min-h-11 place-items-center border"
          :class="isPicked(c, s) ? 'tap-pick' : ''"
          @click="emit('pick', { classType: c, slot: s })"
        >
          <img :src="gearArt(c, s)" alt="" class="size-8 object-contain" />
        </button>
      </template>
    </div>

    <GearPreview :class-type="classType" :slot-type="slotType" />
    <p class="ink-soft col-span-2 text-sm" role="status">
      {{ classType && slotType ? `${manufacturer ?? ''} ${classType} ${slotType}`.trim() : '' }}
    </p>
  </div>
</template>
