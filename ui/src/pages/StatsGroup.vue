<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'

import GlossText from '@/components/GlossText.vue'
import GroupBody from '@/components/report/GroupBody.vue'
import PeriodPicker from '@/components/report/PeriodPicker.vue'
import { GROUPS } from '@/services/report'
import { REPORT_LOOK } from '@/services/stats/categoryLook'
import { useReportStore } from '@/stores/reportStore'

const store = useReportStore()
const route = useRoute()
const group = computed(() => GROUPS.find((g) => g.id === route.params.group))
// Reads this section only when it is opened; a group already read is not read again.
watch(group, (g) => g && store.show(g.id), { immediate: true })
</script>

<template>
  <main class="flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pb-10">
    <RouterLink to="/stats" class="focus ink-soft -mb-3 self-start pt-4 text-sm italic"
      >← Report</RouterLink
    >
    <template v-if="group">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="page-title flex items-center gap-3">
          <GlossText :text="group.title" />
          <span
            v-if="REPORT_LOOK[group.id]"
            class="emoji-sticker inline-block rotate-10 text-[1.75rem]"
            aria-hidden="true"
            >{{ REPORT_LOOK[group.id]!.emoji }}</span
          >
        </h2>
        <PeriodPicker />
      </div>
      <GroupBody :id="group.id" />
    </template>
    <p v-else class="ink-soft">No such section.</p>
  </main>
</template>
