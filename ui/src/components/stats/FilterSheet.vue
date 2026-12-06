<script setup lang="ts">
import DateRangeInput from '@/components/stats/DateRangeInput.vue'
import SearchList from '@/components/stats/SearchList.vue'
import SheetShell from '@/components/stats/SheetShell.vue'
import type { Filter } from '@/services/stats/facts'

// The editor of one filter, as a sheet like every other picker. No value = random.
// It fits its options; a searchable list (over 12, see SearchList) keeps the tall sheet so the
// search box stays above the phone keyboard and the sheet doesn't jump as matches narrow.
defineProps<{ filter: Filter; options: string[]; value?: string }>()
const emit = defineEmits<{ pick: [value?: string]; close: [] }>()
</script>

<template>
  <SheetShell
    :title="filter.label"
    :label="`Choose ${filter.label}`"
    :fit="options.length <= 12"
    @close="emit('close')"
  >
    <template #actions>
      <button type="button" class="btn-tape focus" @click="emit('pick')">
        <span class="tape-emoji -rotate-12" aria-hidden="true">🎲</span>Random
      </button>
    </template>
    <DateRangeInput
      v-if="filter.kind === 'dateRange'"
      :options="options"
      :value="value"
      @pick="(v) => emit('pick', v)"
    />
    <SearchList
      v-else
      pin-any
      :options="options"
      :label="filter.label"
      :selected="value"
      @pick="(v) => emit('pick', v)"
    />
  </SheetShell>
</template>
