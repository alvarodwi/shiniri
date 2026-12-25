<script setup lang="ts">
import { onMounted } from 'vue'

import GlossText from '@/components/GlossText.vue'
import GroupBody from '@/components/report/GroupBody.vue'
import PeriodPicker from '@/components/report/PeriodPicker.vue'
import StickyNote from '@/components/StickyNote.vue'
import { GROUPS, HERO } from '@/services/report'
import { REPORT_LOOK } from '@/services/stats/categoryLook'
import { useReportStore } from '@/stores/reportStore'

const store = useReportStore()
// The overview reads only the hero strip; each section reads on its own page. The period is kept
// while you move between them, and starts at the current year on a fresh visit.
onMounted(() => store.show(HERO.id))
</script>

<template>
  <main class="flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pb-10">
    <div class="flex flex-wrap items-center justify-between gap-3 pt-4">
      <h2 class="page-title flex items-center gap-3">
        Report
        <span class="emoji-sticker inline-block -rotate-8 text-[1.75rem]" aria-hidden="true"
          >📒</span
        >
      </h2>
      <PeriodPicker />
    </div>
    <section aria-label="Overview"><GroupBody :id="HERO.id" grid /></section>
    <h3 class="rule ink-soft border-t pt-4 text-xs font-semibold tracking-wide uppercase">
      Sections
    </h3>
    <nav aria-label="Sections" class="grid grid-cols-3 gap-3">
      <StickyNote
        v-for="(g, i) in GROUPS"
        :key="g.id"
        tag="RouterLink"
        :to="`/stats/${g.id}`"
        :index="i"
        :color="REPORT_LOOK[g.id]?.color"
        class="focus press flex min-h-24 flex-col items-center justify-center gap-2 !px-2 !py-3 text-center text-sm font-semibold"
      >
        <span
          class="emoji-sticker !text-2xl"
          :class="i % 2 ? 'rotate-10' : '-rotate-8'"
          aria-hidden="true"
          >{{ REPORT_LOOK[g.id]?.emoji }}</span><GlossText :text="g.title" />
      </StickyNote>
    </nav>
  </main>
</template>
