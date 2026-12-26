<script setup lang="ts">
import { computed } from 'vue'

import CurrencyIcon from '@/components/CurrencyIcon.vue'
import DayNote from '@/components/DayNote.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import SaveButton from '@/components/SaveButton.vue'
import StickyNote from '@/components/StickyNote.vue'
import { usePullForm } from '@/stores/pullForm'
import { useSocialStore } from '@/stores/socialStore'
import { nikkeReason } from '@/utils/saveReason'

const store = useSocialStore()

usePullForm(store)

// Social pulls cost 10 social points each, so the pull count doubles as a points check.
const points = computed(() => {
  const n = store.row?.[1]
  return typeof n === 'number' ? n * 10 : null
})
</script>

<template>
  <div class="flex w-full max-w-xl flex-col px-4 pb-32">
    <h2 class="sr-only">Social</h2>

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
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Session">
        <label for="social-date" class="field-label pt-1">Date</label>
        <input id="social-date" v-model="store.entry.date" type="date" class="input-line w-full" />
        <DayNote
          v-model:date="store.entry.date"
          form="social"
          :dirty="store.isDirty"
          :saving="store.status === 'saving'"
        />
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
