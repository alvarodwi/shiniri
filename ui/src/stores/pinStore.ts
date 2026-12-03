import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { PIN_CAP, readPins, samePin, savePins } from '@/services/stats/pins'
import type { Pin } from '@/services/stats/pins'

export const usePinStore = defineStore('pins', () => {
  const pins = ref<Pin[]>(readPins())
  const full = computed(() => pins.value.length >= PIN_CAP)

  const has = (pin: Pin) => pins.value.some((p) => samePin(p, pin))

  // Pins a new fact, or unpins it when already pinned. Returns false at the cap.
  function toggle(pin: Pin): boolean {
    if (has(pin)) pins.value = pins.value.filter((p) => !samePin(p, pin))
    else if (full.value) return false
    else pins.value = [...pins.value, { id: pin.id, values: { ...pin.values } }]
    savePins(pins.value)
    return true
  }

  return { pins, full, has, toggle }
})
