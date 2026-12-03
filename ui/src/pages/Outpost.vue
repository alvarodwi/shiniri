<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import { caseArt, challengerArt } from '@/components/gear/art'
import LevelUpSim from '@/components/outpost/LevelUpSim.vue'
import {
  CHALLENGER,
  HOURS,
  MAXED,
  MAX_BOXES,
  MAX_LEVEL,
  RESOURCES,
  boxValue,
  cleanCounts,
  perHour,
  readLatest,
  readLevelCosts,
  readLocal,
  readRates,
  saveLocal,
  settle,
  toLevel,
  total,
  wholeUpTo,
  type ChallengerOpen,
  type Counts,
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
// A new key: the old one held one count per box size, shared by every resource.
const STORAGE_KEY = 'shiniri.outpost.boxes'

// Per device and not logged: the counts are a scratchpad, so the sheet contract doesn't apply.
const readCounts = () => cleanCounts(readLocal(STORAGE_KEY))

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
const counts = ref<Counts>(readCounts())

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

watch(counts, (c) => saveLocal(STORAGE_KEY, c), { deep: true })

const rates = computed(() => (level.value === null ? undefined : table.value.get(level.value)))

// An emptied box reads as NaN; it counts as none.
const setCount = (r: Resource, hours: number, input: HTMLInputElement) =>
  (counts.value[r][hours] = wholeUpTo(input.valueAsNumber, MAX_BOXES))
const setChallenger = (k: ChallengerOpen, input: HTMLInputElement) =>
  (counts.value.challenger[k] = wholeUpTo(input.valueAsNumber, MAX_BOXES))
const setLevel = (input: HTMLInputElement) => (level.value = toLevel(input.valueAsNumber))

// Arrow keys move between the two tabs, as on the Log page.
function onTabKey(e: KeyboardEvent) {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  tab.value = tab.value === 'gen' ? 'sim' : 'gen'
  document.getElementById(`outpost-tab-${tab.value}`)?.focus()
}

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
          :tabindex="t.id === tab ? 0 : -1"
          :aria-controls="`outpost-panel-${t.id}`"
          class="focus flex min-h-11 items-center border-b-2 px-1 text-sm"
          :class="t.id === tab ? 'ink font-semibold' : 'ink-soft border-transparent'"
          :style="t.id === tab ? { borderColor: 'var(--gold)' } : undefined"
          @click="tab = t.id"
          @keydown="onTabKey"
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
            :max="MAX_LEVEL"
            step="1"
            class="input-line"
            @input="setLevel($event.target as HTMLInputElement)"
            @change="settle($event.target as HTMLInputElement, level)"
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
          <section class="rule flex flex-col gap-1 border-t pt-3 text-sm">
            <span class="field-label">Per hour (Tactics Academy maxed)</span>
            <p v-for="r in RESOURCES" :key="r" class="flex justify-between">
              <span>{{ LABEL[r] }}</span>
              <span>{{ n(perHour(rates[r], MAXED[r])) }}</span>
            </p>
          </section>

          <section class="rule flex flex-col gap-2 border-t pt-3 text-sm">
            <span class="field-label">Boxes</span>
            <!-- Each resource has its own boxes, opened separately, so every size gets a count per resource. -->
            <div
              class="grid grid-cols-[2.5rem_repeat(3,minmax(0,1fr))] items-start gap-x-3 gap-y-2"
            >
              <span aria-hidden="true" />
              <span
                v-for="r in RESOURCES"
                :key="r"
                class="ink-soft flex flex-col items-center text-xs"
              >
                <img :src="caseArt(r)" alt="" class="size-7 object-contain" />
                {{ LABEL[r] }}
              </span>
              <template v-for="h in [...HOURS].reverse()" :key="h">
                <span class="pt-2">{{ h }}H</span>
                <label v-for="r in RESOURCES" :key="r" class="flex flex-col">
                  <input
                    :value="counts[r][h] || ''"
                    type="number"
                    inputmode="numeric"
                    min="0"
                    :max="MAX_BOXES"
                    step="1"
                    placeholder="0"
                    :aria-label="`${h}H ${LABEL[r]} boxes`"
                    class="input-line w-full"
                    @input="setCount(r, h, $event.target as HTMLInputElement)"
                    @change="settle($event.target as HTMLInputElement, counts[r][h])"
                  />
                  <span class="ink-soft text-xs"
                    >{{ n(boxValue(rates![r], MAXED[r], h)) }} each</span
                  >
                </label>
              </template>
              <!-- Flat boxes, opened as battle data or core dust: a count under each, none for credits. -->
              <span class="col-span-full flex items-center gap-2 pt-2">
                <img :src="challengerArt" alt="" class="size-7 object-contain" />
                <span class="flex flex-col">
                  Challenger boxes
                  <span class="ink-soft text-xs">Each opens as Battle Data or Core Dust.</span>
                </span>
              </span>
              <span aria-hidden="true" />
              <span aria-hidden="true" />
              <label
                v-for="k in Object.keys(CHALLENGER) as ChallengerOpen[]"
                :key="k"
                class="flex flex-col"
              >
                <input
                  :value="counts.challenger[k] || ''"
                  type="number"
                  inputmode="numeric"
                  min="0"
                  :max="MAX_BOXES"
                  step="1"
                  placeholder="0"
                  :aria-label="`Challenger boxes opened as ${LABEL[k]}`"
                  class="input-line w-full"
                  @input="setChallenger(k, $event.target as HTMLInputElement)"
                  @change="settle($event.target as HTMLInputElement, counts.challenger[k])"
                />
                <span class="ink-soft text-xs">{{ n(CHALLENGER[k]) }} each</span>
              </label>
            </div>
          </section>

          <section class="rule flex flex-col gap-1 border-t pt-3 text-sm">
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
