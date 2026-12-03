<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import {
  HOURS,
  MAXED,
  RESOURCES,
  boxValue,
  perHour,
  readOutpostLevel,
  readRates,
  total,
  type Rates,
  type Resource,
} from '@/services/outpost/outpost'
import { sheetsApi } from '@/stores/authStore'

const LABEL: Record<Resource, string> = {
  credits: 'Credits',
  battleData: 'Battle Data',
  coreDust: 'Core Dust',
}
const STORAGE_KEY = 'shiniri.outpost.counts'

// Per device and not logged: the counts are a scratchpad, so the sheet contract doesn't apply.
function readCounts(): Record<number, number> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
  } catch {
    return {}
  }
}

const status = ref<'loading' | 'ready' | 'error'>('loading')
const error = ref('')
const table = ref(new Map<number, Rates>())
const logged = ref<number | null>(null)
const level = ref<number | null>(null)
const counts = ref<Record<number, number>>(readCounts())

onMounted(async () => {
  try {
    const [rates, last] = await Promise.all([readRates(sheetsApi), readOutpostLevel(sheetsApi)])
    table.value = rates
    logged.value = level.value = last
    status.value = 'ready'
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
    status.value = 'error'
  }
})

watch(counts, (c) => localStorage.setItem(STORAGE_KEY, JSON.stringify(c)), { deep: true })

const rates = computed(() => (level.value === null ? undefined : table.value.get(level.value)))

// An emptied box reads as NaN; it counts as none.
const setCount = (hours: number, input: HTMLInputElement) =>
  (counts.value[hours] = Math.max(0, Math.floor(input.valueAsNumber) || 0))
const setLevel = (input: HTMLInputElement) => (level.value = input.valueAsNumber || null)

const n = (x: number) => Math.floor(x).toLocaleString('en-US')
</script>

<template>
  <main class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <h2 class="page-title pt-4">Outpost</h2>

    <p v-if="status === 'loading'" class="ink-soft py-8">Reading the sheet…</p>
    <p v-else-if="status === 'error'" role="alert" class="text-accent-ink py-3">{{ error }}</p>
    <template v-else>
      <label class="flex flex-col gap-1 text-sm">
        <span class="field-label">Outpost level</span>
        <input
          :value="level ?? ''"
          type="number"
          inputmode="numeric"
          min="1"
          class="input-line"
          @input="setLevel($event.target as HTMLInputElement)"
        />
        <span class="ink-soft">
          {{
            logged === null ? 'No level logged in Profile.' : `Last logged in Profile: ${logged}.`
          }}
        </span>
      </label>

      <p v-if="level !== null && !rates" class="text-accent-ink text-sm">
        Metadata has no rates for level {{ level }}.
      </p>

      <template v-if="rates">
        <section class="flex flex-col gap-1 text-sm">
          <span class="field-label">Per hour (Tactics Academy maxed)</span>
          <p v-for="r in RESOURCES" :key="r" class="flex justify-between">
            <span>{{ LABEL[r] }}</span>
            <span>{{ n(perHour(rates[r], MAXED[r])) }}</span>
          </p>
        </section>

        <section class="flex flex-col gap-2 text-sm">
          <span class="field-label">Boxes</span>
          <div v-for="h in HOURS" :key="h" class="flex items-center gap-3">
            <span class="w-10">{{ h }}H</span>
            <input
              :value="counts[h] || ''"
              type="number"
              inputmode="numeric"
              min="0"
              placeholder="0"
              :aria-label="`${h}H boxes`"
              class="input-line w-20"
              @input="setCount(h, $event.target as HTMLInputElement)"
            />
            <span class="ink-soft ml-auto text-right">
              {{ RESOURCES.map((r) => n(boxValue(rates![r], MAXED[r], h))).join(' · ') }}
            </span>
          </div>
        </section>

        <section class="flex flex-col gap-1 text-sm">
          <span class="field-label">Total from your boxes</span>
          <p v-for="r in RESOURCES" :key="r" class="flex justify-between">
            <span>{{ LABEL[r] }}</span>
            <span>{{ n(total(rates, counts, r)) }}</span>
          </p>
        </section>
      </template>
    </template>
  </main>
</template>
