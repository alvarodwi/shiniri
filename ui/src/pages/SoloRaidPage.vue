<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import DayNote from '@/components/DayNote.vue'
import GlossText from '@/components/GlossText.vue'
import RaidBoss from '@/components/RaidBoss.vue'
import SaveButton from '@/components/SaveButton.vue'
import SeasonStepper from '@/components/SeasonStepper.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { SOLO_RAID_MAX_PLACE } from '@/config/limits'
import { SOLO_RAID_TAB } from '@/config/sheets'
import { elementArt } from '@/services/art/art'
import { propertyOf } from '@/services/bosses/bosses'
import { damageDelta, parseDamage, showRank } from '@/services/soloRaid/soloRaidRows'
import { formatCount, formatMonth } from '@/services/stats/format'
import { useSoloRaidStore } from '@/stores/soloRaidStore'
import { WEAKNESSES } from '@/types/soloRaid'
import type { RankMode, Weakness } from '@/types/soloRaid'

const store = useSoloRaidStore()
const sheetUrl = `https://docs.google.com/spreadsheets/d/${SOLO_RAID_TAB.spreadsheetId}/edit`

onMounted(() => store.load())
// A failed read leaves the season null too, so say what failed before blaming column A.
const unread = computed(() => store.reread && store.entry.season === null)

const MODES: { mode: RankMode; label: string; hint: string }[] = [
  { mode: 'percent', label: 'Top %', hint: 'e.g. 3.50, or empty till season ends' },
  { mode: 'place', label: 'Place', hint: `1-${SOLO_RAID_MAX_PLACE}, or empty till season ends` },
]

const WEAKNESS_OPTIONS = WEAKNESSES.map((w) => ({
  value: w,
  label: w,
  icon: elementArt(w),
  color: true,
}))

const MODE_OPTIONS = MODES.map((m) => ({ value: m.mode, label: m.label }))
const rankHint = computed(() => MODES.find((m) => m.mode === store.entry.rankMode)!.hint)

// Echo the damage with separators, so a missing or extra digit is easy to spot.
const damageEcho = computed(() => {
  const n = parseDamage(store.entry.damage)
  return n === null ? '' : formatCount(n)
})

// Logged seasons, then the next one (the form) as the last stop. Null `picked` is that new stop,
// so after a save the page stays on the new season rather than the one just logged.
const picked = ref<number | null>(null)
const stops = computed(() => [
  ...store.records.map((r) => r.season),
  ...(store.entry.season === null ? [] : [store.entry.season]),
])
const shown = computed(() => picked.value ?? stops.value.at(-1) ?? null)
const record = computed(() => store.records.find((r) => r.season === shown.value))
const pick = (n: number) => (picked.value = n === store.entry.season ? null : n)
// A season opened from Rush; a new object each time, so opening the same season again still steps.
const props = defineProps<{ focus?: { season: number } | null }>()
watch(
  () => props.focus,
  (f) => f && pick(f.season),
  { immediate: true },
)
// Fixed boss-slot tilts for past seasons (never random). Three, not five, so the tilt doesn't
// lock to the note's colour and tilt, which cycle by five.
const BOSS_TILT = [-6, 5, -3]
const bossTilt = (season: number) => ({ '--tilt': `${BOSS_TILT[season % BOSS_TILT.length]}deg` })
// A boss keeps its weakness, so a name from an earlier season fills the glyph in.
const weaknessOf = computed(
  () => new Map(store.records.map((r) => [r.boss.toLowerCase(), r.weakness] as const)),
)
function onBoss() {
  const w = weaknessOf.value.get(store.entry.boss.trim().toLowerCase())
  if (w && isWeakness(w) && !store.entry.weakness) store.setWeakness(w)
}
// The pencilled difference on a logged note, against the last season with the same weakness.
const delta = computed(() =>
  shown.value === null ? null : damageDelta(store.records, shown.value),
)
const isWeakness = (w: string): w is Weakness => (WEAKNESSES as readonly string[]).includes(w)
</script>

<template>
  <div class="flex w-full max-w-xl flex-col px-4 pb-32">
    <p v-if="store.status === 'loading'" role="status" class="ink-soft py-8">Reading the sheet…</p>
    <div v-else-if="unread" class="py-6">
      <p role="alert" class="text-accent-ink">{{ store.error }}</p>
      <button type="button" class="btn-tape focus mt-3 self-start" @click="store.load()">
        <span class="tape-emoji rotate-8" aria-hidden="true">🔄</span>Read the sheet again
      </button>
    </div>
    <template v-else>
      <SeasonStepper
        v-if="shown !== null"
        class="mt-1"
        :seasons="stops"
        :season="shown"
        @pick="pick"
      >
        <span>{{
          record ? (record.month ? formatMonth(record.month) : 'no month') : 'new · not logged yet'
        }}</span>
      </SeasonStepper>
      <p v-if="store.entry.season === null" role="alert" class="text-accent-ink py-3">
        The last season in column A of SoloRaid isn't a number. Fix it in the sheet, then reload.
      </p>

      <!-- A logged season: append-only, so it is read, never edited. -->
      <!-- Keyed by season, so stepping through past seasons turns up a different colour and tilt. -->
      <StickyNote
        v-if="record"
        :index="record.season"
        class="record mt-5"
        aria-label="Logged season"
      >
        <div class="wide flex items-center gap-3">
          <RaidBoss
            class="boss"
            :style="bossTilt(record.season)"
            :name="record.boss"
            :property="propertyOf(record.weakness)"
          />
          <span class="nm">{{ record.boss }}</span>
        </div>
        <span class="stat wide"
          ><small>Damage</small
          ><strong>{{ record.damage === null ? '—' : formatCount(record.damage) }}</strong
          ><small v-if="delta !== null" class="font-hand"
            >{{ delta.diff >= 0 ? '+' : '−' }}{{ formatCount(Math.abs(delta.diff)) }} on season
            {{ delta.against }}</small
          ></span
        >
        <!-- A blank rank waits for the season's end, then is typed into the sheet by hand. -->
        <span class="stat"
          ><small>Rank</small><strong>{{ record.rank ? showRank(record.rank) : '—' }}</strong
          ><a
            v-if="!record.rank"
            :href="sheetUrl"
            target="_blank"
            rel="noopener"
            class="focus ink-soft hidden self-start text-sm underline underline-offset-3 sm:inline"
            >Open the sheet</a
          ></span
        >
        <!-- Labelled, so the icon reads as what the boss is weak to, not the boss's own element. -->
        <span v-if="record.weakness" class="stat"
          ><small>Weak to</small
          ><strong class="weak"
            ><img v-if="isWeakness(record.weakness)" :src="elementArt(record.weakness)" alt="" />{{
              record.weakness
            }}</strong
          ></span
        >
        <p v-if="record.notes" class="wide text-sm">{{ record.notes }}</p>
      </StickyNote>

      <!-- Closed while it saves: the form starts over once the write lands. -->
      <div
        v-else-if="store.entry.season !== null"
        class="contents"
        :inert="store.status === 'saving'"
      >
        <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Boss">
          <label for="solo-raid-boss" class="field-label pt-1">Boss</label>
          <div class="flex items-center gap-3">
            <RaidBoss
              class="boss"
              :name="store.entry.boss"
              :property="propertyOf(store.entry.weakness ?? '')"
            />
            <input
              id="solo-raid-boss"
              v-model="store.entry.boss"
              type="text"
              list="solo-raid-bosses"
              autocomplete="off"
              class="input-line min-w-0 flex-1"
              @input="onBoss"
            />
          </div>
          <datalist id="solo-raid-bosses">
            <option v-for="b in store.bosses" :key="b" :value="b" />
          </datalist>
          <span class="field-label pt-2"><GlossText text="Weakness" hover /></span>
          <TapGroup
            variant="glyph"
            label="Weakness"
            :options="WEAKNESS_OPTIONS"
            :selected="store.entry.weakness"
            @pick="store.setWeakness($event as Weakness)"
          />
        </StickyNote>

        <StickyNote :index="1" class="mt-5 flex flex-col gap-2" aria-label="Result">
          <label for="solo-raid-date" class="field-label pt-1">Attempt date</label>
          <input
            id="solo-raid-date"
            v-model="store.entry.date"
            type="date"
            class="input-line w-full"
          />
          <DayNote
            v-model:date="store.entry.date"
            form="soloRaid"
            :dirty="store.isDirty"
            :saving="store.status === 'saving'"
          />
          <div class="flex items-baseline justify-between pt-2">
            <label for="solo-raid-damage" class="field-label">Total damage</label>
            <!-- Outside the label so it isn't read as part of the field's name. -->
            <span
              id="solo-raid-damage-echo"
              class="ink-soft text-sm tabular-nums"
              aria-live="polite"
              >{{ damageEcho }}</span
            >
          </div>
          <input
            id="solo-raid-damage"
            v-model="store.entry.damage"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            aria-describedby="solo-raid-damage-echo"
            class="input-line w-full tabular-nums"
          />
          <!-- The rank type rides the label line, so the rank box keeps the full row. -->
          <div class="flex items-center justify-between pt-1">
            <label for="solo-raid-rank" class="field-label"><GlossText text="Rank" hover /></label>
            <TapGroup
              variant="underline"
              label="Rank type"
              :options="MODE_OPTIONS"
              :selected="store.entry.rankMode"
              @pick="store.setRankMode($event as RankMode)"
            />
          </div>
          <input
            id="solo-raid-rank"
            v-model="store.entry.rank"
            :placeholder="rankHint"
            :inputmode="store.entry.rankMode === 'percent' ? 'decimal' : 'numeric'"
            type="text"
            autocomplete="off"
            class="input-line w-full tabular-nums"
          />
          <label for="solo-raid-note" class="field-label pt-2">Notes</label>
          <input
            id="solo-raid-note"
            v-model="store.entry.comments"
            type="text"
            placeholder="Optional"
            class="input-line w-full"
          />
        </StickyNote>
      </div>
    </template>

    <div v-if="store.error && record && !unread" class="py-3">
      <p role="alert" class="text-accent-ink">{{ store.error }}</p>
      <button
        v-if="store.reread"
        type="button"
        class="btn-tape focus mt-3 self-start"
        @click="store.load()"
      >
        <span class="tape-emoji rotate-8" aria-hidden="true">🔄</span>Read the sheet again
      </button>
    </div>
    <!-- The last save, as a pencilled apricot note; the key replays the stick-on per save. -->
    <StickyNote
      v-if="store.lastSaved"
      :key="store.lastSaved"
      color="apricot"
      remark
      role="status"
      class="stick-on font-hand mt-6 self-start text-sm"
    >
      <p class="pt-1">Saved to {{ store.lastSaved }}.</p>
    </StickyNote>

    <!-- No form without a season, so nothing to save either. -->
    <div
      v-if="!record && (store.entry.season !== null || store.status === 'loading')"
      class="savebar"
    >
      <SaveButton :store="store" reason="Fill in the rest of the form to save."
        >Save season</SaveButton
      >
    </div>
  </div>
</template>

<style scoped>
.record {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem 1rem;
  padding-top: 1.1rem;
}
.nm {
  min-width: 0;
  font-weight: 600;
}
.stat {
  display: flex;
  flex-direction: column;
}
.stat small {
  font-size: 0.75rem;
}
.stat strong {
  font-size: 1.5rem;
  line-height: 1.15;
  font-variant-numeric: tabular-nums lining-nums;
}
.wide {
  grid-column: 1 / -1;
}
.weak {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.weak img {
  width: 1.5rem;
  height: 1.5rem;
}
/* The die-cut slot Union Raid uses: boss art, or the initial until the lookup has it. */
.boss {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 4.5rem;
  height: 4.5rem;
  border: 1.5px dashed var(--line);
  border-radius: 8px;
  color: var(--pencil);
  font-family: 'Zen Old Mincho', Literata, serif;
  font-size: 1.8rem;
  font-weight: 600;
  rotate: var(--tilt, -4deg);
}
</style>
