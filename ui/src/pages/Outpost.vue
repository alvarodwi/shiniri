<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import { caseArt, challengerArt, growthArt, supplyArt } from '@/components/gear/art'
import CountInput from '@/components/outpost/CountInput.vue'
import CurrencyAmount from '@/components/outpost/CurrencyAmount.vue'
import EachHint from '@/components/outpost/EachHint.vue'
import LevelUpSim from '@/components/outpost/LevelUpSim.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import {
  CHALLENGER,
  CURRENCY,
  HOURS,
  LABEL,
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
  type ChallengerOpen,
  type Counts,
  type Latest,
  type Rates,
  type Resource,
} from '@/services/outpost/outpost'
import { sheetsApi } from '@/stores/authStore'
import { stickerStyle } from '@/utils/sticker'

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

const TOTAL_MODES = [
  { value: 'boxes', label: 'Boxes' },
  { value: 'funds', label: '+ Funds' },
] as const
type TotalMode = (typeof TOTAL_MODES)[number]['value']
const totalMode = ref<TotalMode>('boxes')
// Only read once rates exist.
const grandTotal = (r: Resource) =>
  total(rates.value!, counts.value, r) +
  (totalMode.value === 'funds' ? fundsTotal(rates.value!, counts.value, r) : 0)

const n = (x: number) => Math.floor(x).toLocaleString('en-US')
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-24">
    <header class="flex flex-col gap-1 pt-4">
      <p class="running-head">Journal</p>
      <h2 class="page-title text-center">Outpost</h2>
    </header>

    <p v-if="status === 'loading'" role="status" class="ink-soft py-8">Reading the sheet…</p>
    <p v-else-if="status === 'error'" role="alert" class="text-accent-ink py-3">{{ error }}</p>
    <template v-else>
      <div role="tablist" aria-label="Outpost" class="flex justify-center gap-x-6 pt-3">
        <button
          v-for="t in TABS"
          :id="`outpost-tab-${t.id}`"
          :key="t.id"
          type="button"
          role="tab"
          :aria-selected="t.id === tab"
          :tabindex="t.id === tab ? 0 : -1"
          :aria-controls="`outpost-panel-${t.id}`"
          class="focus flex min-h-11 items-center border-b-[1.5px] px-1"
          :class="t.id === tab ? 'ink border-current font-semibold' : 'ink-soft border-transparent'"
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
        class="pt-5"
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
        class="flex flex-col gap-6 pt-5"
      >
        <StickyNote :index="0" class="flex flex-col gap-1 text-sm" aria-label="Outpost level">
          <label for="outpost-level" class="field-label pt-1">Outpost level</label>
          <input
            id="outpost-level"
            :value="level ?? ''"
            type="number"
            inputmode="numeric"
            min="1"
            :max="MAX_LEVEL"
            step="1"
            class="input-line w-full"
            @input="setLevel($event.target as HTMLInputElement)"
            @change="settle($event.target as HTMLInputElement, level)"
          />
          <span class="ink-soft">
            {{
              logged === null ? 'No level logged in Profile.' : `Last logged in Profile: ${logged}.`
            }}
          </span>
          <template v-if="rates">
            <span class="field-label pt-3">Per hour (Tactics Academy maxed)</span>
            <p v-for="r in RESOURCES" :key="r" class="flex justify-between tabular-nums">
              <span>{{ LABEL[r] }}</span>
              <span>{{ n(perHour(rates[r], MAXED[r])) }}</span>
            </p>
          </template>
        </StickyNote>

        <p v-if="level !== null && !rates" role="alert" class="text-accent-ink text-sm">
          Metadata has no rates for level {{ level }}.
        </p>

        <template v-if="rates">
          <StickyNote :index="1" class="flex flex-col gap-2 text-sm" aria-label="Boxes">
            <span class="field-label pt-1">Boxes</span>
            <!-- Each resource has its own boxes, opened separately, so every size gets a count per resource. -->
            <div
              class="grid grid-cols-[2.25rem_repeat(3,minmax(0,1fr))] items-start gap-x-2.5 gap-y-2"
            >
              <span aria-hidden="true" />
              <span v-for="(r, i) in RESOURCES" :key="r" class="flex flex-col items-center text-xs">
                <img
                  :src="caseArt(r)"
                  alt=""
                  class="sticker mb-1 size-9 object-contain"
                  :style="stickerStyle(i + 1)"
                />
                {{ LABEL[r] }}
              </span>
              <template v-for="h in [...HOURS].reverse()" :key="h">
                <span class="pt-3 tabular-nums">{{ h }}H</span>
                <label v-for="r in RESOURCES" :key="r" class="flex flex-col">
                  <CountInput
                    v-model="counts[r][h]"
                    :max="MAX_BOXES"
                    :aria-label="`${h}H ${LABEL[r]} boxes`"
                  />
                  <EachHint :resource="r" :each="n(boxValue(rates![r], MAXED[r], h))" />
                </label>
              </template>
            </div>
          </StickyNote>

          <!-- Flat boxes, opened as battle data or core dust: a count under each. -->
          <StickyNote :index="2" class="flex flex-col gap-2 text-sm" aria-label="Challenger boxes">
            <span class="flex items-center gap-3 pt-1">
              <img
                :src="challengerArt"
                alt=""
                class="sticker size-10 shrink-0 object-contain"
                :style="stickerStyle(0)"
              />
              <span class="flex flex-col">
                <span class="field-label">Challenger boxes</span>
                <span class="text-xs">Each opens as Battle Data or Core Dust.</span>
              </span>
            </span>
            <div class="grid grid-cols-2 gap-x-2.5">
              <label
                v-for="k in Object.keys(CHALLENGER) as ChallengerOpen[]"
                :key="k"
                class="flex flex-col"
              >
                <CountInput
                  v-model="counts.challenger[k]"
                  :max="MAX_BOXES"
                  :aria-label="`Challenger boxes opened as ${LABEL[k]}`"
                />
                <EachHint :resource="k" :each="n(CHALLENGER[k])" />
              </label>
            </div>
          </StickyNote>

          <!-- Kept locked and opened together at a level-up event, so they are folded away until wanted. -->
          <StickyNote :index="3" tag="details" class="fold text-sm">
            <summary class="focus flex min-h-11 cursor-pointer items-center gap-2 pt-1">
              <span class="flex flex-col">
                <span class="field-label">Investment funds</span>
                <span class="text-xs">Locked until a level-up event</span>
              </span>
              <span class="fold-caret i-ph-caret-down-bold ml-auto" aria-hidden="true" />
            </summary>
            <div class="flex flex-col gap-5 pt-3">
              <!-- A CG supply box opens as one box of a resource, so a count under each. -->
              <div class="flex flex-col gap-2">
                <span class="flex items-center gap-3">
                  <img
                    :src="supplyArt"
                    alt=""
                    class="sticker size-9 shrink-0 object-contain"
                    :style="stickerStyle(2)"
                  />
                  <span class="flex flex-col">
                    <span class="font-semibold">CG supply boxes</span>
                    <span class="text-xs">Each opens as one box of a resource.</span>
                  </span>
                </span>
                <div class="grid grid-cols-3 gap-x-2.5">
                  <label v-for="r in RESOURCES" :key="r" class="flex flex-col gap-0.5">
                    <!-- Bottom-aligned at two lines, so a wrapped name doesn't push its input out of line. -->
                    <span class="field-label flex min-h-[2.6em] items-end text-xs tabular-nums">
                      {{ SUPPLY_HOURS[r] }}H {{ LABEL[r] }}
                    </span>
                    <CountInput
                      v-model="counts.supply[r]"
                      :max="MAX_BOXES"
                      :aria-label="`CG supply boxes opened as ${SUPPLY_HOURS[r]}H ${LABEL[r]}`"
                    />
                    <EachHint
                      :resource="r"
                      :each="n(boxValue(rates![r], MAXED[r], SUPPLY_HOURS[r]))"
                    />
                  </label>
                </div>
              </div>

              <!-- A growth set gives a box of every resource, so one count per size. -->
              <div class="flex flex-col gap-2">
                <span class="flex items-center gap-3">
                  <img
                    :src="growthArt"
                    alt=""
                    class="sticker size-9 shrink-0 object-contain"
                    :style="stickerStyle(5)"
                  />
                  <span class="flex flex-col">
                    <span class="font-semibold">Growth sets</span>
                    <span class="text-xs">Each gives one box of every resource.</span>
                  </span>
                </span>
                <label
                  v-for="h in [...HOURS].reverse()"
                  :key="h"
                  class="grid grid-cols-[2.25rem_5rem_minmax(0,1fr)] items-center gap-x-2.5"
                >
                  <span class="tabular-nums">{{ h }}H</span>
                  <CountInput
                    v-model="counts.growth[h]"
                    :max="MAX_BOXES"
                    :aria-label="`${h}H growth sets`"
                  />
                  <span class="flex flex-wrap gap-x-2 text-xs tabular-nums">
                    <CurrencyAmount
                      v-for="w in growthWorth(h)"
                      :key="w.r"
                      :resource="w.r"
                      :value="n(w.each)"
                      :alt="LABEL[w.r]"
                    />
                  </span>
                </label>
              </div>
            </div>
          </StickyNote>

          <!-- One total for both: boxes alone, or with the investment funds opened at a level-up event too. -->
          <StickyNote :index="4" class="flex flex-col gap-1.5 text-sm" aria-label="Total">
            <span class="field-label pt-1">Total</span>
            <TapGroup
              label="Count in the total"
              variant="box"
              :options="TOTAL_MODES"
              :selected="totalMode"
              @pick="totalMode = $event as TotalMode"
            />
            <p v-for="r in RESOURCES" :key="r" class="flex justify-between tabular-nums">
              <CurrencyLabel :currency="CURRENCY[r]">{{ LABEL[r] }}</CurrencyLabel>
              <span class="text-base">{{ n(grandTotal(r)) }}</span>
            </p>
          </StickyNote>
        </template>
      </div>
    </template>
  </main>
</template>
