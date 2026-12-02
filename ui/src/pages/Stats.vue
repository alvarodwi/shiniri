<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

import { GROUPS, HERO } from '@/services/report'
import { periodOptions } from '@/services/report/engine'
import type { Row } from '@/services/report/types'
import { useReportStore } from '@/stores/reportStore'
import { gameDay } from '@/utils/gameDay'

const store = useReportStore()
const periods = periodOptions(gameDay(new Date()))
const root = ref<HTMLElement>()
let observer: IntersectionObserver | undefined

const show = (value: string | null) => value ?? '—'
// "Nothing logged" and the dash only differ by what the reader should conclude: no rows vs no answer.
const sub = (row: Row) => row.sub ?? (row.all !== undefined ? `all time ${show(row.all)}` : '')
// Rupiah first, the USD figure the fact appends goes small.
const money = (value: string | null) => {
  const m = value?.match(/^(.*?)( \(\$[\d,.]+\))$/)
  return m ? { main: m[1], usd: m[2] } : null
}

// A group reads when it is about one screen from the viewport, and only once.
onMounted(() => {
  store.reset()
  observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        observer?.unobserve(e.target)
        store.show((e.target as HTMLElement).dataset.group!)
      }
    },
    { rootMargin: '100% 0px' },
  )
  root.value?.querySelectorAll('[data-group]').forEach((el) => observer?.observe(el))
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <main ref="root" class="flex w-full max-w-xl flex-1 flex-col gap-6 px-4 pb-8">
    <div class="flex items-center justify-between gap-3 py-4">
      <h2 class="page-title">Stats</h2>
      <label class="flex items-center gap-2 text-sm">
        <span class="ink-soft">Period</span>
        <select
          class="btn-line paper"
          :value="store.period"
          @change="store.setPeriod(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="p in periods" :key="p" :value="p">{{ p }}</option>
        </select>
      </label>
    </div>

    <section
      v-for="g in [HERO, ...GROUPS]"
      :key="g.id"
      :data-group="g.id"
      :aria-label="g.title"
      class="flex flex-col gap-3"
    >
      <h3 v-if="g.id !== HERO.id" class="border-gold border-b-2 pb-1 text-xl font-bold">
        {{ g.title }}
      </h3>
      <p
        v-if="!store.groups[g.id] || store.groups[g.id].status === 'loading'"
        class="ink-soft text-sm"
        role="status"
      >
        Reading…
      </p>
      <p v-else-if="store.groups[g.id].status === 'empty'" class="ink-soft">Nothing logged</p>
      <p v-else-if="store.groups[g.id].status === 'error'" role="alert" class="text-accent-ink">
        {{ (store.groups[g.id] as { error: string }).error }}
        <button type="button" class="btn-line ml-2" @click="store.show(g.id)">Retry</button>
      </p>
      <template v-else>
        <div
          v-for="(b, bi) in (
            store.groups[g.id] as { blocks: import('@/services/report/types').BlockResult[] }
          ).blocks"
          :key="bi"
          :class="g.id === HERO.id ? 'grid grid-cols-2 gap-3' : 'flex flex-col'"
        >
          <p v-if="b.title" class="ink-soft pt-2 text-sm font-semibold">{{ b.title }}</p>
          <p v-if="b.bar && !b.rows.length" class="ink-soft">Nothing logged</p>
          <div
            v-for="r in b.rows"
            :key="r.label"
            class="border-b border-dotted py-1.5"
            :class="g.id === HERO.id && 'flex flex-col'"
          >
            <div class="flex items-baseline justify-between gap-3">
              <span>{{ r.label }}</span>
              <span class="text-right font-semibold tabular-nums"
                >{{ money(r.value)?.main ?? show(r.value)
                }}<small v-if="money(r.value)" class="ink-soft font-normal">{{
                  money(r.value)!.usd
                }}</small></span
              >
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
            <span>{{ b.total.label }}</span>
            <span class="tabular-nums"
              >{{ money(b.total.value)?.main ?? show(b.total.value)
              }}<small v-if="money(b.total.value)" class="ink-soft font-normal">{{
                money(b.total.value)!.usd
              }}</small></span
            >
          </div>
        </div>
      </template>
    </section>
  </main>
</template>
