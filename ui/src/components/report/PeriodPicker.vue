<script setup lang="ts">
import { periodOptions } from '@/services/report/engine'
import { useReportStore } from '@/stores/reportStore'
import { gameDay } from '@/utils/gameDay'

const store = useReportStore()
const periods = periodOptions(gameDay(new Date()))
</script>

<template>
  <label class="flex items-center gap-2 text-sm">
    <span class="ink-soft">Period</span>
    <select
      class="btn-line paper"
      :value="store.period"
      @change="store.setPeriod(($event.target as HTMLSelectElement).value)"
    >
      <option v-for="p in periods" :key="p" :value="p">{{ p }}</option>
    </select>
  </label>
</template>
