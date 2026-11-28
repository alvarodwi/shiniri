<script setup lang="ts">
import { computed, ref } from 'vue'

import { isAny, optionArt } from '@/services/stats/optionArt'

// Tiles for a list of options, picked like the NIKKE grid: a selected tile takes the brass fill.
// Options with an icon sit in a three-column run with their name under the glyph; the rest are
// two-column text tiles. `pinAny` lifts the "any …" option out of the list into one wide tile on top.
// Over about 12 options a search box comes first.
const props = defineProps<{
  options: string[]
  label: string
  selected?: string
  pinAny?: boolean
  rows?: boolean
}>()
const emit = defineEmits<{ pick: [option: string] }>()

const long = computed(() => props.options.length > 12)
const query = ref('')
const matches = computed(() => {
  const q = query.value.trim().toLowerCase()
  return long.value && q ? props.options.filter((o) => o.toLowerCase().includes(q)) : props.options
})
const anyOption = computed(() => (props.pinAny ? matches.value.find(isAny) : undefined))
const rest = computed(() => matches.value.filter((o) => o !== anyOption.value))
const iconic = computed(() => rest.value.filter((o) => optionArt(o)))
const plain = computed(() => rest.value.filter((o) => !optionArt(o)))
// Enter picks the first match of a typed search. Enter that confirms IME input is left alone.
function onEnter(e: KeyboardEvent) {
  if (!e.isComposing && query.value.trim() && matches.value.length) emit('pick', matches.value[0])
}

const tile = 'focus press rule border text-left text-sm'
const state = (o: string) => (o === props.selected ? 'tap-pick font-bold' : 'paper')
// Attribute glyphs are white: inverted on paper, and again on the selected fill in dark mode.
const glyph = (o: string) =>
  optionArt(o)?.mono ? (o === props.selected ? 'dark:invert' : 'invert dark:invert-0') : ''
</script>

<template>
  <input
    v-if="long"
    v-model="query"
    type="search"
    autocomplete="off"
    class="focus rule-ink paper min-h-11 w-full shrink-0 border px-2"
    :placeholder="`Search ${options.length} ${label}`"
    :aria-label="`Search ${label}`"
    @keydown.enter="onEnter"
    @keydown.esc="query && $event.stopPropagation()"
  />
  <button
    v-if="anyOption"
    type="button"
    :class="[tile, state(anyOption), 'min-h-11 w-full px-3 first-letter:uppercase']"
    :aria-pressed="selected === undefined ? undefined : anyOption === selected"
    @click="emit('pick', anyOption)"
  >
    {{ anyOption }}
  </button>
  <div v-if="iconic.length" class="grid grid-cols-3 gap-2">
    <button
      v-for="o in iconic"
      :key="o"
      type="button"
      :class="[
        tile,
        state(o),
        'flex min-h-20 flex-col items-center justify-center gap-1 px-1 py-2 text-center',
      ]"
      :aria-pressed="selected === undefined ? undefined : o === selected"
      @click="emit('pick', o)"
    >
      <img :src="optionArt(o)!.src" alt="" class="size-9 object-contain" :class="glyph(o)" />
      <span class="leading-tight">{{ o }}</span>
    </button>
  </div>
  <div v-if="plain.length" class="grid gap-2" :class="rows ? '' : 'grid-cols-2'">
    <button
      v-for="o in plain"
      :key="o"
      type="button"
      :class="[tile, state(o), 'min-h-11 px-3']"
      :aria-pressed="selected === undefined ? undefined : o === selected"
      @click="emit('pick', o)"
    >
      {{ o }}
    </button>
  </div>
  <p v-if="!matches.length" class="ink-soft text-sm">No match.</p>
</template>
