<script setup lang="ts">
import { computed, onMounted } from 'vue'

import { elementArt } from '@/components/gear/art'
import GlossText from '@/components/GlossText.vue'
import SavedStamp from '@/components/SavedStamp.vue'
import TapGroup from '@/components/TapGroup.vue'
import { SOLO_RAID_MAX_PLACE } from '@/config/limits'
import { parseDamage } from '@/services/soloRaid/soloRaidRows'
import { useSoloRaidStore } from '@/stores/soloRaidStore'
import { WEAKNESSES } from '@/types/soloRaid'
import type { RankMode, Weakness } from '@/types/soloRaid'

const store = useSoloRaidStore()

onMounted(() => store.load())

const MODES: { mode: RankMode; label: string; hint: string }[] = [
  { mode: 'percent', label: 'Top %', hint: 'e.g. 3.50' },
  { mode: 'place', label: 'Place', hint: `1-${SOLO_RAID_MAX_PLACE}` },
]

const WEAKNESS_OPTIONS = WEAKNESSES.map((w) => ({
  value: w,
  label: w,
  icon: elementArt(w),
  color: true,
}))

const rankHint = computed(() => MODES.find((m) => m.mode === store.entry.rankMode)!.hint)

// Echo the damage with separators, so a missing or extra digit is easy to spot.
const damageEcho = computed(() => {
  const n = parseDamage(store.entry.damage)
  return n === null ? '' : n.toLocaleString('en-US')
})

// An emptied box reads as NaN; null keeps Save disabled without a misleading number.
function setSeason(input: HTMLInputElement) {
  store.entry.season = input.value === '' ? null : Number(input.value)
}

const tap = (on: boolean) => (on ? 'tap-pick border font-semibold' : 'rule-ink paper border')
</script>

<template>
  <main class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <div class="flex flex-wrap items-center gap-3 pt-4">
      <h2 class="page-title">Solo Raid</h2>
      <input
        v-model="store.entry.date"
        type="date"
        aria-label="Attempt date"
        class="focus rule-ink paper min-h-11 border px-2"
      />
    </div>

    <p v-if="store.status === 'loading'" class="ink-soft py-8">Reading the sheet…</p>
    <template v-else>
      <label class="flex flex-col gap-1 text-sm">
        <span class="field-label">Season</span>
        <input
          :value="store.entry.season ?? ''"
          type="number"
          inputmode="numeric"
          min="1"
          class="focus rule-ink paper min-h-11 w-24 border px-2"
          @input="setSeason($event.target as HTMLInputElement)"
        />
      </label>

      <label class="flex flex-col gap-1 text-sm">
        <span class="field-label">Boss</span>
        <input
          v-model="store.entry.boss"
          type="text"
          list="solo-raid-bosses"
          autocomplete="off"
          class="focus rule-ink paper min-h-11 border px-2"
        />
        <datalist id="solo-raid-bosses">
          <option v-for="b in store.bosses" :key="b" :value="b" />
        </datalist>
      </label>

      <div class="flex flex-col gap-1 text-sm">
        <span class="field-label pb-1"><GlossText text="Weakness" hover /></span>
        <TapGroup
          variant="icon"
          label="Weakness"
          :options="WEAKNESS_OPTIONS"
          :selected="store.entry.weakness"
          @pick="store.setWeakness($event as Weakness)"
        />
      </div>

      <div class="flex flex-col gap-1 text-sm">
        <div class="flex items-baseline justify-between">
          <label for="solo-raid-damage" class="field-label">Total damage</label>
          <!-- Outside the label so it isn't read as part of the field's name. -->
          <span id="solo-raid-damage-echo" class="ink-soft tabular-nums" aria-live="polite">{{
            damageEcho
          }}</span>
        </div>
        <input
          id="solo-raid-damage"
          v-model="store.entry.damage"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          aria-describedby="solo-raid-damage-echo"
          class="focus rule-ink paper min-h-11 border px-2"
        />
      </div>

      <div class="flex flex-col gap-1 text-sm">
        <label for="solo-raid-rank" class="field-label"><GlossText text="Rank" hover /></label>
        <div class="flex gap-2">
          <div role="group" aria-label="Rank type" class="flex">
            <button
              v-for="m in MODES"
              :key="m.mode"
              type="button"
              class="focus press min-h-11 px-3"
              :class="tap(store.entry.rankMode === m.mode)"
              :aria-pressed="store.entry.rankMode === m.mode"
              @click="store.setRankMode(m.mode)"
            >
              {{ m.label }}
            </button>
          </div>
          <input
            id="solo-raid-rank"
            v-model="store.entry.rank"
            :placeholder="rankHint"
            :inputmode="store.entry.rankMode === 'percent' ? 'decimal' : 'numeric'"
            type="text"
            autocomplete="off"
            class="focus rule-ink paper min-h-11 w-full min-w-0 flex-1 border px-2"
          />
        </div>
      </div>

      <label class="flex flex-col gap-1 text-sm">
        <span class="field-label">Notes</span>
        <input
          v-model="store.entry.comments"
          type="text"
          placeholder="Optional"
          class="focus rule-ink paper min-h-11 border px-2"
        />
      </label>
    </template>

    <p v-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
    <SavedStamp v-if="store.lastSaved" :key="store.lastSaved"
      >Saved to {{ store.lastSaved }}.</SavedStamp
    >

    <div class="savebar">
      <button type="button" class="btn-save" :disabled="!store.canSave" @click="store.save()">
        {{ store.status === 'saving' ? 'Saving…' : 'Save season' }}
      </button>
    </div>
  </main>
</template>
