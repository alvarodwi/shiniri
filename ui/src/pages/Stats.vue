<script setup lang="ts">
import { onMounted } from 'vue'

import GlossText from '@/components/GlossText.vue'
import GroupBody from '@/components/report/GroupBody.vue'
import PeriodPicker from '@/components/report/PeriodPicker.vue'
import { GROUPS, HERO } from '@/services/report'
import { useReportStore } from '@/stores/reportStore'

const store = useReportStore()
// The overview reads only the hero strip; each section reads on its own page. The period is kept
// while you move between them, and starts at the current year on a fresh visit.
onMounted(() => store.show(HERO.id))
</script>

<template>
  <main class="flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pb-8">
    <div class="flex items-center justify-between gap-3 py-4">
      <h2 class="page-title">Stats</h2>
      <PeriodPicker />
    </div>
    <section aria-label="Overview"><GroupBody :id="HERO.id" grid /></section>
    <nav aria-label="Sections" class="flex flex-col">
      <RouterLink
        v-for="g in GROUPS"
        :key="g.id"
        :to="`/stats/${g.id}`"
        class="border-b border-dotted py-3 text-lg font-semibold"
      >
        <GlossText :text="g.title" hover />
      </RouterLink>
    </nav>
  </main>
</template>
