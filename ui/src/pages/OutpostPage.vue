<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import ChapterTabs from '@/components/ChapterTabs.vue'
import LevelForm from '@/components/level/LevelForm.vue'
import CountInput from '@/components/outpost/CountInput.vue'
import CurrencyAmount from '@/components/outpost/CurrencyAmount.vue'
import EachHint from '@/components/outpost/EachHint.vue'
import LevelUpSim from '@/components/outpost/LevelUpSim.vue'
import ScreenshotDialog from '@/components/ScreenshotDialog.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { caseArt, challengerArt, growthArt, supplyArt } from '@/services/art/art'
import { CASE_TEMPLATES } from '@/services/outpost/caseTemplates'
import {
  CHALLENGER,
  HOURS,
  MODES,
  LABEL,
  MAXED,
  MAX_BOXES,
  MAX_LEVEL,
  MODE_KEY,
  RESOURCES,
  SUPPLY_HOURS,
  boxValue,
  cleanCounts,
  fundsTotal,
  readLatest,
  readLevelCosts,
  readMode,
  readLocal,
  readRates,
  saveLocal,
  settle,
  toLevel,
  total,
  type ChallengerOpen,
  type Counts,
  type Latest,
  type Mode,
  type Rates,
  type Resource,
} from '@/services/outpost/outpost'
import { ORDER, readCases, type CaseCount } from '@/services/outpost/readCases'
import { cachedSheetsApi } from '@/stores/authStore'
import { useLevelStore } from '@/stores/levelStore'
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
const TABS = [
  { value: 'gen', label: 'Resource gen' },
  { value: 'sim', label: 'Level-up sim' },
  { value: 'level', label: 'Level' },
] as const
type Tab = (typeof TABS)[number]['value']
// An old Level bookmark arrives as ?tab=level: open that tab, then drop the query. It may come while
// Outpost is already on screen.
const route = useRoute()
const router = useRouter()
const tab = ref<Tab>('gen')
watch(
  () => route.query.tab,
  (asked) => {
    if (!asked) return
    tab.value = TABS.find((t) => t.value === asked)?.value ?? tab.value
    router.replace({ query: {} })
  },
  { immediate: true },
)
const level = ref<number | null>(null)
const counts = ref<Counts>(readCounts())

// The Level tab's form and the sim's Pace note both read the level log.
const levelLog = useLevelStore()
async function readCosts() {
  costsError.value = ''
  try {
    costs.value = await readLevelCosts(cachedSheetsApi)
  } catch (e) {
    costsError.value = e instanceof Error ? e.message : String(e)
  }
}
async function read() {
  status.value = 'loading'
  try {
    const [rates, last] = await Promise.all([
      readRates(cachedSheetsApi),
      readLatest(cachedSheetsApi),
      readCosts(),
    ])
    table.value = rates
    latest.value = last
    logged.value = level.value = last.outpostLevel
    status.value = 'ready'
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
    status.value = 'error'
  }
}
onMounted(() => {
  void levelLog.load()
  void read()
})

watch(
  counts,
  (c) => {
    saveLocal(STORAGE_KEY, c)
    if (!setByButton) cleared.value = null
    setByButton = false
  },
  { deep: true },
)

// A read sets only the cases in the shot; cases you own none of don't show, so the rest keep theirs.
const screenshot = ref<{ open: () => void } | null>(null)
const readNote = ref('')
const cases = (n: number) => `${n} case${n === 1 ? '' : 's'}`
function applyCases(found: CaseCount[]) {
  for (const { resource, hours, count } of found)
    counts.value[resource][hours] = Math.min(count, MAX_BOXES)
  const kept = ORDER.length - found.length
  const note =
    kept === 1
      ? '; 1 case not in the shot kept its count'
      : `; ${kept} cases not in the shot kept their counts`
  readNote.value = `Filled ${cases(found.length)}${kept ? note : ''}.`
}

const rates = computed(() => (level.value === null ? undefined : table.value.get(level.value)))

const setLevel = (input: HTMLInputElement) => (level.value = toLevel(input.valueAsNumber))

// What one growth set gives: a box of each resource at the same hours (only read once rates exist).
const growthWorth = (hours: number) =>
  RESOURCES.map((r) => ({ r, each: boxValue(rates.value![r], MAXED[r], hours) }))

// One choice with the sim's Resources to use; the Total only tells boxes from boxes + funds.
const mode = ref<Mode>(readMode())
watch(mode, (v) => saveLocal(MODE_KEY, v))
const TOTAL_MODES = MODES.filter((m) => m.value !== 'hand')
// Only read once rates exist.
const grandTotal = (r: Resource) =>
  total(rates.value!, counts.value, r) +
  (mode.value === 'funds' ? fundsTotal(rates.value!, counts.value, r) : 0)

// Clear every count, with one step back until the next edit.
const EMPTY = JSON.stringify(cleanCounts(null))
const isEmpty = computed(() => JSON.stringify(cleanCounts(counts.value)) === EMPTY)
const cleared = ref<Counts | null>(null)
let setByButton = false
const swap = (to: Counts) => {
  setByButton = true
  counts.value = to
}
function clearCounts() {
  cleared.value = cleanCounts(counts.value)
  swap(cleanCounts(null))
}
function undoClear() {
  swap(cleared.value!)
  cleared.value = null
}

const n = (x: number) => Math.floor(x).toLocaleString('en-US')
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-56">
    <header class="flex flex-col gap-1 pt-4">
      <p class="running-head">Journal</p>
      <h2 class="page-title text-center">Outpost</h2>
    </header>

    <ChapterTabs
      id="outpost"
      label="Outpost"
      :options="TABS"
      :selected="tab"
      @pick="tab = $event as Tab"
    />
    <!-- The Level form reads its own tab, so a bad Metadata read never blocks logging a level. -->
    <div
      v-show="tab === 'level'"
      id="outpost-panel-level"
      role="tabpanel"
      aria-labelledby="outpost-tab-level"
    >
      <LevelForm />
    </div>

    <template v-if="tab !== 'level'">
      <p v-if="status === 'loading'" role="status" class="ink-soft py-8">Reading the sheet…</p>
      <div v-else-if="status === 'error'" class="py-3">
        <p role="alert" class="text-accent-ink">{{ error }}</p>
        <button type="button" class="btn-tape focus mt-3" @click="read">
          Read the sheet again
        </button>
      </div>
    </template>
    <template v-if="status === 'ready'">
      <!-- v-show, so what you typed in one tab survives a look at the other. -->
      <div
        v-show="tab === 'sim'"
        id="outpost-panel-sim"
        role="tabpanel"
        aria-labelledby="outpost-tab-sim"
        class="pt-5"
      >
        <div v-if="costsError" class="py-3">
          <p role="alert" class="text-accent-ink">{{ costsError }}</p>
          <button type="button" class="btn-tape focus mt-3" @click="readCosts">
            Read the sheet again
          </button>
        </div>
        <LevelUpSim
          v-else-if="latest"
          v-model:mode="mode"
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
            <button
              type="button"
              class="btn-tape focus mt-2 self-start"
              @click="screenshot?.open()"
            >
              <span class="tape-emoji rotate-8" aria-hidden="true">📸</span>Read a screenshot
            </button>
            <p v-if="readNote" role="status" class="ink-soft text-xs">{{ readNote }}</p>
          </StickyNote>
          <ScreenshotDialog
            ref="screenshot"
            :reader="(img) => readCases(img, CASE_TEMPLATES)"
            screen="Inventory (Consumable tab)"
            fills="Fills the resource case counts it finds. Cases not in the shot keep theirs."
            @read="applyCases"
          />

          <!-- Flat boxes, opened as battle data or core dust: a count under each. -->
          <StickyNote :index="2" class="flex flex-col gap-2 text-sm" aria-label="Challenger boxes">
            <span class="flex items-center gap-3 pt-1">
              <img
                :src="challengerArt"
                alt=""
                class="sticker size-10 shrink-0 object-contain"
                :style="stickerStyle(0)"
              />
              <span class="field-label">Challenger boxes</span>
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
              <span class="field-label">Investment funds</span>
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
                  <span class="font-semibold">CG supply boxes</span>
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
                  <span class="font-semibold">Growth sets</span>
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
        </template>
      </div>
    </template>

    <!-- The answer stays in view while the counts are typed: boxes alone, or with the investment funds. -->
    <div
      v-if="status === 'ready' && tab === 'gen' && rates"
      class="savebar shadow-[0_-6px_10px_-6px_color-mix(in_srgb,var(--ink)_20%,transparent)]"
      aria-label="Total"
    >
      <span class="field-label">Total</span>
      <!-- A ledger's double rule under the figures: the mark of a sum, not a typed value. -->
      <dl class="grid grid-cols-3 gap-x-2 border-b-3 border-double border-[var(--ink)] pb-1.5">
        <div v-for="r in RESOURCES" :key="r" class="flex min-w-0 flex-col">
          <dt class="ink-soft text-xs">
            <CurrencyAmount :resource="r" :value="LABEL[r]" />
          </dt>
          <!-- Fluid, so a nine-digit sum still fits a column on a 320px phone. -->
          <dd
            class="text-[clamp(0.9375rem,4.6vw,1.125rem)] leading-tight font-semibold tabular-nums"
            aria-live="polite"
          >
            {{ n(grandTotal(r)) }}
          </dd>
        </div>
      </dl>
      <div class="flex items-center justify-between gap-3">
        <TapGroup
          label="Count in the total"
          variant="box"
          :options="TOTAL_MODES"
          :selected="mode === 'funds' ? 'funds' : 'boxes'"
          @pick="mode = $event as Mode"
        />
        <button
          v-if="cleared"
          type="button"
          class="focus ink-soft min-h-11 text-sm underline"
          @click="undoClear"
        >
          Undo clear
        </button>
        <button
          v-else
          type="button"
          class="focus ink-soft min-h-11 text-sm underline disabled:no-underline disabled:opacity-50"
          :disabled="isEmpty"
          @click="clearCounts"
        >
          Clear counts
        </button>
      </div>
    </div>
  </main>
</template>
