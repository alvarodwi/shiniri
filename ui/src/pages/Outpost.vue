<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import { caseArt, challengerArt, currencyArt, growthArt, supplyArt } from '@/components/gear/art'
import EachHint from '@/components/outpost/EachHint.vue'
import LevelUpSim from '@/components/outpost/LevelUpSim.vue'
import {
  CHALLENGER,
  HOURS,
  ICON,
  MAXED,
  MAX_BOXES,
  MAX_LEVEL,
  RESOURCES,
  SUPPLY_HOURS,
  boxValue,
  cleanCounts,
  fundsTotal,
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
const setSupply = (r: Resource, input: HTMLInputElement) =>
  (counts.value.supply[r] = wholeUpTo(input.valueAsNumber, MAX_BOXES))
const setGrowth = (hours: number, input: HTMLInputElement) =>
  (counts.value.growth[hours] = wholeUpTo(input.valueAsNumber, MAX_BOXES))
const setLevel = (input: HTMLInputElement) => (level.value = toLevel(input.valueAsNumber))

// Arrow keys move between the two tabs, as on the Log page.
function onTabKey(e: KeyboardEvent) {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  tab.value = tab.value === 'gen' ? 'sim' : 'gen'
  document.getElementById(`outpost-tab-${tab.value}`)?.focus()
}

// What one growth set gives: a box of each resource at the same hours (only read once rates exist).
const growthWorth = (hours: number) =>
  RESOURCES.map((r) => ({ r, each: boxValue(rates.value![r], MAXED[r], hours) }))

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
                  <EachHint :resource="r" :each="n(boxValue(rates![r], MAXED[r], h))" />
                </label>
              </template>
              <!-- Flat boxes, opened as battle data or core dust: a count under each, none for credits (the last column). -->
              <span class="col-span-full flex items-center gap-2 pt-2">
                <img :src="challengerArt" alt="" class="size-7 object-contain" />
                <span class="flex flex-col">
                  Challenger boxes
                  <span class="ink-soft text-xs">Each opens as Battle Data or Core Dust.</span>
                </span>
              </span>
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
                <EachHint :resource="k" :each="n(CHALLENGER[k])" />
              </label>
            </div>
          </section>

          <section class="rule flex flex-col gap-1 border-t pt-3 text-sm">
            <span class="field-label">Total from your boxes</span>
            <p v-for="r in RESOURCES" :key="r" class="flex justify-between">
              <CurrencyLabel :currency="ICON[r]">{{ LABEL[r] }}</CurrencyLabel>
              <span>{{ n(total(rates, counts, r)) }}</span>
            </p>
          </section>

          <!-- Kept locked and opened together at a level-up event, so they get their own totals, folded away until wanted. -->
          <details class="fold rule border-t pt-1 text-sm">
            <summary class="focus flex min-h-11 cursor-pointer items-center gap-2">
              <span class="field-label">Investment funds</span>
              <span class="ink-soft">Locked until a level-up event</span>
              <span class="fold-caret i-ph-caret-down-bold ink-soft ml-auto" aria-hidden="true" />
            </summary>
            <div class="flex flex-col gap-3 pt-2">
              <!-- A CG supply box opens as one box of a resource, so a count under each. -->
              <div
                class="grid grid-cols-[2.5rem_repeat(3,minmax(0,1fr))] items-start gap-x-3 gap-y-2"
              >
                <span class="col-span-full flex items-center gap-2">
                  <img :src="supplyArt" alt="" class="size-7 object-contain" />
                  <span class="flex flex-col">
                    CG supply boxes
                    <span class="ink-soft text-xs">Each opens as one box of a resource.</span>
                  </span>
                </span>
                <span aria-hidden="true" />
                <label v-for="r in RESOURCES" :key="r" class="flex flex-col">
                  <span class="ink-soft text-xs">{{ SUPPLY_HOURS[r] }}H {{ LABEL[r] }}</span>
                  <input
                    :value="counts.supply[r] || ''"
                    type="number"
                    inputmode="numeric"
                    min="0"
                    :max="MAX_BOXES"
                    step="1"
                    placeholder="0"
                    :aria-label="`CG supply boxes opened as ${SUPPLY_HOURS[r]}H ${LABEL[r]}`"
                    class="input-line w-full"
                    @input="setSupply(r, $event.target as HTMLInputElement)"
                    @change="settle($event.target as HTMLInputElement, counts.supply[r])"
                  />
                  <EachHint
                    :resource="r"
                    :each="n(boxValue(rates![r], MAXED[r], SUPPLY_HOURS[r]))"
                  />
                </label>
              </div>

              <!-- A growth set gives a box of every resource, so one count per size. -->
              <div class="flex flex-col gap-2">
                <span class="flex items-center gap-2">
                  <img :src="growthArt" alt="" class="size-7 object-contain" />
                  <span class="flex flex-col">
                    Growth sets
                    <span class="ink-soft text-xs">Each gives one box of every resource.</span>
                  </span>
                </span>
                <label
                  v-for="h in [...HOURS].reverse()"
                  :key="h"
                  class="grid grid-cols-[2.5rem_5rem_minmax(0,1fr)] items-center gap-x-3"
                >
                  <span>{{ h }}H</span>
                  <input
                    :value="counts.growth[h] || ''"
                    type="number"
                    inputmode="numeric"
                    min="0"
                    :max="MAX_BOXES"
                    step="1"
                    placeholder="0"
                    :aria-label="`${h}H growth sets`"
                    class="input-line w-full"
                    @input="setGrowth(h, $event.target as HTMLInputElement)"
                    @change="settle($event.target as HTMLInputElement, counts.growth[h])"
                  />
                  <span class="ink-soft flex flex-wrap gap-x-2 text-xs">
                    <span
                      v-for="w in growthWorth(h)"
                      :key="w.r"
                      class="inline-flex items-center gap-1"
                    >
                      <img
                        :src="currencyArt(w.r)"
                        :alt="LABEL[w.r]"
                        class="size-4 object-contain"
                      />
                      {{ n(w.each) }}
                    </span>
                  </span>
                </label>
              </div>

              <div class="rule flex flex-col gap-1 border-t pt-3">
                <span class="field-label">Total from investment funds</span>
                <p v-for="r in RESOURCES" :key="r" class="flex justify-between">
                  <CurrencyLabel :currency="ICON[r]">{{ LABEL[r] }}</CurrencyLabel>
                  <span>{{ n(fundsTotal(rates, counts, r)) }}</span>
                </p>
              </div>
            </div>
          </details>
        </template>
      </div>
    </template>
  </main>
</template>
