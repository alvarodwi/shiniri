<script setup lang="ts">
import { ref } from 'vue'

import ChapterTabs from '@/components/ChapterTabs.vue'
import RecapGacha from '@/pages/RecapGacha.vue'
import RecapJournal from '@/pages/RecapJournal.vue'

const OPTIONS = [
  { value: 'journal', label: 'Journal' },
  { value: 'gacha', label: 'Gacha' },
]
const pages = { journal: RecapJournal, gacha: RecapGacha }
const current = ref<keyof typeof pages>('journal')
</script>

<template>
  <main class="flex w-full max-w-3xl flex-col gap-4 px-4 pb-10">
    <header class="flex flex-col gap-1 pt-4">
      <p class="running-head">Stats</p>
      <h2 class="page-title">Recap</h2>
      <ChapterTabs
        id="recap"
        label="Recap of"
        :options="OPTIONS"
        :selected="current"
        @pick="current = $event as keyof typeof pages"
      />
    </header>
    <div :id="`recap-panel-${current}`" role="tabpanel" :aria-labelledby="`recap-tab-${current}`">
      <KeepAlive>
        <component :is="pages[current]" />
      </KeepAlive>
    </div>
  </main>
</template>
