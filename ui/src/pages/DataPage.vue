<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { ttlOf } from '@/config/readTtl'
import type { CachedTab } from '@/services/google/readCache'
import { readCache } from '@/stores/authStore'

const tabs = ref<CachedTab[]>([])
const loaded = ref(false)
const now = ref(Date.now())

async function load() {
  tabs.value = await readCache.tabs()
  now.value = Date.now()
  loaded.value = true
}

function span(ms: number) {
  const min = Math.max(0, Math.round(ms / 60000))
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`
}
const tier = (tab: string) => `${ttlOf(tab) / 3600000} h`

async function refresh(tab: string) {
  await readCache.dropTabs([tab])
  await load()
}
async function refreshAll() {
  await readCache.clear()
  await load()
}
onMounted(load)
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-16">
    <div class="flex items-center gap-3 pt-2">
      <h2 class="page-title">Data</h2>
      <button
        type="button"
        class="btn-tape focus ml-auto disabled:opacity-45"
        :disabled="!tabs.length"
        @click="refreshAll"
      >
        <span class="tape-emoji rotate-8" aria-hidden="true">🔄</span>
        Refresh all
      </button>
    </div>
    <p class="ink-soft pt-2 text-sm">
      Reads kept on this device so the pages don't hit Google's rate limit. Refresh drops a copy;
      the next visit reads the sheet again.
    </p>
    <p v-if="loaded && !tabs.length" class="ink-soft py-6">Nothing cached on this device.</p>
    <ul v-else class="flex flex-col pt-3">
      <li v-for="t in tabs" :key="t.tab" class="rule flex items-center gap-3 border-b py-2.5">
        <span class="min-w-0 flex-1">
          <span class="block font-bold">{{ t.tab }}</span>
          <span class="ink-soft block text-sm italic tabular-nums">
            {{ tier(t.tab) }} · read {{ span(now - t.readAt) }} ago ·
            {{ t.expiresAt > now ? `expires in ${span(t.expiresAt - now)}` : 'expired' }}
          </span>
        </span>
        <button
          type="button"
          class="btn-line"
          :aria-label="`Refresh ${t.tab}`"
          @click="refresh(t.tab)"
        >
          Refresh
        </button>
      </li>
    </ul>
  </main>
</template>
