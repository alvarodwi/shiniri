<script setup lang="ts">
import { computed, onMounted } from 'vue'

import CurrencyIcon from '@/components/CurrencyIcon.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import SavedStamp from '@/components/SavedStamp.vue'
import { useSocialStore } from '@/stores/socialStore'

const store = useSocialStore()

onMounted(() => store.load())

// Social pulls cost 10 social points each, so the pull count doubles as a points check.
const points = computed(() => {
  const n = store.row?.[1]
  return typeof n === 'number' ? n * 10 : null
})
</script>

<template>
  <div class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <div class="flex flex-wrap items-center gap-3 pt-4">
      <h2 class="page-title">Social</h2>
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
          <label for="social-times" class="field-label">Times (pulls)</label>
          <input
            id="social-times"
            v-model="store.entry.times"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            aria-describedby="social-times-hint"
            class="focus rule-ink paper min-h-11 w-24 border px-2"
          />
          <span id="social-times-hint" class="ink-soft" aria-live="polite"
            >{{ points === null ? '1 pull' : `${store.row?.[1]} pulls` }} = {{ points ?? 10 }}
            <CurrencyIcon currency="social_points" alt="social points"
          /></span>
        </div>
      </div>

      <section class="flex flex-col gap-1 text-sm" aria-label="SSR pulled">
        <h3 class="field-label">SSR pulled</h3>
        <NikkePicker
          :nikkes="store.ssrNikkes"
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
    <SavedStamp v-if="store.lastSaved" :key="store.lastSaved"
      >Saved to {{ store.lastSaved }}.</SavedStamp
    >
    <OvercoreRemark v-if="store.remark" :text="store.remark" />

    <div class="savebar">
      <button type="button" class="btn-save" :disabled="!store.canSave" @click="store.save()">
        {{ store.status === 'saving' ? 'Saving…' : 'Save session' }}
      </button>
    </div>
  </div>
</template>
