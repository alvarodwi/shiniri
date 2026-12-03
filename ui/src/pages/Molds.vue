<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import ManufacturerTaps from '@/components/gear/ManufacturerTaps.vue'
import GlossText from '@/components/GlossText.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import SavedStamp from '@/components/SavedStamp.vue'
import SideEffectPreview from '@/components/SideEffectPreview.vue'
import TapGroup from '@/components/TapGroup.vue'
import {
  MOLD_MAKERS,
  MOLD_OTHERS,
  SHARDS_PER_PERFECT,
  isPerfect,
  moldFamily,
  moldType,
} from '@/services/molds/moldRows'
import { useMoldsStore } from '@/stores/moldsStore'

const store = useMoldsStore()

// The picker holds family and variant apart so either can be chosen first; the store keeps the one
// sheet string, which is set once both exist.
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
const OTHER_OPTIONS = MOLD_OTHERS.map((f) => ({ value: f, label: f }))
const variants = computed(() => [
  { value: 'Normal', label: 'Normal' },
  { value: 'Perfect', label: 'Perfect', disabled: !perfectExists.value },
])
const maker = computed(() => MOLD_MAKERS.find((m) => m === family.value) ?? null)
// Switching family keeps Perfect where that mold exists, else falls back to Normal.
const keepPerfect = (f: string) => (moldType(f, perfect.value) ? perfect.value : false)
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

onMounted(() => store.load())
</script>

<template>
  <div class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <div class="flex flex-wrap items-center gap-3 pt-4">
      <h2 class="page-title">Mold</h2>
      <input v-model="store.entry.date" type="date" aria-label="Date" class="input-line" />
    </div>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p v-if="store.status === 'loading' && !store.nikkes.length" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else>
      <div class="flex flex-col gap-1 text-sm">
        <span id="mold-family" class="field-label"><GlossText text="Mold" hover /></span>
        <ManufacturerTaps
          :model-value="maker"
          label="Manufacturer mold"
          :options="MOLD_MAKERS"
          @update:model-value="pickMold($event, keepPerfect($event))"
        />
        <TapGroup
          label="HQ or Purple"
          :options="OTHER_OPTIONS"
          :selected="family"
          @pick="pickMold($event, keepPerfect($event))"
        />
        <TapGroup
          class="mt-2"
          label="Variant"
          :options="variants"
          :selected="family ? (perfect ? 'Perfect' : 'Normal') : null"
          @pick="pickMold(family, $event === 'Perfect')"
        />
      </div>

      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1 text-sm">
          <label for="molds-amount" class="field-label">Opens</label>
          <input
            id="molds-amount"
            v-model="store.entry.amount"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            class="input-line"
          />
        </div>
      </div>

      <section class="flex flex-col gap-1 text-sm" aria-label="SSR pulled">
        <h3 class="field-label">SSR pulled</h3>
        <NikkePicker
          :nikkes="store.pool"
          :model-value="store.entry.names"
          @update:model-value="store.entry.names = $event"
        />
        <p aria-live="polite">
          SSR: {{ store.entry.names.length }} / {{ store.entry.amount.trim() || '?' }}
        </p>
        <p v-if="tooMany" class="text-accent-ink">More SSRs than molds opened.</p>
        <p v-else-if="short" class="text-accent-ink">
          Perfect molds always give an SSR: pick one per mold.
        </p>
      </section>

      <SideEffectPreview
        v-if="store.shards !== null && store.shardsAfter !== null"
        label="HQ Perfect shards"
        :before="store.shards"
        :after="store.shardsAfter"
        :step="SHARDS_PER_PERFECT"
        ready="{n} HQ Perfect ready"
        short="Not enough HQ Perfect shards for this, as far as the sheet knows. Save still works."
      />

      <SideEffectPreview
        v-if="store.tower"
        :label="`${store.entry.moldType.replace(' Mold', '')} shards`"
        :before="store.tower.before"
        :after="store.tower.after"
        :step="SHARDS_PER_PERFECT"
        ready="{n} ready to open"
        short="Not enough shards for this, as far as the sheet knows. Save still works."
      />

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
        {{ store.status === 'saving' ? 'Saving…' : 'Save session' }}
      </button>
    </div>
  </div>
</template>
