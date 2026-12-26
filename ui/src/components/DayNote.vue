<script setup lang="ts">
import { computed, watch } from 'vue'

import { useFormDays } from '@/stores/formDays'
import { gameDay } from '@/utils/gameDay'
import { prettyDate } from '@/utils/prettyDate'
import { useToday } from '@/utils/today'

// Sits under a form's date and keeps it right when the form stays open past the reset. An empty form
// moves on to the new day by itself. One with input keeps its date, as the runs may be from before the
// reset, and this says so. A date picked by hand holds until the next reset, then the same goes for it.
const props = defineProps<{
  // The form, by the id of its store.
  form: string
  dirty: boolean
  saving: boolean
  // Another kind of day than the game day.
  day?: () => string
}>()
const date = defineModel<string>('date', { required: true })

const readDay = () => (props.day ?? gameDay)()
const today = useToday(readDay)
const { setOn } = useFormDays()
// Nobody has touched the date yet, so it is the day its store was made.
setOn[props.form] ??= date.value
watch(
  date,
  () => {
    today.value = readDay()
    setOn[props.form] = today.value
  },
  { flush: 'sync' },
)

const old = computed(() => setOn[props.form] !== today.value && date.value !== today.value)
watch(
  [old, () => props.dirty, () => props.saving],
  () => {
    if (old.value && !props.dirty && !props.saving) date.value = today.value
  },
  { immediate: true },
)
</script>

<template>
  <p v-if="old && dirty && date" role="status" class="text-sm">
    This is for {{ prettyDate(date) }}. A new day has started since.
    <button
      type="button"
      class="focus relative font-semibold underline underline-offset-4 after:absolute after:inset-x-0 after:-inset-y-3 after:content-['']"
      @click="date = today"
    >
      Use today
    </button>
  </p>
</template>
