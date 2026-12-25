<script setup lang="ts">
import { ref } from 'vue'

import ChapterTabs from '@/components/ChapterTabs.vue'
import RecapGachaPage from '@/pages/RecapGachaPage.vue'
import RecapJournalPage from '@/pages/RecapJournalPage.vue'

const OPTIONS = [
  { value: 'journal', label: 'Journal' },
  { value: 'gacha', label: 'Gacha' },
]
const pages = { journal: RecapJournalPage, gacha: RecapGachaPage }
const current = ref<keyof typeof pages>('journal')
// One span for both tabs: Month on Journal stays Month on Gacha.
const period = ref('Week')
</script>

<template>
  <main class="recap flex w-full max-w-3xl flex-col gap-4 px-4 pb-10">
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
        <component :is="pages[current]" v-model:period="period" />
      </KeepAlive>
    </div>
  </main>
</template>

<style scoped>
/* The tilted stickers overhang the note; clip (not hidden) so the page never pans sideways. */
.recap {
  overflow-x: clip;
}
</style>
