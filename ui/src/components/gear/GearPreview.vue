<script setup lang="ts">
import { gearArt } from './art'

import type { ClassType, Slot } from '@/types/gear'

// The picked piece as an inventory tile: the art alone. Its parent names it in one caption line.
defineProps<{ classType: ClassType | null; slotType: Slot | null }>()
</script>

<template>
  <div
    class="grid aspect-square place-items-center border-2"
    :class="slotType && classType ? 'border-[var(--pick)] bg-[var(--well)]' : 'rule border-dashed'"
  >
    <img
      v-if="classType && slotType"
      :src="gearArt(classType, slotType)"
      alt=""
      class="size-[4.5rem] object-contain"
    />
  </div>
</template>
