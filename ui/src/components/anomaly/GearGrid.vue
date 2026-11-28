<script setup lang="ts">
import { ref, watch } from 'vue'

import { classArt, corpArt } from '@/components/gear/art'
import GearPreview from '@/components/gear/GearPreview.vue'
import { CLASS_TYPES, MANUFACTURERS } from '@/types/gear'
import type { ClassType, Gear, Manufacturer, Slot } from '@/types/gear'

const props = defineProps<{ modelValue: Gear | null; piece: Slot }>()
const emit = defineEmits<{ 'update:modelValue': [value: Gear] }>()

// A Gear needs both halves, so a half-made pick lives here until the other half arrives.
const manufacturer = ref<Manufacturer | null>(props.modelValue?.manufacturer ?? null)
const classType = ref<ClassType | null>(props.modelValue?.classType ?? null)

// The store clears the gear when the run no longer drops one.
watch(
  () => props.modelValue,
  (g) => {
    if (g) return
    manufacturer.value = null
    classType.value = null
  },
)

function pick(patch: { manufacturer?: Manufacturer; classType?: ClassType }) {
  if (patch.manufacturer) manufacturer.value = patch.manufacturer
  if (patch.classType) classType.value = patch.classType
  if (manufacturer.value && classType.value)
    emit('update:modelValue', { classType: classType.value, manufacturer: manufacturer.value })
}

// The glyphs are white: inverted on paper, and again on the selected fill in dark mode.
const TAP = 'focus press rule grid min-h-11 place-items-center border'
const on = (picked: boolean) =>
  picked ? 'tap-pick dark:[&_img]:invert' : '[&_img]:invert dark:[&_img]:invert-0'
</script>

<template>
  <div class="grid grid-cols-[5.75rem_1fr] items-start gap-x-3 gap-y-1">
    <GearPreview :class-type="classType" :slot-type="piece" />
    <div class="flex flex-col gap-1">
      <div role="group" :aria-label="`${piece} manufacturer`" class="grid grid-cols-5 gap-1">
        <button
          v-for="m in MANUFACTURERS"
          :key="m"
          type="button"
          :aria-label="m"
          :title="m"
          :aria-pressed="manufacturer === m"
          :class="[TAP, on(manufacturer === m)]"
          @click="pick({ manufacturer: m })"
        >
          <img :src="corpArt(m)" alt="" class="size-6 object-contain" />
        </button>
      </div>
      <div role="group" :aria-label="`${piece} class`" class="grid grid-cols-3 gap-1">
        <button
          v-for="c in CLASS_TYPES"
          :key="c"
          type="button"
          :aria-label="c"
          :title="c"
          :aria-pressed="classType === c"
          :class="[TAP, on(classType === c)]"
          @click="pick({ classType: c })"
        >
          <img :src="classArt(c)" alt="" class="size-6 object-contain" />
        </button>
      </div>
    </div>
    <p
      class="col-span-2 text-sm"
      role="status"
      :class="manufacturer && classType ? '' : 'ink-soft'"
    >
      {{ manufacturer && classType ? `${manufacturer} ${classType} ${piece}` : piece }}
    </p>
  </div>
</template>
