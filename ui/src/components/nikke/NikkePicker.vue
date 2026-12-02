<script setup lang="ts">
import { computed, ref } from 'vue'

import NikkeSheet from './NikkeSheet.vue'

import { nikkeIcon } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'

// Names come only from the list, never free text, so rows always match NikkeDatabase. The same name
// can be picked again (a Nikke can drop twice in one session). `single` makes a pick replace the
// value, for a field that holds one name. `pinned` shows a one-tap chip for a likely pick; in single
// mode it hides once that name is the pick. The pick itself happens in NikkeSheet.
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
  <div class="flex flex-col gap-3 text-sm">
    <div class="grid auto-cols-fr grid-flow-col gap-2">
      <button
        type="button"
        class="btn-line flex items-center justify-center gap-2"
        @click="open = true"
      >
        <span class="i-ph-user-plus-bold size-4 shrink-0" aria-hidden="true" />
        {{ single && modelValue.length ? 'Change Nikke' : 'Pick Nikke' }}
      </button>
      <button
        v-if="pinned && !(single && modelValue[0] === pinned)"
        type="button"
        class="btn-line flex min-w-0 items-center gap-2 pl-0"
        :aria-label="`Add ${pinned}`"
        @click="pick(pinned)"
      >
        <!-- The rate-up's portrait, framed in brass like the picked tiles below. -->
        <span
          class="paper grid size-[42px] shrink-0 place-items-center overflow-hidden border-r border-b-3 border-[var(--pick)]"
        >
          <img
            v-if="icon(pinned)"
            :src="icon(pinned)!"
            alt=""
            class="size-full object-cover"
            @error="broken.add(byName.get(pinned)!.resourceId)"
          />
          <span v-else class="ink-soft font-semibold">{{ pinned.charAt(0) }}</span>
        </span>
        <span class="i-ph-plus-bold size-4 shrink-0" aria-hidden="true" />
        <span class="truncate">{{ pinned }}</span>
      </button>
    </div>

    <!-- A portrait grid framed in brass, like the picked tiles in NikkeSheet. -->
    <ul
      v-if="modelValue.length"
      class="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-2"
      aria-label="Picked Nikkes"
    >
      <li v-for="(name, i) in modelValue" :key="i" class="relative min-w-0">
        <span
          class="paper relative block aspect-square overflow-hidden border border-b-3 border-[var(--pick)]"
        >
          <img
            v-if="icon(name)"
            :src="icon(name)!"
            alt=""
            class="size-full object-cover"
            @error="broken.add(byName.get(name)!.resourceId)"
          />
          <span v-else class="ink-soft grid size-full place-items-center text-lg font-semibold">
            {{ name.charAt(0) }}
          </span>
        </span>
        <span class="mt-1 block truncate text-center text-xs">{{ name }}</span>
        <button
          type="button"
          class="focus press absolute top-0 right-0 flex size-11 items-start justify-end"
          :aria-label="`Remove ${name}`"
          @click="remove(i)"
        >
          <span class="paper ink rule-ink grid size-6 place-items-center border">
            <span class="i-ph-x-bold size-3" aria-hidden="true" />
          </span>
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
