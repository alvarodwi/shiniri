<script setup lang="ts">
import { onMounted } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import { pullsHint } from '@/services/gacha/pulls'
import { useOrdinaryStore } from '@/stores/ordinaryStore'

const store = useOrdinaryStore()

onMounted(() => store.load())
</script>

<template>
  <div class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <div class="flex flex-wrap items-center gap-3 pt-4">
      <h2 class="page-title">Ordinary</h2>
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
      <div class="flex flex-wrap gap-3">
        <div class="flex flex-col gap-1 text-sm">
          <label for="ordinary-gems" class="field-label"
            ><CurrencyLabel currency="gems">Gems (multiple of 300)</CurrencyLabel></label
          >
          <input
            id="ordinary-gems"
            v-model="store.entry.gems"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            class="focus rule-ink paper min-h-11 w-28 border px-2"
          />
        </div>
        <div class="flex flex-col gap-1 text-sm">
          <label for="ordinary-tix" class="field-label"
            ><CurrencyLabel currency="recruit_voucher">Tix (vouchers)</CurrencyLabel></label
          >
          <input
            id="ordinary-tix"
            v-model="store.entry.tix"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            aria-describedby="ordinary-pulls-hint"
            class="focus rule-ink paper min-h-11 w-28 border px-2"
          />
        </div>
      </div>
      <p id="ordinary-pulls-hint" class="ink-soft text-sm" aria-live="polite">
        {{ pullsHint(store.entry) }}
      </p>

      <section class="flex flex-col gap-1 text-sm" aria-label="SSR pulled">
        <h3 class="field-label">SSR pulled</h3>
        <NikkePicker
          :nikkes="store.pool"
          :model-value="store.entry.names"
          @update:model-value="store.entry.names = $event"
        />
        <p class="ink-soft tabular-nums" aria-live="polite">SSR: {{ store.entry.names.length }}</p>
      </section>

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
        {{ store.status === 'saving' ? 'Saving…' : 'Save session' }}
      </button>
    </div>
  </div>
</template>
