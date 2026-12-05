<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import SquadIcons from '@/components/union/SquadIcons.vue'
import { formatLarge } from '@/services/stats/format'
import { ME } from '@/services/stats/unionRaidFacts'
import { bossRows, memberRows } from '@/services/unionRaid/unionView'
import type { Mode, SeasonRow } from '@/services/unionRaid/unionView'
import { useUnionRaidStore } from '@/stores/unionRaidStore'

const store = useUnionRaidStore()
onMounted(() => store.load())

const MODES = [
  { value: 'hard', label: 'Hard' },
  { value: 'normal', label: 'Normal' },
]
const VIEWS = [
  { value: 'members', label: 'Members' },
  { value: 'bosses', label: 'Bosses' },
]

const mode = ref<Mode>('hard')
const view = ref<'members' | 'bosses'>('members')
const picked = ref<number | null>(null)
const open = ref<string | null>(null)

const seasons = computed(() => [...new Set(store.hits.map((h) => h.season))].sort((a, b) => a - b))
// Newest finished season until one is picked.
const season = computed(() => picked.value ?? seasons.value.at(-1) ?? null)
const step = (by: number) => {
  const i = seasons.value.indexOf(season.value as number) + by
  if (i >= 0 && i < seasons.value.length) {
    picked.value = seasons.value[i]
    open.value = null
  }
}
const members = computed(() =>
  season.value ? memberRows(store.hits, season.value, mode.value) : [],
)
const bosses = computed(() => (season.value ? bossRows(store.hits, season.value, mode.value) : []))
const progress = computed(() => store.seasons.find((s) => s.season === season.value))

function setMode(m: string) {
  mode.value = m as Mode
  open.value = null
}
function setView(v: string) {
  view.value = v as 'members' | 'bosses'
  open.value = null
}
const toggle = (key: string) => (open.value = open.value === key ? null : key)

// Hard level 4 is measured by damage dealt, every other level by HP left.
function summary(s: SeasonRow) {
  const parts = [s.mode && `${s.mode[0].toUpperCase()}${s.mode.slice(1)} level ${s.level ?? '?'}`]
  if (s.bossesDown !== null) parts.push(`${s.bossesDown} bosses down`)
  if (s.damageDealt !== null) parts.push(`${formatLarge(s.damageDealt)} dealt`)
  else if (s.hpLeft !== null) parts.push(`${formatLarge(s.hpLeft)} HP left`)
  return parts.filter(Boolean).join(' · ')
}
const full = (n: number) => n.toLocaleString('en-US')
</script>

<template>
  <main class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <h2 class="page-title pt-2 text-center">Union Raid</h2>

    <p v-if="store.status === 'loading' || store.status === 'idle'" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else-if="store.status === 'error'">
      <p role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
      <button type="button" class="btn-save" @click="store.load()">Retry</button>
    </template>
    <p v-else-if="season === null" class="ink-soft py-8">No finished season in the sheet yet.</p>
    <template v-else>
      <StickyNote :index="0" class="mt-1 flex flex-col gap-2" aria-label="Season">
        <div class="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            class="focus press grid size-11 place-items-center disabled:opacity-35"
            aria-label="Previous season"
            :disabled="seasons.indexOf(season) === 0"
            @click="step(-1)"
          >
            <span class="i-ph-caret-left-bold" aria-hidden="true" />
          </button>
          <span class="text-lg font-semibold tabular-nums" aria-live="polite"
            >Season {{ season }}</span
          >
          <button
            type="button"
            class="focus press grid size-11 place-items-center disabled:opacity-35"
            aria-label="Next season"
            :disabled="seasons.indexOf(season) === seasons.length - 1"
            @click="step(1)"
          >
            <span class="i-ph-caret-right-bold" aria-hidden="true" />
          </button>
        </div>
        <p v-if="progress" class="ink-soft text-center text-sm tabular-nums">
          {{ progress.start }} → {{ progress.end }} · {{ summary(progress) }}
        </p>

        <div class="flex gap-3 pt-1">
          <div class="flex flex-1 flex-col gap-1">
            <span class="field-label">Mode</span>
            <TapGroup
              variant="box"
              label="Mode"
              :options="MODES"
              :selected="mode"
              @pick="setMode"
            />
          </div>
          <div class="flex flex-1 flex-col gap-1">
            <span class="field-label">Group by</span>
            <TapGroup
              variant="box"
              label="Group by"
              :options="VIEWS"
              :selected="view"
              @pick="setView"
            />
          </div>
        </div>
      </StickyNote>

      <p v-if="!members.length" class="ink-soft py-6">No {{ mode }} hits this season.</p>

      <ul v-else-if="view === 'members'" class="flex flex-col pt-1">
        <li v-for="(m, i) in members" :key="m.memberId">
          <button
            type="button"
            class="focus press flex min-h-11 w-full items-baseline gap-2 py-2 text-left"
            :aria-expanded="open === m.memberId"
            @click="toggle(m.memberId)"
          >
            <span class="ink-soft w-6 text-sm tabular-nums">{{ i + 1 }}</span>
            <span class="min-w-0 flex-1 truncate" :class="m.mine ? 'font-bold' : ''">
              {{ m.nickname
              }}<span v-if="m.mine" class="ink-soft ml-1 text-xs font-normal">you</span>
            </span>
            <span class="ink-soft text-xs tabular-nums">
              {{ m.hits.length }} hits · best {{ formatLarge(m.best) }}
            </span>
            <span class="tabular-nums">{{ formatLarge(m.damage) }}</span>
          </button>
          <ul v-if="open === m.memberId" class="flex flex-col gap-2 pb-3 pl-8 text-sm">
            <li v-for="(h, j) in m.hits" :key="j" class="flex flex-col gap-1">
              <span class="tabular-nums">
                D{{ h.day }} · lv {{ h.level }} · {{ h.boss }} · {{ full(h.damage) }}
                <b v-if="h.final">final hit</b>
              </span>
              <SquadIcons :names="h.squad" :nikkes="store.nikkes" />
            </li>
          </ul>
        </li>
      </ul>

      <ul v-else class="flex flex-col pt-1">
        <li v-for="b in bosses" :key="b.key">
          <button
            type="button"
            class="focus press flex min-h-11 w-full items-baseline gap-2 py-2 text-left"
            :aria-expanded="open === b.key"
            @click="toggle(b.key)"
          >
            <span class="ink-soft w-10 text-sm tabular-nums">{{ b.level }}-{{ b.step }}</span>
            <span class="min-w-0 flex-1 truncate">
              {{ b.boss }}
              <span v-if="b.weakness" class="ink-soft text-xs">weak {{ b.weakness }}</span>
            </span>
            <span class="ink-soft text-xs tabular-nums">
              {{ b.hits.length }} hits<template v-if="b.finalBy"> · final {{ b.finalBy }}</template>
            </span>
            <span class="tabular-nums">{{ formatLarge(b.damage) }}</span>
          </button>
          <ul v-if="open === b.key" class="flex flex-col gap-2 pb-3 pl-8 text-sm">
            <li v-for="(h, j) in b.hits" :key="j" class="flex flex-col gap-1">
              <span class="tabular-nums" :class="h.nickname === ME ? 'font-bold' : ''">
                {{ h.nickname }} · D{{ h.day }} · {{ full(h.damage) }}
                <b v-if="h.final">final hit</b>
              </span>
              <SquadIcons :names="h.squad" :nikkes="store.nikkes" />
            </li>
          </ul>
        </li>
      </ul>

      <p class="ink-soft text-xs">
        Finished seasons only: a season reaches the sheet after it ends. Members with no hit are not
        listed.
      </p>
    </template>
  </main>
</template>
