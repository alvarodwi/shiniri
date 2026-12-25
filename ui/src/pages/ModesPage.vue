<script setup lang="ts">
import { onMounted, ref } from 'vue'

import ChapterTabs from '@/components/ChapterTabs.vue'
import { MOLD_TAB, PROFILE_TAB } from '@/config/sheets'
import ModesProgressPage from '@/pages/ModesProgressPage.vue'
import ModesSimPage from '@/pages/ModesSimPage.vue'
import { readModes, type Modes } from '@/services/modes/modes'
import { cachedSheetsApi, readCache } from '@/stores/authStore'
import { gameDay } from '@/utils/gameDay'

const VIEWS = [
  { value: 'progress', label: 'Progress' },
  { value: 'sim', label: 'Tower Sim' },
]
const current = ref('progress')
const modes = ref<Modes | null>(null)
const error = ref('')
const reading = ref(false)

async function load() {
  reading.value = true
  try {
    modes.value = await readModes(cachedSheetsApi, gameDay())
    error.value = ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    reading.value = false
  }
}
// The read cache keeps these tabs for hours, so a refresh drops them first.
async function refresh() {
  await readCache.dropTabs([MOLD_TAB.tab, PROFILE_TAB.tab])
  await load()
}
onMounted(load)
</script>

<template>
  <main class="flex w-full max-w-3xl flex-col gap-4 px-4 pb-10">
    <header class="flex flex-col pt-4">
      <p class="running-head">Journal</p>
      <h2 class="sr-only">Modes</h2>
      <ChapterTabs
        id="modes"
        label="Modes"
        :options="VIEWS"
        :selected="current"
        @pick="current = $event"
      />
    </header>
    <div v-if="error" role="alert" class="flex flex-col items-start gap-3 py-3">
      <p class="text-accent-ink">Couldn't read the sheet: {{ error }}</p>
      <button
        type="button"
        class="btn-tape focus disabled:opacity-45"
        :disabled="reading"
        @click="refresh"
      >
        {{ reading ? 'Reading…' : 'Try again' }}
      </button>
    </div>
    <p v-else-if="!modes" role="status" class="ink-soft py-8">Reading the sheet…</p>
    <div
      v-else
      :id="`modes-panel-${current}`"
      role="tabpanel"
      :aria-labelledby="`modes-tab-${current}`"
    >
      <!-- Kept alive, so the mold count and the filled tracks survive a tab switch. -->
      <KeepAlive>
        <ModesProgressPage
          v-if="current === 'progress'"
          :modes="modes"
          :reading="reading"
          @refresh="refresh"
        />
        <ModesSimPage v-else :modes="modes" :reading="reading" @refresh="refresh" />
      </KeepAlive>
    </div>
  </main>
</template>
