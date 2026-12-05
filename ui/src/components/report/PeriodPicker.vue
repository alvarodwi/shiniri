<script setup lang="ts">
import { periodOptions } from '@/services/report/engine'
import { useReportStore } from '@/stores/reportStore'
import { gameDay } from '@/utils/gameDay'

const store = useReportStore()
const periods = periodOptions(gameDay(new Date()))
</script>

<template>
  <label class="flex items-center gap-2">
    <span class="field-label">Period</span>
    <select
      class="input-line w-auto tabular-nums"
      :value="store.period"
      @change="store.setPeriod(($event.target as HTMLSelectElement).value)"
    >
      <option v-for="p in periods" :key="p" :value="p">{{ p }}</option>
    </select>
  </label>
</template>
