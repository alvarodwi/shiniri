<script setup lang="ts">
import PinStrip from '@/components/stats/PinStrip.vue'
import { PIN_CAP } from '@/services/stats/pins'
import { usePinStore } from '@/stores/pinStore'

const pins = usePinStore()
</script>

<template>
  <main class="flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pb-10">
    <h2 class="page-title flex items-center gap-3 pt-4">
      Pinned
      <span class="emoji-sticker inline-block -rotate-12 text-[1.75rem]" aria-hidden="true"
        >📌</span
      >
      <span v-if="pins.pins.length" class="ink-soft ml-auto text-base font-normal tabular-nums"
        >{{ pins.pins.length }} of {{ PIN_CAP }}</span
      >
    </h2>
    <PinStrip />
    <p v-if="!pins.pins.length" class="ink-soft py-8 text-center">
      <span class="emoji-sticker mr-2 inline-block rotate-8" aria-hidden="true">🫙</span>Nothing
      pinned yet. Pin a fact from
      <RouterLink to="/stats/random" class="ink underline underline-offset-3">Random</RouterLink>.
    </p>
  </main>
</template>
