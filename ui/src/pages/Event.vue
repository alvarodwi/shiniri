<script setup lang="ts">
import { onMounted } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import GlossText from '@/components/GlossText.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import { pullsHint } from '@/services/gacha/pulls'
import { useEventStore } from '@/stores/eventStore'
import { RATE_UP_TYPES } from '@/types/event'

const store = useEventStore()

onMounted(() => store.load())
</script>

<template>
  <div class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <div class="flex flex-wrap items-center gap-3 pt-4">
      <h2 class="page-title">Event</h2>
      <input
        :value="store.entry.date"
        type="date"
        aria-label="Date"
        class="focus rule-ink paper min-h-11 border px-2"
        @input="store.setDate(($event.target as HTMLInputElement).value)"
      />
    </div>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p v-if="store.status === 'loading' && !store.nikkes.length" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else>
      <div class="flex flex-col gap-1 text-sm">
        <span id="banner-type" class="field-label">Banner type</span>
        <div role="group" aria-labelledby="banner-type" class="grid grid-cols-2 gap-1">
          <button
            v-for="t in RATE_UP_TYPES"
            :key="t"
            type="button"
            :aria-pressed="store.entry.rateUpType === t"
            class="focus press rule min-h-11 border px-1"
            :class="store.entry.rateUpType === t ? 'tap-pick font-semibold' : ''"
            @click="store.setRateUpType(t)"
          >
            {{ t }}
          </button>
        </div>
      </div>

      <section class="flex flex-col gap-1 text-sm" aria-label="Rate-up Nikke">
        <h3 class="field-label"><GlossText text="Rate-up" hover /></h3>
        <NikkePicker
          single
          :nikkes="store.pool"
          :model-value="store.entry.rateUpName ? [store.entry.rateUpName] : []"
          @update:model-value="store.setRateUpName($event[0] ?? '')"
        />
      </section>

      <div class="flex flex-wrap gap-3">
        <div class="flex flex-col gap-1 text-sm">
          <label for="event-gems" class="field-label"
            ><CurrencyLabel currency="gems">Gems (multiple of 300)</CurrencyLabel></label
          >
          <input
            id="event-gems"
            v-model="store.entry.gems"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            class="focus rule-ink paper min-h-11 w-28 border px-2"
          />
        </div>
        <div class="flex flex-col gap-1 text-sm">
          <label for="event-tix" class="field-label"
            ><CurrencyLabel currency="adv_recruit_voucher">Tix (vouchers)</CurrencyLabel></label
          >
          <input
            id="event-tix"
            v-model="store.entry.tix"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            aria-describedby="event-pulls-hint"
            class="focus rule-ink paper min-h-11 w-28 border px-2"
          />
        </div>
      </div>
      <p id="event-pulls-hint" class="ink-soft text-sm" aria-live="polite">
        {{ pullsHint(store.entry) }}
      </p>

      <section class="flex flex-col gap-1 text-sm" aria-label="SSR pulled">
        <h3 class="field-label">SSR pulled</h3>
        <NikkePicker
          :nikkes="store.listPool"
          :model-value="store.entry.names"
          :pinned="store.entry.rateUpName"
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
