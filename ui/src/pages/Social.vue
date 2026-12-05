<script setup lang="ts">
import { computed, onMounted } from 'vue'

import CurrencyIcon from '@/components/CurrencyIcon.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import StickyNote from '@/components/StickyNote.vue'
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
  <div class="flex w-full max-w-xl flex-col px-4 pb-32">
    <h2 class="page-title pt-2 text-center">Social</h2>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p
      v-if="store.status === 'loading' && !store.nikkes.length"
      role="status"
      class="ink-soft py-8"
    >
      Reading the sheet…
    </p>
    <template v-else>
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Session">
        <label for="social-date" class="field-label pt-1">Date</label>
        <input id="social-date" v-model="store.entry.date" type="date" class="input-line w-full" />
      </StickyNote>

      <StickyNote :index="1" class="mt-5 flex flex-col gap-2" aria-label="Pulls">
        <label for="social-times" class="field-label pt-1">Pulls</label>
        <input
          id="social-times"
          v-model="store.entry.times"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          aria-describedby="social-times-hint"
          class="input-line w-full"
        />
        <span
          id="social-times-hint"
          class="ink-soft flex items-center gap-1 text-sm tabular-nums"
          aria-live="polite"
          >{{ points === null ? '1 pull' : `${store.row?.[1]} pulls` }} = {{ points ?? 10 }}
          <CurrencyIcon currency="social_points" alt="social points"
        /></span>
      </StickyNote>

      <StickyNote :index="2" class="mt-5 flex flex-col gap-2" aria-label="SSR pulled">
        <h3 class="field-label pt-1">SSR pulled</h3>
        <NikkePicker
          :nikkes="store.ssrNikkes"
          :model-value="store.entry.names"
          @update:model-value="store.entry.names = $event"
        />
        <p class="ink-soft text-sm tabular-nums" aria-live="polite">
          SSR: {{ store.entry.names.length }}
        </p>
        <label for="social-notes" class="field-label pt-2">Notes</label>
        <input
          id="social-notes"
          v-model="store.entry.notes"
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
    <OvercoreRemark v-if="store.remark" class="mt-4" :text="store.remark" />

    <div class="savebar">
      <button type="button" class="btn-save" :disabled="!store.canSave" @click="store.save()">
        {{ store.status === 'saving' ? 'Saving…' : 'Save session' }}
      </button>
    </div>
  </div>
</template>
