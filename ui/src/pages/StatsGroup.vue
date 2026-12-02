<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'

import GlossText from '@/components/GlossText.vue'
import GroupBody from '@/components/report/GroupBody.vue'
import PeriodPicker from '@/components/report/PeriodPicker.vue'
import { GROUPS } from '@/services/report'
import { useReportStore } from '@/stores/reportStore'

const store = useReportStore()
const route = useRoute()
const group = computed(() => GROUPS.find((g) => g.id === route.params.group))
// Reads this section only when it is opened; a group already read is not read again.
watch(group, (g) => g && store.show(g.id), { immediate: true })
</script>

<template>
  <main class="flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pb-8">
    <RouterLink to="/stats" class="ink-soft pt-4 text-sm">← Stats</RouterLink>
    <template v-if="group">
      <div class="flex items-center justify-between gap-3">
        <h2 class="page-title"><GlossText :text="group.title" /></h2>
        <PeriodPicker />
      </div>
      <GroupBody :id="group.id" />
    </template>
    <p v-else class="ink-soft">No such section.</p>
  </main>
</template>
