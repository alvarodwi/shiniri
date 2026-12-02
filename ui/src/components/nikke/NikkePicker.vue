<script setup lang="ts">
import { computed, ref } from 'vue'

import NikkeSheet from './NikkeSheet.vue'

import { nikkeIcon } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'

// Names come only from the list, never free text, so rows always match NikkeDatabase. The same name
// can be picked again (a Nikke can drop twice in one session). `single` makes a pick replace the
// value, for a field that holds one name. `pinned` shows a one-tap chip for a likely pick; it is
// ignored in single mode. The pick itself happens in NikkeSheet.
const props = defineProps<{
  nikkes: Nikke[]
  modelValue: string[]
  single?: boolean
  pinned?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [names: string[]] }>()

const open = ref(false)
const byName = computed(() => new Map(props.nikkes.map((n) => [n.name, n])))
// Icons whose file is missing; the fallback tile shows instead of a broken image.
const broken = ref(new Set<string>())
const icon = (name: string) => {
  const n = byName.value.get(name)
  return n && !broken.value.has(n.resourceId) ? nikkeIcon(n.resourceId) : null
}

const pick = (name: string) =>
  emit('update:modelValue', props.single ? [name] : [...props.modelValue, name])
const remove = (i: number) =>
  emit(
    'update:modelValue',
    props.modelValue.filter((_, j) => j !== i),
  )
</script>

<template>
  <div class="flex flex-col gap-2 text-sm">
    <div class="grid auto-cols-fr grid-flow-col gap-2">
      <button type="button" class="btn-line" @click="open = true">
        {{ single && modelValue.length ? 'Change Nikke' : 'Pick Nikke' }}
      </button>
      <button v-if="pinned && !single" type="button" class="btn-line" @click="pick(pinned)">
        + {{ pinned }}
      </button>
    </div>

    <ul v-if="modelValue.length" class="flex flex-wrap gap-2" aria-label="Picked Nikkes">
      <li
        v-for="(name, i) in modelValue"
        :key="i"
        class="rule-ink paper flex min-h-11 items-center gap-2 border pl-1"
      >
        <img
          v-if="icon(name)"
          :src="icon(name)!"
          alt=""
          class="size-9 shrink-0 object-cover"
          @error="broken.add(byName.get(name)!.resourceId)"
        />
        <span v-else class="ink-soft grid size-9 shrink-0 place-items-center">
          {{ name.charAt(0) }}
        </span>
        {{ name }}
        <button
          type="button"
          class="focus press min-h-11 w-11"
          :aria-label="`Remove ${name}`"
          @click="remove(i)"
        >
          ×
        </button>
      </li>
    </ul>

    <Teleport to="body">
      <NikkeSheet
        v-if="open"
        :nikkes="nikkes"
        :picked="modelValue"
        :single="single"
        @pick="pick"
        @unpick="remove"
        @clear-all="emit('update:modelValue', [])"
        @close="open = false"
      />
    </Teleport>
  </div>
</template>
