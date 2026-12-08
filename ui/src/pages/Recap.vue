<script setup lang="ts">
import { onMounted } from 'vue'

import StickyNote from '@/components/StickyNote.vue'
import { formatDate } from '@/services/stats/format'
import { useRecapStore } from '@/stores/recapStore'

const store = useRecapStore()
onMounted(() => store.load())
</script>

<template>
  <main class="flex w-full max-w-3xl flex-col gap-4 px-4 pb-10">
    <header class="flex flex-col gap-1 pt-4">
      <p class="running-head">Journal</p>
      <h2 class="page-title">Recap</h2>
    </header>

    <p v-if="store.state.status === 'loading'" role="status" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else-if="store.state.status === 'error'">
      <p role="alert" class="py-4">{{ store.state.error }}</p>
      <button type="button" class="focus press" @click="store.load()">Retry</button>
    </template>
    <p v-else-if="!store.state.recap" class="ink-soft py-8">Needs two daily snapshots</p>
    <template v-else>
      <p class="ink-soft text-sm">As of {{ formatDate(store.state.recap.asOf) }}</p>
      <div class="grid gap-4 sm:grid-cols-2">
        <StickyNote
          v-for="(c, i) in store.state.recap.columns"
          :key="c.title"
          :index="i"
          class="flex flex-col gap-3"
        >
          <h3 class="font-semibold">{{ c.title }} · {{ c.span }}</h3>
          <section v-for="s in c.sections" :key="s.title">
            <h4 class="ink-soft text-xs font-semibold tracking-wide uppercase">{{ s.title }}</h4>
            <p v-if="!s.rows.length" class="ink-soft text-sm">No change</p>
            <ul v-else class="text-sm">
              <li v-for="r in s.rows" :key="r.label" class="flex justify-between gap-3">
                <span>{{ r.label }}</span>
                <span>{{ r.value === null ? r.change : `${r.value} (${r.change})` }}</span>
              </li>
            </ul>
          </section>
        </StickyNote>
      </div>
    </template>
  </main>
</template>
