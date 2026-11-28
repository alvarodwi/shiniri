<script setup lang="ts">
import DateRangeInput from '@/components/stats/DateRangeInput.vue'
import SearchList from '@/components/stats/SearchList.vue'
import SheetShell from '@/components/stats/SheetShell.vue'
import type { Filter } from '@/services/stats/facts'

// The editor of one filter, as a sheet like every other picker. No value = random.
defineProps<{ filter: Filter; options: string[]; value?: string }>()
const emit = defineEmits<{ pick: [value?: string]; close: [] }>()
</script>

<template>
  <SheetShell :title="filter.label" :label="`Choose ${filter.label}`" @close="emit('close')">
    <template #actions>
      <button type="button" class="btn-line" @click="emit('pick')">
        <span
          class="i-ph-dice-five-bold mr-1 inline-block align-[-0.15em]"
          aria-hidden="true"
        />Random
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
