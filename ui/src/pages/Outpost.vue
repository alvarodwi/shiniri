<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import LevelUpSim from '@/components/outpost/LevelUpSim.vue'
import {
  HOURS,
  MAXED,
  RESOURCES,
  boxValue,
  perHour,
  readLatest,
  readLevelCosts,
  readRates,
  total,
  type Latest,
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
const latest = ref<Latest | null>(null)
const costs = ref(new Map<number, Rates>())
// LevelTable only feeds the level-up tab, so a bad read there must not take the page down.
const costsError = ref('')
const tab = ref<'gen' | 'sim'>('gen')
const TABS = [
  { id: 'gen', label: 'Resource gen' },
  { id: 'sim', label: 'Level-up sim' },
] as const
const level = ref<number | null>(null)
const counts = ref<Record<number, number>>(readCounts())

onMounted(async () => {
  try {
    const [rates, last, levelCosts] = await Promise.all([
      readRates(sheetsApi),
      readLatest(sheetsApi),
      readLevelCosts(sheetsApi).catch((e) => {
        costsError.value = e instanceof Error ? e.message : String(e)
        return new Map<number, Rates>()
      }),
    ])
    table.value = rates
    latest.value = last
    costs.value = levelCosts
    logged.value = level.value = last.outpostLevel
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
      <div role="tablist" aria-label="Outpost" class="rule flex gap-x-3 border-b">
        <button
          v-for="t in TABS"
          :id="`outpost-tab-${t.id}`"
          :key="t.id"
          type="button"
          role="tab"
          :aria-selected="t.id === tab"
          :aria-controls="`outpost-panel-${t.id}`"
          class="focus flex min-h-11 items-center border-b-2 px-1 text-sm"
          :class="t.id === tab ? 'ink font-semibold' : 'ink-soft border-transparent'"
          :style="t.id === tab ? { borderColor: 'var(--gold)' } : undefined"
          @click="tab = t.id"
        >
          {{ t.label }}
        </button>
      </div>

      <!-- v-show, so what you typed in one tab survives a look at the other. -->
      <div
        v-show="tab === 'sim'"
        id="outpost-panel-sim"
        role="tabpanel"
        aria-labelledby="outpost-tab-sim"
      >
        <p v-if="costsError" role="alert" class="text-accent-ink py-3">{{ costsError }}</p>
        <LevelUpSim
          v-else-if="latest"
          :latest="latest"
          :costs="costs"
          :rates="rates"
          :counts="counts"
        />
      </div>

      <div
        v-show="tab === 'gen'"
        id="outpost-panel-gen"
        role="tabpanel"
        aria-labelledby="outpost-tab-gen"
        class="flex flex-col gap-4"
      >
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
      </div>
    </template>
  </main>
</template>
