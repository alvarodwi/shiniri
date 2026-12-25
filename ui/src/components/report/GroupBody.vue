<script setup lang="ts">
import { computed } from 'vue'

import GlossText from '@/components/GlossText.vue'
import StickyNote from '@/components/StickyNote.vue'
import type { Row } from '@/services/report/types'
import { HERO_EMOJI, REPORT_LOOK } from '@/services/stats/categoryLook'
import { useReportStore } from '@/stores/reportStore'
import { NOTE_COLORS } from '@/utils/sticker'

// `grid`: the overview's figures, one small note each. Otherwise every block is a note, the first in
// the section's own pastel, its bars strips of tape in the next pastels.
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
const first = NOTE_COLORS.indexOf(REPORT_LOOK[props.id]?.color ?? 'yellow')
const pastel = (i: number) => NOTE_COLORS[(first + i) % NOTE_COLORS.length]!
</script>

<template>
  <p v-if="!state || state.status === 'loading'" class="ink-soft py-4" role="status">
    <span class="emoji-sticker mr-2 inline-block -rotate-6" aria-hidden="true">📖</span>Reading…
  </p>
  <p v-else-if="state.status === 'empty'" class="ink-soft py-4">
    <span class="emoji-sticker mr-2 inline-block rotate-8" aria-hidden="true">🫙</span>Nothing
    logged
  </p>
  <p
    v-else-if="state.status === 'error'"
    role="alert"
    class="flex flex-wrap items-center gap-2 py-4 text-[var(--err)]"
  >
    <span class="emoji-sticker" aria-hidden="true">⚠️</span>{{ state.error }}
    <button type="button" class="btn-tape focus" @click="store.show(id)">
      <span class="tape-emoji rotate-8" aria-hidden="true">🔄</span>Retry
    </button>
  </p>

  <div v-else-if="grid" class="grid grid-cols-2 gap-4 pt-2">
    <template v-for="b in state.blocks" :key="b.title">
      <StickyNote
        v-for="(r, i) in b.rows"
        :key="r.label"
        :index="i"
        class="flex flex-col gap-0.5 !pt-4"
      >
        <span
          v-if="HERO_EMOJI[r.label]"
          class="emoji-sticker pointer-events-none absolute -top-3 -right-1 text-2xl"
          :class="i % 2 ? '-rotate-10' : 'rotate-12'"
          aria-hidden="true"
          >{{ HERO_EMOJI[r.label] }}</span
        >
        <span class="running-head pr-5 [&_[role=note]]:w-full"><GlossText :text="r.label" /></span>
        <span class="font-display text-[2rem] leading-tight font-semibold tabular-nums">{{
          show(r.value)
        }}</span>
        <span v-if="sub(r)" class="text-xs italic">{{ sub(r) }}</span>
      </StickyNote>
    </template>
  </div>

  <template v-else>
    <StickyNote
      v-for="(b, bi) in state.blocks"
      :key="bi"
      :color="pastel(bi)"
      :index="bi"
      class="flex flex-col gap-1 !px-4 !pt-5 !pb-4"
    >
      <h3 v-if="b.title" class="running-head pb-1"><GlossText :text="b.title" /></h3>
      <p v-if="b.bar && !b.rows.length" class="italic">Nothing logged</p>
      <div v-for="r in b.rows" :key="r.label" class="py-1">
        <div class="flex items-baseline gap-2">
          <span class="shrink-0"><GlossText :text="r.label" /></span>
          <span class="leader" aria-hidden="true" />
          <span class="text-right font-semibold tabular-nums">
            {{ money(r.value)?.main ?? show(r.value)
            }}<small v-if="money(r.value)" class="font-normal">{{ money(r.value)!.usd }}</small>
          </span>
        </div>
        <div
          v-if="r.share !== undefined && r.share > 0"
          class="bar-tape mt-1"
          :style="{
            width: `${Math.round(r.share * 100)}%`,
            background: `var(--note-${pastel(bi + 2)})`,
          }"
          role="presentation"
        />
        <span v-if="sub(r) || r.undated" class="block text-xs italic">
          {{ r.undated ? 'all time' : sub(r) }}
        </span>
      </div>
      <div v-if="b.total" class="flex items-baseline gap-2 pt-2">
        <span class="italic"><GlossText :text="b.total.label" /></span>
        <span class="leader" aria-hidden="true" />
        <span class="font-display text-[1.5rem] leading-tight font-semibold tabular-nums">
          <span class="total-mark" :style="{ '--mark': `var(--note-${pastel(bi + 1)})` }">{{
            money(b.total.value)?.main ?? show(b.total.value)
          }}</span
          ><small v-if="money(b.total.value)" class="font-[Literata] text-sm font-normal">{{
            money(b.total.value)!.usd
          }}</small>
        </span>
      </div>
    </StickyNote>
  </template>
</template>

<style scoped>
/* A contents line's dotted leaders between the label and its figure. */
.leader {
  flex: 1;
  min-width: 1rem;
  border-bottom: 1.5px dotted var(--line);
  translate: 0 -0.25em;
}
/* A share as a strip of pastel tape, edged in note ink so it reads on any pastel. */
.bar-tape {
  height: 9px;
  min-width: 6px;
  border: 1.5px solid color-mix(in srgb, var(--note-ink) 50%, transparent);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.15);
}
/* The block's total, swiped with a highlighter. */
.total-mark {
  background: linear-gradient(transparent 52%, var(--mark) 52%, var(--mark) 92%, transparent 92%);
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
  padding-inline: 0.15em;
}
</style>
