<script setup lang="ts">
import { onMounted } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import GlossText from '@/components/GlossText.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import SavedStamp from '@/components/SavedStamp.vue'
import TapGroup from '@/components/TapGroup.vue'
import { MAX_COPIES } from '@/config/limits'
import { useSpareBodyStore } from '@/stores/spareBodyStore'
import { SPARE_SOURCES } from '@/types/spareBody'
import type { SpareSource } from '@/types/spareBody'

const SOURCE_OPTIONS = SPARE_SOURCES.map((s) => ({ value: s, label: s }))
const SOURCE_ICON = {
  'Gold Mileage': 'gold_mileage',
  'Silver Mileage': 'silver_mileage',
  'Union Chip': 'union_chip',
} as const

const store = useSpareBodyStore()

onMounted(() => store.load())
</script>

<template>
  <div class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <div class="flex flex-wrap items-center gap-3 pt-4">
      <h2 class="page-title">Exchange</h2>
      <input v-model="store.entry.date" type="date" aria-label="Date" class="input-line" />
    </div>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p v-if="store.status === 'loading' && !store.nikkes.length" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else>
      <TapGroup
        label="Source"
        :options="SOURCE_OPTIONS"
        :selected="store.entry.source"
        @pick="store.setSource($event as SpareSource)"
      >
        <template #label="{ option }">
          <CurrencyLabel :currency="SOURCE_ICON[option.value as SpareSource]"
            ><GlossText :text="option.label" hover
          /></CurrencyLabel>
        </template>
      </TapGroup>

      <section class="flex flex-col gap-1 text-sm" aria-label="Target">
        <h3 class="field-label">Target</h3>
        <NikkePicker
          v-if="store.entry.source"
          single
          :nikkes="store.pool"
          :model-value="store.entry.target ? [store.entry.target] : []"
          @update:model-value="store.entry.target = $event[0] ?? ''"
        />
        <p v-else class="ink-soft">Pick a source first.</p>
      </section>

      <div class="flex flex-col gap-1 text-sm">
        <label for="sparebody-copies" class="field-label">Copies</label>
        <input
          id="sparebody-copies"
          v-model="store.entry.copies"
          aria-describedby="sparebody-copies-hint"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          class="input-line w-28"
        />
        <p id="sparebody-copies-hint" class="ink-soft">
          1 to {{ MAX_COPIES }} copies, one row each.
        </p>
      </div>

      <label class="flex flex-col gap-1 text-sm">
        <span class="field-label">Notes</span>
        <input v-model="store.entry.notes" type="text" placeholder="Optional" class="input-line" />
      </label>
    </template>

    <p v-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
    <SavedStamp v-if="store.lastSaved" :key="store.lastSaved"
      >Saved to {{ store.lastSaved }}.</SavedStamp
    >
    <OvercoreRemark v-if="store.remark" :text="store.remark" />

    <div class="savebar">
      <button type="button" class="btn-save" :disabled="!store.canSave" @click="store.save()">
        {{ store.status === 'saving' ? 'Saving…' : 'Save' }}
      </button>
    </div>
  </div>
</template>
