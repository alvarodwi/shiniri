<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import DayNote from '@/components/DayNote.vue'
import GlossText from '@/components/GlossText.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import SaveButton from '@/components/SaveButton.vue'
import SideEffectPreview from '@/components/SideEffectPreview.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { moldArt } from '@/services/art/art'
import {
  MOLD_FAMILIES,
  SHARDS_PER_PERFECT,
  isPerfect,
  moldFamily,
  moldType,
} from '@/services/molds/moldRows'
import { useMoldsStore } from '@/stores/moldsStore'
import { usePullForm } from '@/stores/pullForm'
import { nikkeReason } from '@/utils/saveReason'

const store = useMoldsStore()

// The picker holds family and variant apart; the store keeps the one sheet string.
const family = ref<string | null>(null)
const perfect = ref(false)
const perfectExists = computed(() => !family.value || moldType(family.value, true) !== null)
watch(
  () => store.entry.moldType,
  (t) => {
    family.value = t ? moldFamily(t) : null
    perfect.value = t ? isPerfect(t) : false
  },
  { immediate: true },
)
const variants = computed(() => [
  { value: 'Normal', label: 'Normal' },
  { value: 'Perfect', label: 'Perfect', disabled: !perfectExists.value },
])
// Switching family keeps Perfect where that mold exists, else falls back to Normal.
const keepPerfect = (f: string) => (moldType(f, perfect.value) ? perfect.value : false)
const picked = (e: Event) => (e.target as HTMLSelectElement).value
function pickMold(f: string | null, p: boolean) {
  family.value = f
  perfect.value = p
  const t = f ? moldType(f, p) : null
  if (t) store.setMoldType(t)
}

const amount = computed(() =>
  /^\d+$/.test(store.entry.amount.trim()) ? Number(store.entry.amount) : null,
)
const tooMany = computed(() => amount.value !== null && store.entry.names.length > amount.value)
const short = computed(
  () =>
    amount.value !== null &&
    !!store.entry.moldType &&
    isPerfect(store.entry.moldType) &&
    store.entry.names.length < amount.value,
)

usePullForm(store)
</script>

<template>
  <div class="flex w-full max-w-xl flex-col px-4 pb-32">
    <h2 class="sr-only">Mold</h2>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p
      v-if="store.status === 'loading' && !store.nikkes.length"
      role="status"
      class="ink-soft py-8"
    >
      Reading the sheet…
    </p>
    <!-- Closed while it saves: the form starts over once the write lands. -->
    <div v-else class="contents" :inert="store.status === 'saving'">
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Mold">
        <label for="molds-date" class="field-label pt-1">Date</label>
        <input id="molds-date" v-model="store.entry.date" type="date" class="input-line w-full" />
        <DayNote
          v-model:date="store.entry.date"
          form="molds"
          :dirty="store.isDirty"
          :saving="store.status === 'saving'"
        />
        <label for="molds-family" class="field-label pt-2"><GlossText text="Mold" hover /></label>
        <select
          id="molds-family"
          :value="family"
          class="input-line w-full"
          @change="pickMold(picked($event), keepPerfect(picked($event)))"
        >
          <option v-for="m in MOLD_FAMILIES" :key="m" :value="m">{{ m }}</option>
        </select>
        <span class="field-label pt-2">Variant</span>
        <TapGroup
          label="Variant"
          variant="box"
          :options="variants"
          :selected="family ? (perfect ? 'Perfect' : 'Normal') : null"
          @pick="pickMold(family, $event === 'Perfect')"
        />
      </StickyNote>

      <StickyNote :index="1" class="mt-5 flex flex-col gap-3" aria-label="Opens">
        <div class="flex flex-col gap-2">
          <label for="molds-amount" class="field-label pt-1">Opens</label>
          <input
            id="molds-amount"
            v-model="store.entry.amount"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            class="input-line w-full"
          />
        </div>

        <SideEffectPreview
          :rows="[
            store.shards !== null &&
              store.shardsAfter !== null && {
                label: 'HQ Perfect shards',
                icon: moldArt('HQ Perfect Mold'),
                before: store.shards,
                after: store.shardsAfter,
                step: SHARDS_PER_PERFECT,
                ready: '{n} HQ Perfect ready',
                short:
                  'Not enough HQ Perfect shards for this, as far as the sheet knows. Save still works.',
              },
            store.tower && {
              label: `${store.entry.moldType.replace(' Mold', '')} shards`,
              icon: moldArt(store.entry.moldType),
              before: store.tower.before,
              after: store.tower.after,
              step: SHARDS_PER_PERFECT,
              ready: '{n} ready to open',
              short: 'Not enough shards for this, as far as the sheet knows. Save still works.',
            },
          ]"
        />
      </StickyNote>

      <StickyNote :index="2" class="mt-5 flex flex-col gap-2" aria-label="SSR pulled">
        <h3 class="field-label pt-1">SSR pulled</h3>
        <NikkePicker
          :nikkes="store.pool"
          :model-value="store.entry.names"
          @update:model-value="store.entry.names = $event"
        />
        <p class="ink-soft text-sm tabular-nums" aria-live="polite">
          SSR: {{ store.entry.names.length }} / {{ store.entry.amount.trim() || '?' }}
        </p>
        <p v-if="tooMany" class="text-accent-ink text-sm">More SSRs than molds opened.</p>
        <p v-else-if="short" class="text-accent-ink text-sm">
          Perfect molds always give an SSR: pick one per mold.
        </p>
        <label for="molds-notes" class="field-label pt-2">Notes</label>
        <input
          id="molds-notes"
          v-model="store.entry.notes"
          type="text"
          placeholder="Optional"
          class="input-line w-full"
        />
      </StickyNote>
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
    <OvercoreRemark v-if="store.remark" class="mt-4" :text="store.remark" />

    <div class="savebar">
      <SaveButton :store="store" :reason="nikkeReason(store)" :saved="!!store.lastSaved"
        >Save session</SaveButton
      >
    </div>
  </div>
</template>
