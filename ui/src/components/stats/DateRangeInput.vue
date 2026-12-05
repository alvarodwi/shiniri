<script setup lang="ts">
import { computed, ref } from 'vue'

import TapGroup from '@/components/TapGroup.vue'
import { ANY_PERIOD, RANGE_PRESETS, customRange, dateFields } from '@/services/stats/ranges'
import { gameDay } from '@/utils/gameDay'

const props = defineProps<{ options: string[]; value?: string }>()
const emit = defineEmits<{ pick: [range: string] }>()

const today = gameDay()
// The fields show the current choice; the panel is rebuilt after every pick.
const [start, end] = dateFields(props.value, today)
const from = ref(start)
const to = ref(end)
const customOk = computed(
  () => from.value !== '' && to.value !== '' && from.value <= to.value && from.value <= today,
)

const groups = computed(() =>
  [
    { label: '', options: [ANY_PERIOD] },
    { label: 'Quick', options: props.options.filter((o) => RANGE_PRESETS.includes(o)) },
    { label: 'Years', options: props.options.filter((o) => o.startsWith('in ')) },
  ].filter((g) => g.options.length),
)

const head = 'running-head'
const tap = (list: string[]) => list.map((o) => ({ value: o, label: o }))
const field = 'input-line w-full'
</script>

<template>
  <div v-for="g in groups" :key="g.label" class="flex flex-col gap-1">
    <p v-if="g.label" :class="head">{{ g.label }}</p>
    <TapGroup
      :options="tap(g.options)"
      :selected="value ?? null"
      :label="g.label || 'Period'"
      @pick="(o) => emit('pick', o)"
    />
  </div>
  <form
    class="flex flex-col gap-1"
    @submit.prevent="customOk && emit('pick', customRange(from, to, today))"
  >
    <p :class="head">Custom</p>
    <div class="grid grid-cols-2 gap-2">
      <label class="text-sm"
        >From<input v-model="from" type="date" :max="today" :class="field"
      /></label>
      <label class="text-sm"
        >To<input v-model="to" type="date" :max="today" :class="field"
      /></label>
    </div>
    <button
      type="submit"
      class="btn-tape focus self-start disabled:opacity-45"
      :disabled="!customOk"
    >
      <span class="tape-emoji rotate-6" aria-hidden="true">📅</span>Use these dates
    </button>
  </form>
</template>
