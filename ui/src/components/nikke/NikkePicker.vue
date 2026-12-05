<script setup lang="ts">
import { computed, ref } from 'vue'

import NikkeSheet from './NikkeSheet.vue'

import { nikkeIcon } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { stickerStyle } from '@/utils/sticker'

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
    <!-- Both actions are strips of paper tape on the note (.btn-tape): an action, not a choice. -->
    <div class="grid auto-cols-fr grid-flow-col gap-3">
      <button type="button" class="btn-tape focus" @click="open = true">
        <span class="tape-emoji -rotate-8" aria-hidden="true">🎴</span>
        {{ single && modelValue.length ? 'Change Nikke' : 'Pick Nikke' }}
      </button>
      <button
        v-if="pinned && !(single && modelValue[0] === pinned)"
        type="button"
        class="btn-tape focus min-w-0"
        :aria-label="`Add ${pinned}`"
        @click="pick(pinned)"
      >
        <!-- The rate-up's portrait, a small print like the picked ones below. -->
        <img
          v-if="icon(pinned)"
          :src="icon(pinned)!"
          alt=""
          class="photo-sticker size-8 shrink-0"
          :style="stickerStyle(1)"
          @error="broken.add(byName.get(pinned)!.resourceId)"
        />
        <span v-else class="photo-slot grid size-8 shrink-0 place-items-center font-semibold">
          {{ pinned.charAt(0) }}
        </span>
        <span class="tape-emoji rotate-12" aria-hidden="true">📌</span>
        <span class="truncate">{{ pinned }}</span>
      </button>
    </div>

    <!-- The picks as photo prints stuck on the note, each at its own small tilt. -->
    <ul
      v-if="modelValue.length"
      class="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-x-3 gap-y-2 pt-1"
      aria-label="Picked Nikkes"
    >
      <!-- The whole print is the remove button; its dog-eared corner says it peels off. -->
      <li v-for="(name, i) in modelValue" :key="i" class="min-w-0">
        <button
          type="button"
          class="peel-off focus block w-full"
          :aria-label="`Remove ${name}`"
          :title="`Remove ${name}`"
          @click="remove(i)"
        >
          <span class="photo-peel" :style="stickerStyle(i)">
            <img
              v-if="icon(name)"
              :src="icon(name)!"
              alt=""
              class="photo-sticker block aspect-square w-full"
              @error="broken.add(byName.get(name)!.resourceId)"
            />
            <span
              v-else
              class="photo-slot grid aspect-square w-full place-items-center text-lg font-semibold"
            >
              {{ name.charAt(0) }}
            </span>
          </span>
          <span class="mt-1.5 block truncate text-center text-xs">{{ name }}</span>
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
