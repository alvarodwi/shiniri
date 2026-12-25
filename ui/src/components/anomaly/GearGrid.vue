<script setup lang="ts">
import { ref, watch } from 'vue'

import GearPicker from '@/components/gear/GearPicker.vue'
import type { ClassType, Gear, Manufacturer, Slot } from '@/types/gear'

const props = defineProps<{ modelValue: Gear | null; piece: Slot }>()
const emit = defineEmits<{ 'update:modelValue': [value: Gear] }>()

// A Gear needs both halves, so a half-made pick lives here until the other half arrives.
const manufacturer = ref<Manufacturer | null>(props.modelValue?.manufacturer ?? null)
const classType = ref<ClassType | null>(props.modelValue?.classType ?? null)

// The store clears the gear when it resets its runs, not when a run no longer drops one.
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
</script>

<template>
  <GearPicker
    :manufacturer="manufacturer"
    :class-type="classType"
    :slot-type="piece"
    :label="piece"
    lock-slot
    @pick="pick"
  />
</template>
