<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'

import SearchList from '@/components/stats/SearchList.vue'
import SheetShell from '@/components/stats/SheetShell.vue'
import StickyNote from '@/components/StickyNote.vue'
import { CATEGORY_LOOK } from '@/services/stats/categoryLook'
import { CATEGORIES, FACTS } from '@/services/stats/facts'
import { usePickerStore } from '@/stores/pickerStore'
import { useStatsStore } from '@/stores/statsStore'

const stats = useStatsStore()
const store = usePickerStore()
const categories = CATEGORIES.filter((c) => FACTS.some((f) => f.category === c))
const facts = computed(() => FACTS.filter((f) => !store.category || f.category === store.category))
const pickTitle = (title: string) => store.pickFact(facts.value.find((f) => f.title === title)) // titles are unique per category
const loading = computed(() => stats.card.status === 'loading')

// What was tapped goes away with its step, and the focus with it. Esc only works from inside the sheet.
const shell = useTemplateRef('shell')
watch(
  [() => store.sheet?.step, loading],
  () => {
    if (document.activeElement === document.body) shell.value?.dialog?.focus()
  },
  { flush: 'post' },
)
</script>

<template>
  <SheetShell
    v-if="store.sheet"
    ref="shell"
    :title="store.sheet.step === 'category' ? 'Category' : (store.category ?? 'Fact')"
    label="Pick a fact"
    @close="store.closePicker()"
  >
    <template #actions>
      <button
        v-if="store.sheet.step === 'fact'"
        type="button"
        class="btn-tape focus"
        @click="store.openPicker()"
      >
        <span class="tape-emoji rotate-6" aria-hidden="true">👈</span>Categories
      </button>
      <button
        v-if="!loading"
        type="button"
        class="btn-tape focus"
        @click="store.sheet.step === 'category' ? store.pickCategory() : store.pickFact()"
      >
        <span class="tape-emoji -rotate-12" aria-hidden="true">🎲</span>Random
      </button>
    </template>
    <p v-if="loading" class="ink-soft py-2">
      <span class="emoji-sticker mr-2 inline-block -rotate-6" aria-hidden="true">📖</span>Reading…
    </p>
    <div v-else-if="store.sheet.step === 'category'" class="grid grid-cols-2 gap-4 pt-2 pb-2">
      <StickyNote
        v-for="(c, i) in categories"
        :key="c"
        tag="button"
        type="button"
        :index="i"
        :color="CATEGORY_LOOK[c].color"
        class="focus press flex min-h-16 items-center gap-3 !py-4 text-left text-base font-semibold"
        @click="store.pickCategory(c)"
      >
        <span
          class="emoji-sticker !text-2xl"
          :class="i % 2 ? 'rotate-10' : '-rotate-8'"
          aria-hidden="true"
          >{{ CATEGORY_LOOK[c].emoji }}</span>{{ c }}
      </StickyNote>
    </div>
    <SearchList v-else rows :options="facts.map((f) => f.title)" label="facts" @pick="pickTitle" />
  </SheetShell>
</template>
