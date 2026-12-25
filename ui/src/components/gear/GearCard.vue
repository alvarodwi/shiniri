<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ComponentPublicInstance } from 'vue'

import { FOLD_DELAY_MS, calm, useHeightEase } from './fold'
import GearPicker from './GearPicker.vue'
import GearPreview from './GearPreview.vue'
import ManufacturerTaps from './ManufacturerTaps.vue'

import GlossText from '@/components/GlossText.vue'
import StickyNote from '@/components/StickyNote.vue'
import type { GearCard, GearItem, GearSource } from '@/types/gear'

// `collapsed` (a finished card the user has moved on from) shrinks to one line that reopens on tap.
const props = defineProps<{
  card: GearCard
  index: number
  source: GearSource
  complete: boolean
  collapsed: boolean
  canCopy: boolean
  // Card 1 is cleared, not removed; the X shows once it has picks.
  clearable?: boolean
}>()
const emit = defineEmits<{ update: [patch: Partial<GearCard>]; remove: []; open: []; copy: [] }>()

const owner = computed(() => `Item ${props.index + 1}`)
// What the card holds, for the collapsed line and the one announcement per card. A furnace card
// is logged as its result.
const summary = computed(() => {
  const c = props.card
  const maker = props.source === 'furnace' ? c.target : c.manufacturer
  return [maker, c.classType, c.slot].filter(Boolean).join(' ')
})

// A sacrifice folds to a line once it is whole (after a beat, so the last pick is seen) and
// reopens on tap, like a card does.
const sacrificeDone = (i: 0 | 1) => {
  const s = props.card.sacrifices[i]
  return !!(s.manufacturer && s.classType && s.slot)
}
const sacrificeLine = (i: 0 | 1) => {
  const s = props.card.sacrifices[i]
  return [s.manufacturer, s.classType, s.slot].join(' ')
}
// One piece at a time: the second opens once the first is whole (or already has a pick).
const sacrificeRows = computed<(0 | 1)[]>(() =>
  sacrificeDone(0) || props.card.sacrifices[1].manufacturer ? [0, 1] : [0],
)
const folded = ref<[boolean, boolean]>([false, false])
// The result opens once sacrifice 2 has folded, so nothing shifts under a tap that just landed. It
// stays when that one is opened again.
const resultOpen = ref(false)
const showResult = computed(() => sacrificeDone(0) && sacrificeDone(1) && resultOpen.value)
watch(
  () => folded.value[1],
  (is) => is && (resultOpen.value = true),
)
for (const i of [0, 1] as const) {
  watch(
    () => sacrificeDone(i),
    (whole) => {
      if (!whole) {
        folded.value[i] = false
        if (i === 1) resultOpen.value = false
        return
      }
      setTimeout(() => (folded.value[i] = sacrificeDone(i)), calm() ? 0 : FOLD_DELAY_MS)
    },
    { immediate: true },
  )
}

// Folds and reveals ease the card's height instead of snapping it.
const note = ref<ComponentPublicInstance | null>(null)
useHeightEase(note, () => [props.collapsed, folded.value[0], folded.value[1], showResult.value])

function setSacrifice(i: 0 | 1, patch: Partial<GearItem>) {
  const sacrifices: [GearItem, GearItem] = [...props.card.sacrifices]
  sacrifices[i] = { ...sacrifices[i], ...patch }
  emit('update', { sacrifices })
}
</script>

<template>
  <!-- The Day note is yellow, so items start one colour along. -->
  <StickyNote
    :id="`gear-card-${index}`"
    ref="note"
    :index="index + 1"
    class="relative flex scroll-mt-24 flex-col gap-4"
    :aria-label="owner"
  >
    <h3 class="sr-only">{{ owner }}</h3>
    <button
      v-if="(index > 0 || clearable) && !collapsed"
      type="button"
      class="focus ink-soft absolute top-1 right-1 z-10 grid size-11 place-items-center"
      :aria-label="`${index > 0 ? 'Remove' : 'Clear'} ${owner}`"
      @click="emit('remove')"
    >
      <span class="i-ph-x text-lg" aria-hidden="true" />
    </button>
    <!-- One announcement per card, once it is whole, instead of one per preview. -->
    <p class="sr-only" role="status">{{ complete ? `${owner}: ${summary}` : '' }}</p>

    <!-- Folded: the piece as its tile plus its name. Remove sits in the row, not below. -->
    <div v-if="collapsed" class="flex items-center gap-2">
      <button
        type="button"
        class="focus flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left"
        :aria-label="`Edit ${owner}: ${summary}`"
        @click="emit('open')"
      >
        <GearPreview
          class="w-12 shrink-0"
          :manufacturer="card.manufacturer"
          :class-type="card.classType"
          :slot-type="card.slot"
          quiet
        />
        <span class="font-display text-xl tabular-nums">#{{ index + 1 }}</span>
        <span class="min-w-0 flex-1 font-semibold">{{ summary }}</span>
        <span class="field-label">Edit</span>
      </button>
      <button
        v-if="index > 0 || clearable"
        type="button"
        class="focus ink-soft grid size-11 shrink-0 place-items-center"
        :aria-label="`${index > 0 ? 'Remove' : 'Clear'} ${owner}`"
        @click="emit('remove')"
      >
        <span class="i-ph-x text-lg" aria-hidden="true" />
      </button>
    </div>

    <template v-else>
      <template v-if="source === 'furnace'">
        <p class="flex items-baseline gap-2 pt-1">
          <span class="font-display text-xl tabular-nums">#{{ index + 1 }}</span>
          <span class="field-label">Target manufacturer</span>
          <span v-if="card.target" class="text-sm">{{ card.target }}</span>
        </p>
        <ManufacturerTaps
          :label="`${owner} target manufacturer`"
          :model-value="card.target"
          @update:model-value="emit('update', { target: $event })"
        />

        <p class="field-label"><GlossText text="Sacrifice" /></p>
        <template v-for="i in sacrificeRows" :key="i">
          <button
            v-if="folded[i] && sacrificeDone(i)"
            type="button"
            class="focus flex min-h-11 w-full items-center gap-3 text-left"
            :aria-label="`Edit sacrifice ${i + 1}: ${sacrificeLine(i)}`"
            @click="folded[i] = false"
          >
            <GearPreview
              class="w-12 shrink-0"
              :manufacturer="card.sacrifices[i].manufacturer"
              :class-type="card.sacrifices[i].classType"
              :slot-type="card.sacrifices[i].slot"
              quiet
            />
            <span class="field-label">Sacrifice {{ i + 1 }}</span>
            <span class="min-w-0 flex-1 font-semibold">{{ sacrificeLine(i) }}</span>
            <span class="field-label">Edit</span>
          </button>
          <GearPicker
            v-else
            :owner="owner"
            :label="`Sacrifice ${i + 1}`"
            :manufacturer="card.sacrifices[i].manufacturer"
            :class-type="card.sacrifices[i].classType"
            :slot-type="card.sacrifices[i].slot"
            @pick="setSacrifice(i, $event)"
          />
        </template>

        <button
          v-if="sacrificeDone(0) && !sacrificeDone(1)"
          type="button"
          class="btn-tape focus self-start"
          @click="setSacrifice(1, card.sacrifices[0])"
        >
          Sacrifice 2 same as 1
        </button>

        <GearPicker
          v-if="showResult"
          :owner="owner"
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
        :owner="owner"
        label="Gear"
        :manufacturer="card.manufacturer"
        :class-type="card.classType"
        :slot-type="card.slot"
        @pick="emit('update', $event)"
      >
        <span class="font-display pt-1 text-xl tabular-nums">#{{ index + 1 }}</span>
        <template v-if="canCopy" #aside>
          <button type="button" class="btn-tape focus ml-auto shrink-0" @click="emit('copy')">
            <span class="tape-emoji -rotate-8" aria-hidden="true">👯</span>Same as #{{ index }}
          </button>
        </template>
      </GearPicker>
    </template>
  </StickyNote>
</template>
