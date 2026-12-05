<script setup lang="ts">
import { computed, ref } from 'vue'

import TapGroup, { type TapOption } from '@/components/TapGroup.vue'
import { isAny, optionArt } from '@/services/stats/optionArt'

// A list of options as TapGroups: options with an icon are `glyph` stickers (the name on hover and
// to screen readers), the rest `box` words, one per line with `rows`. `pinAny` lifts the "any …"
// option out of the list onto its own line on top.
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

const tap = (list: string[]): TapOption[] =>
  list.map((o) => {
    const art = optionArt(o)
    return { value: o, label: o, icon: art?.src, color: art ? !art.mono : undefined }
  })
const on = computed(() => props.selected ?? null)
</script>

<template>
  <input
    v-if="long"
    v-model="query"
    type="search"
    autocomplete="off"
    class="input-line w-full shrink-0"
    :placeholder="`Search ${options.length} ${label}`"
    :aria-label="`Search ${label}`"
    @keydown.enter="onEnter"
    @keydown.esc="query && $event.stopPropagation()"
  />
  <TapGroup
    v-if="anyOption"
    :options="tap([anyOption])"
    :selected="on"
    :label="label"
    @pick="(o) => emit('pick', o)"
  />
  <TapGroup
    v-if="iconic.length"
    variant="glyph"
    :options="tap(iconic)"
    :selected="on"
    :label="label"
    @pick="(o) => emit('pick', o)"
  />
  <TapGroup
    v-if="plain.length"
    :options="tap(plain)"
    :selected="on"
    :label="label"
    :cols="rows ? 1 : undefined"
    :class="rows && 'justify-items-start'"
    @pick="(o) => emit('pick', o)"
  />
  <p v-if="!matches.length" class="ink-soft text-sm">No match.</p>
</template>
