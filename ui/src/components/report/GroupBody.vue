<script setup lang="ts">
import { computed } from 'vue'

import GlossText from '@/components/GlossText.vue'
import type { Row } from '@/services/report/types'
import { useReportStore } from '@/stores/reportStore'

const props = defineProps<{ id: string; grid?: boolean }>()
const store = useReportStore()
const state = computed(() => store.groups[props.id])

const show = (value: string | null) => value ?? '—'
const sub = (row: Row) => row.sub ?? (row.all !== undefined ? `all time ${show(row.all)}` : '')
// Rupiah first; the USD figure the fact appends goes small.
const money = (value: string | null) => {
  const m = value?.match(/^(.*?)( \(\$[\d,.]+\))$/)
  return m ? { main: m[1], usd: m[2] } : null
}
</script>

<template>
  <p v-if="!state || state.status === 'loading'" class="ink-soft text-sm" role="status">Reading…</p>
  <p v-else-if="state.status === 'empty'" class="ink-soft">Nothing logged</p>
  <p v-else-if="state.status === 'error'" role="alert" class="text-accent-ink">
    {{ state.error }}
    <button type="button" class="btn-line ml-2" @click="store.show(id)">Retry</button>
  </p>
  <template v-else>
    <div
      v-for="(b, bi) in state.blocks"
      :key="bi"
      :class="grid ? 'grid grid-cols-2 gap-3' : 'flex flex-col'"
    >
      <p v-if="b.title" class="ink-soft pt-2 text-sm font-semibold">
        <GlossText :text="b.title" />
      </p>
      <p v-if="b.bar && !b.rows.length" class="ink-soft">Nothing logged</p>
      <div
        v-for="r in b.rows"
        :key="r.label"
        class="border-b border-dotted py-1.5"
        :class="grid && 'flex flex-col'"
      >
        <div class="flex items-baseline justify-between gap-3">
          <GlossText :text="r.label" />
          <span class="text-right font-semibold tabular-nums">
            {{ money(r.value)?.main ?? show(r.value)
            }}<small v-if="money(r.value)" class="ink-soft font-normal">{{
              money(r.value)!.usd
            }}</small>
          </span>
        </div>
        <div
          v-if="r.share !== undefined"
          class="bg-gold/30 mt-1 h-1.5"
          :style="{ width: `${Math.round(r.share * 100)}%` }"
          role="presentation"
        />
        <span v-if="sub(r) || r.undated" class="ink-soft text-xs">
          {{ r.undated ? 'all time' : sub(r) }}
        </span>
      </div>
      <div v-if="b.total" class="flex items-baseline justify-between gap-3 pt-1.5 font-bold">
        <GlossText :text="b.total.label" />
        <span class="tabular-nums">
          {{ money(b.total.value)?.main ?? show(b.total.value)
          }}<small v-if="money(b.total.value)" class="ink-soft font-normal">{{
            money(b.total.value)!.usd
          }}</small>
        </span>
      </div>
    </div>
  </template>
</template>
