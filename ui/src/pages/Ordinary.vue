<script setup lang="ts">
import { onMounted } from 'vue'

import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import PullSpend from '@/components/PullSpend.vue'
import SavedStamp from '@/components/SavedStamp.vue'
import SideEffectPreview from '@/components/SideEffectPreview.vue'
import { GEMS_PER_PULL } from '@/services/gacha/pulls'
import { SPARK } from '@/services/mileage/mileage'
import { useOrdinaryStore } from '@/stores/ordinaryStore'

const store = useOrdinaryStore()

onMounted(() => store.load())
</script>

<template>
  <div class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <div class="flex flex-wrap items-center gap-3 pt-4">
      <h2 class="page-title">Ordinary</h2>
      <input v-model="store.entry.date" type="date" aria-label="Date" class="input-line" />
    </div>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p v-if="store.status === 'loading' && !store.nikkes.length" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else>
      <PullSpend
        id="ordinary"
        v-model:gems="store.entry.gems"
        v-model:tix="store.entry.tix"
        tix-icon="recruit_voucher"
      />

      <SideEffectPreview
        v-if="store.gems && store.gemsAfter !== null"
        label="Gems"
        currency="gems"
        :before="store.gems.balance"
        :after="store.gemsAfter"
        :step="GEMS_PER_PULL"
        ready="{n} pulls ready"
        :since="store.gems.since"
        short="Not enough gems left since the last Profile snapshot."
      />
      <SideEffectPreview
        v-if="store.tix && store.tixAfter !== null"
        label="Recruit vouchers"
        currency="recruit_voucher"
        :before="store.tix.balance"
        :after="store.tixAfter"
        :step="1"
        ready="{n} pulls ready"
        short="Not enough vouchers left since the last Profile snapshot."
      />

      <SideEffectPreview
        v-if="store.mileage && store.mileageAfter !== null"
        label="Silver mileage"
        currency="silver_mileage"
        :before="store.mileage.balance"
        :after="store.mileageAfter"
        :step="SPARK"
        ready="{n} sparks ready"
        :since="store.mileage.since"
      />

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
