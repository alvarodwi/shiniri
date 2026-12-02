<script setup lang="ts">
import { computed, onMounted } from 'vue'

import GlossText from '@/components/GlossText.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import PullSpend from '@/components/PullSpend.vue'
import SavedStamp from '@/components/SavedStamp.vue'
import TapGroup from '@/components/TapGroup.vue'
import { bannerTag, comingUp } from '@/services/banner/banners'
import { useEventStore } from '@/stores/eventStore'
import { RATE_UP_TYPES } from '@/types/event'
import { gameDay } from '@/utils/gameDay'

const RATE_UP_OPTIONS = RATE_UP_TYPES.map((t) => ({ value: t, label: t }))

const store = useEventStore()
const today = gameDay()
const coming = computed(() => comingUp(store.banners, today))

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
        class="input-line"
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
        <TapGroup
          label="Banner type"
          :options="RATE_UP_OPTIONS"
          :selected="store.entry.rateUpType"
          :cols="2"
          @pick="store.setRateUpType($event as (typeof RATE_UP_TYPES)[number])"
        />
      </div>

      <section class="flex flex-col gap-1 text-sm" aria-label="Banner calendar">
        <h3 class="field-label">Banner calendar</h3>
        <p v-if="!coming.length" class="ink-soft">
          No banners listed yet. The calendar updates on patch day.
        </p>
        <ul v-else class="flex flex-col gap-1">
          <li
            v-for="b in coming"
            :key="`${b.kind}-${b.resourceId}-${b.costume ?? ''}-${b.start}`"
            class="flex flex-wrap justify-between gap-x-3"
          >
            <span
              >{{ b.name }}<template v-if="b.costume"> · {{ b.costume }}</template></span
            >
            <span class="ink-soft tabular-nums">
              {{ b.start }} → {{ b.end }} · {{ bannerTag(b, today) }}
            </span>
          </li>
        </ul>
      </section>

      <section class="flex flex-col gap-1 text-sm" aria-label="Rate-up Nikke">
        <h3 class="field-label"><GlossText text="Rate-up" hover /></h3>
        <button
          v-if="store.locked || store.showAll"
          type="button"
          class="btn-line self-start"
          :aria-pressed="store.showAll"
          @click="store.showAll = !store.showAll"
        >
          {{ store.showAll ? 'Show live banners only' : 'Banner live on this date · show all' }}
        </button>
        <NikkePicker
          single
          :nikkes="store.pool"
          :model-value="store.entry.rateUpName ? [store.entry.rateUpName] : []"
          @update:model-value="store.setRateUpName($event[0] ?? '')"
        />
      </section>

      <PullSpend
        id="event"
        v-model:gems="store.entry.gems"
        v-model:tix="store.entry.tix"
        tix-icon="adv_recruit_voucher"
      />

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
