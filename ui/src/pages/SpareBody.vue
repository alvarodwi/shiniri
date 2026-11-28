<script setup lang="ts">
import { onMounted } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import GlossText from '@/components/GlossText.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import { MAX_COPIES } from '@/config/limits'
import { useSpareBodyStore } from '@/stores/spareBodyStore'
import { SPARE_SOURCES } from '@/types/spareBody'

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
      <input
        v-model="store.entry.date"
        type="date"
        aria-label="Date"
        class="focus rule-ink paper min-h-11 border px-2"
      />
    </div>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p v-if="store.status === 'loading' && !store.nikkes.length" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else>
      <div role="group" aria-label="Source" class="flex flex-wrap gap-2 text-sm">
        <button
          v-for="s in SPARE_SOURCES"
          :key="s"
          type="button"
          :aria-pressed="store.entry.source === s"
          class="focus press rule flex min-h-11 items-center border px-3"
          :class="store.entry.source === s ? 'tap-pick font-semibold' : ''"
          @click="store.setSource(s)"
        >
          <CurrencyLabel :currency="SOURCE_ICON[s]"><GlossText :text="s" hover /></CurrencyLabel>
        </button>
      </div>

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
          class="focus rule-ink paper min-h-11 w-28 border px-2"
        />
        <p id="sparebody-copies-hint" class="ink-soft">
          1 to {{ MAX_COPIES }} copies, one row each.
        </p>
      </div>

      <label class="flex flex-col gap-1 text-sm">
        <span class="field-label">Notes</span>
        <input
          v-model="store.entry.notes"
          type="text"
          placeholder="Optional"
          class="focus rule-ink paper min-h-11 border px-2"
        />
      </label>
    </template>

    <p v-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
    <p
      v-if="store.lastSaved"
      :key="store.lastSaved"
      role="status"
      class="stamp-in text-seal dark:text-gold flex items-center gap-2 py-1"
    >
      <span class="i-ph-seal-check-duotone text-2xl" aria-hidden="true" />
      <span class="ink">Saved to {{ store.lastSaved }}.</span>
    </p>
    <p v-if="store.remark" role="status" class="py-1">{{ store.remark }}</p>

    <div class="savebar">
      <button type="button" class="btn-save" :disabled="!store.canSave" @click="store.save()">
        {{ store.status === 'saving' ? 'Saving…' : 'Save' }}
      </button>
    </div>
  </div>
</template>
