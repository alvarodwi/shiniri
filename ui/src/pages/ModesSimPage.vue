<script setup lang="ts">
import { computed, ref } from 'vue'

import ModesStale from '@/components/modes/ModesStale.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { moldArt } from '@/services/art/art'
import type { Modes } from '@/services/modes/modes'
import { moldCeiling, SHARDS_PER_MOLD, simulate, type Sim } from '@/services/modes/simulate'
import { formatCount, formatDate, formatPlural } from '@/services/stats/format'
import { DAILY_LIMIT, FLOOR_CAP, OPEN } from '@/services/tower/rotation'
import { gameDay } from '@/utils/gameDay'
import { stickerStyle } from '@/utils/sticker'

const props = defineProps<{ modes: Modes; reading: boolean }>()
defineEmits<{ refresh: [] }>()
const today = gameDay()
const wanted = ref(1)
// Floors a week when every open day's clears are done.
const pace = (tower: string) => DAILY_LIMIT * OPEN[tower].length

// Floors a week across every tower, and per tower (Pilgrim opens least).
const haul = Object.keys(OPEN).reduce((sum, t) => sum + pace(t), 0)
const perTower = [...new Set(Object.keys(OPEN).map(pace))]
  .sort((x, y) => y - x)
  .map((p) => ({ p, names: Object.keys(OPEN).filter((t) => pace(t) === p) }))
// The first 5 of 8 molds (4 towers, normal and Perfect) in a fixed shuffled order, so a stack is mixed but looks the same every visit.
const STACK = [
  'Pilgrim Perfect',
  'Elysion',
  'Tetra Perfect',
  'Missilis',
  'Elysion Perfect',
  'Pilgrim',
  'Missilis Perfect',
  'Tetra',
].map((k) => moldArt(`${k} Mold`))
// The most molds any tower can still give: the picker stops there, so N is always reachable somewhere.
const ceiling = (perfect: boolean) => (t: Modes['towers'][number]) =>
  t.floor === null || !t.shards
    ? 0
    : moldCeiling({
        tower: t.tower,
        perfect,
        floor: t.floor,
        shards: perfect ? t.shards.perfect : t.shards.normal,
        cap: FLOOR_CAP.maker,
      })
const most = computed(() =>
  Math.max(0, ...props.modes.towers.map((t) => Math.max(ceiling(false)(t), ceiling(true)(t)))),
)
const molds = computed(() => Math.max(Math.min(wanted.value, most.value), 1))
const shortcuts = computed(() =>
  [1, 5, 10, most.value]
    .filter((v, i, all) => v <= most.value && all.indexOf(v) === i)
    .map((v) => ({ value: String(v), label: v === most.value && v > 10 ? `All ${v}` : String(v) })),
)
const step = (by: number) => (wanted.value = Math.min(Math.max(molds.value + by, 1), most.value))

// A row per tower: its normal and Perfect result for the chosen molds.
const rows = computed(() =>
  props.modes.towers.map((t) => {
    const run = (perfect: boolean): Sim | null =>
      t.floor === null || !t.shards
        ? null
        : simulate({
            tower: t.tower,
            perfect,
            floor: t.floor,
            shards: perfect ? t.shards.perfect : t.shards.normal,
            cap: FLOOR_CAP.maker,
            // A current Profile row is today's, and a stale one leaves the days since unknown: today either way.
            start: today,
            n: molds.value * SHARDS_PER_MOLD,
          })
    return {
      ...t,
      normal: run(false),
      perfect: run(true),
      topN: ceiling(false)(t),
      topP: ceiling(true)(t),
    }
  }),
)
// The time scale of the tracks: the furthest day any result lands on.
const span = computed(() =>
  Math.max(
    1,
    ...rows.value.flatMap((r) => [r.normal, r.perfect].map((s) => (s?.kind === 'on' ? s.days : 0))),
  ),
)
const at = (s: Sim | null) =>
  s?.kind === 'on'
    ? `${(s.days / span.value) * 100}%`
    : s?.kind === 'reached'
      ? '0%'
      : s
        ? '100%'
        : null

// The soonest day per kind, marked only when two towers actually differ in it.
const soonest = (kind: 'normal' | 'perfect') => {
  const days = rows.value.flatMap((r) => (r[kind]?.kind === 'on' ? [r[kind].days] : []))
  return days.length > 1 && Math.min(...days) < Math.max(...days) ? Math.min(...days) : -1
}
const best = computed(() => ({ normal: soonest('normal'), perfect: soonest('perfect') }))
const none = (kind: 'normal' | 'perfect') => rows.value.every((r) => r[kind]?.kind === 'capped')

const head = (s: Sim | null) =>
  !s ? '—' : s.kind === 'reached' ? 'Held' : s.kind === 'on' ? formatDate(s.date) : 'Out of reach'
const sub = (s: Sim | null, top: number) =>
  !s
    ? 'No data'
    : s.kind === 'reached'
      ? ''
      : s.kind === 'on'
        ? `floor ${s.floor}, ${s.days === 0 ? 'today' : `in ${formatPlural(s.days, 'day')}`}`
        : top > 0
          ? `max ${top} ${top === 1 ? 'mold' : 'molds'}`
          : 'none left'
</script>

<template>
  <div class="flex flex-col gap-4">
    <ModesStale
      v-if="modes.stale"
      :stale="modes.stale"
      :reading="reading"
      @refresh="$emit('refresh')"
    />

    <section aria-labelledby="sim" class="flex flex-col gap-3">
      <h3 id="sim" class="field-label">
        When each tower gives {{ molds }} {{ molds === 1 ? 'mold' : 'molds' }}
      </h3>
      <p class="ink-soft flex gap-4 text-sm" aria-hidden="true">
        <span><i class="dot-key" /> Normal</span>
        <span><i class="dot-key ring" /> Perfect</span>
      </p>
      <p v-if="none('perfect') || none('normal')" class="ink-soft text-sm italic">
        No tower reaches {{ formatPlural(molds, 'mold')
        }}{{
          none('normal') && none('perfect') ? '' : none('perfect') ? ' in Perfect' : ' in Normal'
        }}.
      </p>
      <ul class="flex flex-col" aria-label="When each tower gives them">
        <li v-for="r in rows" :key="r.tower" class="tower">
          <img
            :src="moldArt(`${r.tower} Mold`)"
            alt=""
            class="sticker-sm icon size-8 object-contain"
          />
          <div class="contents">
            <p class="name">
              {{ r.tower }}
              <span v-if="r.floor !== null" class="ink-soft text-sm font-normal italic"
                >from floor {{ r.floor }}</span
              >
            </p>
            <span class="track" aria-hidden="true">
              <i
                v-if="at(r.normal)"
                class="dot"
                :class="{ out: r.normal?.kind === 'capped' }"
                :style="{ left: at(r.normal)! }"
              />
              <i
                v-if="at(r.perfect)"
                class="dot ring"
                :class="{ out: r.perfect?.kind === 'capped' }"
                :style="{ left: at(r.perfect)! }"
              />
            </span>
          </div>
          <dl class="result">
            <div v-for="k in ['normal', 'perfect'] as const" :key="k">
              <dt class="capitalize">{{ k }}</dt>
              <dd
                :class="{
                  out: r[k]?.kind === 'capped',
                  soon: r[k]?.kind === 'on' && r[k].days === best[k],
                }"
              >
                {{ head(r[k]) }}
                <span v-if="r[k]?.kind === 'on' && r[k].days === best[k]" class="sr-only">
                  (soonest)</span
                >
              </dd>
              <dd v-if="sub(r[k], k === 'normal' ? r.topN : r.topP)" class="ink-soft text-sm">
                {{ sub(r[k], k === 'normal' ? r.topN : r.topP) }}
              </dd>
            </div>
          </dl>
        </li>
      </ul>
    </section>

    <StickyNote v-if="most > 0" :index="0" class="flex flex-col gap-2" aria-label="Molds wanted">
      <label for="modes-wanted" class="field-label pt-1">Molds wanted</label>
      <div class="flex items-end justify-between gap-3">
        <p class="tally">
          <output for="modes-wanted" aria-live="polite">{{ molds }}</output>
          <span class="text-sm"
            >{{ molds === 1 ? 'mold' : 'molds' }} ·
            {{ formatCount(molds * SHARDS_PER_MOLD) }} shards</span
          >
        </p>
        <span class="stamp hidden sm:flex" aria-hidden="true">
          <img
            v-for="k in Math.min(molds, STACK.length)"
            :key="k"
            :src="STACK[k - 1]"
            alt=""
            class="sticker"
            :style="stickerStyle(k)"
          />
        </span>
      </div>
      <div class="flex items-center gap-1">
        <button
          type="button"
          class="focus press grid size-11 shrink-0 place-items-center disabled:opacity-35"
          aria-label="One mold fewer"
          :disabled="molds <= 1"
          @click="step(-1)"
        >
          <span class="i-ph-minus-bold" aria-hidden="true" />
        </button>
        <input
          id="modes-wanted"
          v-model.number="wanted"
          type="range"
          min="1"
          :max="most"
          class="dial min-w-0 flex-1"
          :aria-valuetext="`${formatPlural(molds, 'mold')}, ${molds * SHARDS_PER_MOLD} shards`"
        />
        <button
          type="button"
          class="focus press grid size-11 shrink-0 place-items-center disabled:opacity-35"
          aria-label="One mold more"
          :disabled="molds >= most"
          @click="step(1)"
        >
          <span class="i-ph-plus-bold" aria-hidden="true" />
        </button>
      </div>
      <TapGroup
        variant="box"
        label="Quick amounts"
        :options="shortcuts"
        :selected="String(molds)"
        @pick="wanted = Number($event)"
      />
    </StickyNote>

    <p class="ink-soft text-sm">
      {{ haul }} floors a week with every open day cleared, {{ DAILY_LIMIT }} a day:
      <template v-for="(g, i) in perTower" :key="g.p"
        >{{ i ? ' · ' : '' }}+{{ g.p }} on {{ g.names.join(', ') }}</template
      >
    </p>
  </div>
</template>

<style scoped>
.tally {
  display: flex;
  flex-direction: column;
}
.tally output {
  font-family: 'Zen Old Mincho', Literata, serif;
  font-size: 3.5rem;
  line-height: 1;
  font-variant-numeric: tabular-nums lining-nums;
}
.stamp {
  display: flex;
  height: 3rem;
}
.stamp img {
  width: 3rem;
  height: 3rem;
  flex-shrink: 0;
  margin-right: -1.65rem;
  object-fit: contain;
}
.stamp img:last-child {
  margin-right: 0;
}
.dial {
  height: 2.75rem;
  accent-color: var(--ink);
  cursor: pointer;
}
.tower {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 4px 12px;
  padding-block: 10px;
  border-bottom: 1px solid var(--rule);
}
.icon {
  grid-area: 1 / 1 / 3 / 2;
}
.name {
  grid-area: 1 / 2;
  font-weight: 600;
}
/* Its own row across the whole width, so every track is the same length and the dots share one scale. */
.track {
  grid-area: 2 / 2 / 3 / -1;
  position: relative;
  display: block;
  height: 10px;
  margin-top: 6px;
  background: radial-gradient(circle, var(--line) 0.8px, transparent 1.2px) 0 50% / 7px 10px
    repeat-x;
}
.dot,
.dot-key {
  position: absolute;
  top: 0;
  width: 10px;
  height: 10px;
  margin-left: -5px;
  border-radius: 9999px;
  background: var(--ink);
}
.dot-key {
  position: static;
  display: inline-block;
  margin: 0 2px 0 0;
}
.ring {
  background: var(--page);
  box-shadow: inset 0 0 0 2px var(--ink);
}
.result {
  grid-area: 1 / 3;
  display: grid;
  grid-template-columns: repeat(2, minmax(5.5rem, auto));
  gap: 0 16px;
  text-align: right;
}
.result dt {
  color: var(--pencil);
  font-size: 0.8125rem;
  font-style: italic;
}
.result dd:nth-of-type(1) {
  font-family: 'Zen Old Mincho', Literata, serif;
  font-size: 1.375rem;
  line-height: 1.2;
  font-variant-numeric: tabular-nums lining-nums;
}
.result dd.soon {
  font-weight: 700;
}
.dot.out {
  background: transparent;
  box-shadow: inset 0 0 0 1.5px var(--pencil);
  border-style: dashed;
}
.result dd.out {
  color: var(--pencil);
  font-size: 1rem;
}
@media (prefers-reduced-motion: no-preference) {
  .dot {
    transition: left 280ms cubic-bezier(0.16, 1, 0.3, 1);
  }
  .stamp img {
    animation: drop 380ms cubic-bezier(0.16, 1, 0.3, 1) backwards;
  }
}
@media (max-width: 480px) {
  .tower {
    grid-template-columns: auto 1fr;
  }
  .result {
    grid-area: 3 / 1 / 4 / -1;
    text-align: left;
  }
}
@keyframes drop {
  from {
    opacity: 0;
    scale: 1.5;
    translate: 0 -14px;
  }
}
</style>
