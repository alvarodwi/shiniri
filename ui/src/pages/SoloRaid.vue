<script setup lang="ts">
import { computed, onMounted } from 'vue'

import { elementArt } from '@/components/gear/art'
import GlossText from '@/components/GlossText.vue'
import StickyNote from '@/components/StickyNote.vue'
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

const MODE_OPTIONS = MODES.map((m) => ({ value: m.mode, label: m.label }))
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
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-32">
    <h2 class="page-title pt-2 text-center">Solo Raid</h2>

    <p v-if="store.status === 'loading'" role="status" class="ink-soft py-8">Reading the sheet…</p>
    <template v-else>
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Season">
        <label for="solo-raid-date" class="field-label pt-1">Attempt date</label>
        <input
          id="solo-raid-date"
          v-model="store.entry.date"
          type="date"
          class="input-line w-full"
        />
        <div class="flex gap-3 pt-2">
          <!-- A season is two or three digits; the boss name gets the rest of the row. -->
          <label class="flex w-20 shrink-0 flex-col gap-2">
            <span class="field-label">Season</span>
            <input
              :value="store.entry.season ?? ''"
              type="number"
              inputmode="numeric"
              min="1"
              class="input-line w-full tabular-nums"
              @input="setSeason($event.target as HTMLInputElement)"
            />
          </label>
          <label class="flex min-w-0 flex-1 flex-col gap-2">
            <span class="field-label">Boss</span>
            <input
              v-model="store.entry.boss"
              type="text"
              list="solo-raid-bosses"
              autocomplete="off"
              class="input-line w-full"
            />
          </label>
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
        <div class="flex items-baseline justify-between pt-1">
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
    </template>

    <p v-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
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

    <div class="savebar">
      <button type="button" class="btn-save" :disabled="!store.canSave" @click="store.save()">
        {{ store.status === 'saving' ? 'Saving…' : 'Save season' }}
      </button>
    </div>
  </main>
</template>
