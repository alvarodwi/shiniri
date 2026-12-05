<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import CurrencyIcon from '@/components/CurrencyIcon.vue'
import CurrencyLabel from '@/components/CurrencyLabel.vue'
import { GEMS_PER_PULL, pulls, splitPulls } from '@/services/gacha/pulls'

// Pulls are entered once and paid in gems; tix replace gems one for one. The gems/tix pair stays the
// model, so stores and sheet rows are untouched.
const props = defineProps<{ id: string; tixIcon: 'recruit_voucher' | 'adv_recruit_voucher' }>()
const gems = defineModel<string>('gems', { required: true })
const tix = defineModel<string>('tix', { required: true })

const digits = (e: Event) =>
  ((e.target as HTMLInputElement).value = (e.target as HTMLInputElement).value.replace(/\D/g, ''))

const fromModel = () =>
  !gems.value && !tix.value
    ? ''
    : String(Number(tix.value || 0) + Number(gems.value || 0) / GEMS_PER_PULL)
const times = ref(fromModel())
// A save resets the entry from outside: clear the typed count too.
watch([gems, tix], () => !gems.value && !tix.value && (times.value = ''))

function push(t: string, x: string) {
  times.value = t
  ;({ gems: gems.value, tix: tix.value } = splitPulls(t, x))
}
const allTix = () => push(times.value, tix.value === times.value ? '0' : times.value)
const spend = computed(() => pulls({ gems: gems.value, tix: tix.value }))
const field = 'input-line w-full min-w-0 tabular-nums'
</script>

<template>
  <div class="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
    <div class="flex flex-col gap-1 text-sm">
      <label :for="`${props.id}-pulls`" class="field-label flex min-h-7 items-center">Pulls</label>
      <input
        :id="`${props.id}-pulls`"
        :value="times"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        :aria-describedby="`${props.id}-spend`"
        :class="field"
        @input="push(digits($event), tix)"
      />
    </div>
    <div class="flex flex-col gap-1 text-sm">
      <label :for="`${props.id}-tix`" class="field-label flex min-h-7 items-center"
        ><CurrencyLabel :currency="props.tixIcon">Tix</CurrencyLabel></label
      >
      <input
        :id="`${props.id}-tix`"
        :value="tix"
        :disabled="!times"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        :aria-describedby="`${props.id}-spend`"
        :class="[field, 'disabled:opacity-45']"
        @input="push(times, digits($event))"
      />
    </div>
    <!-- A tape shortcut that names what it will do: all tix, or back to all gems once it has. -->
    <button
      type="button"
      class="btn-tape focus min-w-31 disabled:opacity-45"
      :disabled="!times"
      @click="allTix"
    >
      <template v-if="times && tix === times">
        <span class="tape-emoji -rotate-8" aria-hidden="true">💎</span>All gems
      </template>
      <template v-else>
        <span class="tape-emoji rotate-10" aria-hidden="true">🎟️</span>All tix
      </template>
    </button>
  </div>
  <p :id="`${props.id}-spend`" class="ink-soft text-sm tabular-nums" aria-live="polite">
    <template v-if="spend">
      {{ spend.times }} pulls = {{ spend.gems.toLocaleString('en-US') }}
      <CurrencyIcon currency="gems" alt="gems" class="sticker-sm" /> + {{ spend.tix }}
      <CurrencyIcon :currency="props.tixIcon" alt="tix" class="sticker-sm" />
    </template>
    <template v-else-if="gems || tix">Under 1 pull</template>
    <template v-else>
      1 pull = {{ GEMS_PER_PULL }} <CurrencyIcon currency="gems" alt="gems" class="sticker-sm" /> =
      1
      <CurrencyIcon :currency="props.tixIcon" alt="tix" class="sticker-sm" />
    </template>
  </p>
</template>
