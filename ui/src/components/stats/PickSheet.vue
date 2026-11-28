<script setup lang="ts">
import { computed } from 'vue'

import SearchList from '@/components/stats/SearchList.vue'
import SheetShell from '@/components/stats/SheetShell.vue'
import { CATEGORIES, FACTS } from '@/services/stats/facts'
import { usePickerStore } from '@/stores/pickerStore'
import { useStatsStore } from '@/stores/statsStore'

const stats = useStatsStore()
const store = usePickerStore()
const categories = CATEGORIES.filter((c) => FACTS.some((f) => f.category === c))
const facts = computed(() => FACTS.filter((f) => !store.category || f.category === store.category))
const pickTitle = (title: string) => store.pickFact(facts.value.find((f) => f.title === title)) // titles are unique per category
const loading = computed(() => stats.card.status === 'loading')
</script>

<template>
  <SheetShell
    v-if="store.sheet"
    :title="store.sheet.step === 'category' ? 'Category' : (store.category ?? 'Fact')"
    label="Pick a fact"
    @close="store.closePicker()"
  >
    <template #actions>
      <button
        v-if="store.sheet.step === 'fact'"
        type="button"
        class="btn-line"
        @click="store.openPicker()"
      >
        <span
          class="i-ph-caret-left-bold mr-1 inline-block align-[-0.15em]"
          aria-hidden="true"
        />Categories
      </button>
      <button
        v-if="!loading"
        type="button"
        class="btn-line"
        @click="store.sheet.step === 'category' ? store.pickCategory() : store.pickFact()"
      >
        <span
          class="i-ph-dice-five-bold mr-1 inline-block align-[-0.15em]"
          aria-hidden="true"
        />Random
      </button>
    </template>
    <p v-if="loading" class="ink-soft py-2">Reading…</p>
    <div v-else-if="store.sheet.step === 'category'" class="grid grid-cols-2 gap-2">
      <button
        v-for="c in categories"
        :key="c"
        type="button"
        class="btn-line paper text-left"
        @click="store.pickCategory(c)"
      >
        {{ c }}
      </button>
    </div>
    <SearchList v-else rows :options="facts.map((f) => f.title)" label="facts" @pick="pickTitle" />
  </SheetShell>
</template>
