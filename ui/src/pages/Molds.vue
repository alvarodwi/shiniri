<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import ManufacturerTaps from '@/components/gear/ManufacturerTaps.vue'
import GlossText from '@/components/GlossText.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import {
  MOLD_MAKERS,
  MOLD_OTHERS,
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
    <h2 class="page-title pt-4">Mold</h2>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p v-if="store.status === 'loading' && !store.nikkes.length" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else>
      <div class="flex flex-wrap gap-3">
        <label class="flex flex-col gap-1 text-sm">
          Date
          <input
            v-model="store.entry.date"
            type="date"
            class="focus rule-ink paper min-h-11 border px-2"
          />
        </label>
      </div>

      <div class="flex flex-col gap-1 text-sm">
        <span id="mold-family" class="font-semibold"><GlossText text="Mold" hover /></span>
        <ManufacturerTaps
          :model-value="maker"
          label="Manufacturer mold"
          :options="MOLD_MAKERS"
          @update:model-value="pickMold($event, keepPerfect($event))"
        />
        <div role="group" aria-label="HQ or Purple" class="mt-1 grid grid-cols-2 gap-1">
          <button
            v-for="f in MOLD_OTHERS"
            :key="f"
            type="button"
            :aria-pressed="family === f"
            class="focus press rule min-h-11 border"
            :class="family === f ? 'tap-pick font-semibold' : ''"
            @click="pickMold(f, keepPerfect(f))"
          >
            {{ f }}
          </button>
        </div>
        <div role="group" aria-label="Variant" class="rule-ink mt-2 grid grid-cols-2 border">
          <button
            v-for="v in [false, true]"
            :key="String(v)"
            type="button"
            :aria-pressed="!!family && perfect === v"
            :disabled="v && !perfectExists"
            class="focus press min-h-11 disabled:opacity-45"
            :class="[
              v ? 'rule-ink border-l' : '',
              family && perfect === v ? 'tap-pick font-semibold' : '',
            ]"
            @click="pickMold(family, v)"
          >
            {{ v ? 'Perfect' : 'Normal' }}
          </button>
        </div>
      </div>

      <div class="flex flex-wrap gap-3">
        <div class="flex flex-col gap-1 text-sm">
          <label for="molds-amount">Amount opened</label>
          <input
            id="molds-amount"
            v-model="store.entry.amount"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            class="focus rule-ink paper min-h-11 w-28 border px-2"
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

      <label class="flex flex-col gap-1 text-sm">
        Notes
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
