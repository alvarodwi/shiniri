<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { readModes, type Modes } from '@/services/modes/modes'
import { simulate, type Sim } from '@/services/modes/simulate'
import { formatDate } from '@/services/stats/format'
import { DAILY_LIMIT, FLOOR_CAP, OPEN } from '@/services/tower/rotation'
import { cachedSheetsApi } from '@/stores/authStore'
import { gameDay } from '@/utils/gameDay'

const today = gameDay()
const modes = ref<Modes | null>(null)
const error = ref('')
const n = ref(50)
// Floors a week when every open day's clears are done.
const pace = (tower: string) => DAILY_LIMIT * OPEN[tower].length
const left = (floor: number | null, cap: number) => (floor === null ? '' : ` (${cap - floor} left)`)

onMounted(async () => {
  try {
    modes.value = await readModes(cachedSheetsApi, today)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
})

// A row per tower: its normal and Perfect result for the chosen N. A blank N shows nothing.
const rows = computed(() =>
  (modes.value?.towers ?? []).map((t) => {
    const run = (perfect: boolean): Sim | null =>
      t.floor === null || !t.shards || !(n.value > 0)
        ? null
        : simulate({
            tower: t.tower,
            perfect,
            floor: t.floor,
            shards: perfect ? t.shards.perfect : t.shards.normal,
            cap: FLOOR_CAP.maker,
            // A current Profile row is today's, and a stale one leaves the days since unknown: today either way.
            start: today,
            n: n.value,
          })
    return { ...t, normal: run(false), perfect: run(true) }
  }),
)

const show = (s: Sim | null) =>
  !s
    ? 'No data'
    : s.kind === 'reached'
      ? 'Reached'
      : s.kind === 'on'
        ? `${formatDate(s.date)} (${s.days === 0 ? 'today' : `in ${s.days}d`})`
        : `Not before cap (${s.shards} at ${FLOOR_CAP.maker}F)`
</script>

<template>
  <main class="flex w-full max-w-3xl flex-col gap-4 px-4 pb-10">
    <header class="flex flex-col gap-1 pt-4">
      <p class="running-head">Journal</p>
      <h2 class="page-title">Modes</h2>
    </header>
    <p v-if="error" role="alert" class="text-accent-ink py-3">{{ error }}</p>
    <p v-else-if="!modes" role="status" class="ink-soft py-8">Reading the sheet…</p>
    <template v-else>
      <p v-if="modes.stale" class="ink-soft">
        Profile was last pooled on {{ formatDate(modes.stale) }}.
      </p>
      <section aria-labelledby="progress">
        <h3 id="progress" class="field-label">Progress</h3>
        <dl>
          <dt>Easy campaign</dt>
          <dd>{{ modes.campaign.easy ?? '—' }}</dd>
          <dt>Normal campaign</dt>
          <dd>{{ modes.campaign.normal ?? '—' }}</dd>
          <dt>Hard campaign</dt>
          <dd>{{ modes.campaign.hard ?? '—' }}</dd>
          <dt>Tribe tower</dt>
          <dd>
            {{ modes.tribe ?? '—' }} / {{ FLOOR_CAP.tribe }}{{ left(modes.tribe, FLOOR_CAP.tribe) }}
          </dd>
          <template v-for="t in modes.towers" :key="t.tower">
            <dt>{{ t.tower }} tower</dt>
            <dd>
              {{ t.floor ?? '—' }} / {{ FLOOR_CAP.maker }}{{ left(t.floor, FLOOR_CAP.maker) }}
            </dd>
          </template>
        </dl>
      </section>
      <section aria-labelledby="sim">
        <h3 id="sim" class="field-label">Shard simulation</h3>
        <label for="modes-wanted" class="field-label">Shards wanted</label>
        <input
          id="modes-wanted"
          v-model.number="n"
          type="number"
          min="1"
          inputmode="numeric"
          class="input-line w-full"
        />
        <p>
          Assumes every open day's {{ DAILY_LIMIT }} clears are done, starting today (+{{
            pace('Elysion')
          }}
          floors a week, +{{ pace('Pilgrim') }} in Pilgrim). Today's unplayed clears are included.
        </p>
        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead>
              <tr>
                <th scope="col">Tower</th>
                <th scope="col">Normal</th>
                <th scope="col">Perfect</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="r.tower">
                <th scope="row">{{ r.tower }}</th>
                <td>{{ show(r.normal) }}</td>
                <td>{{ show(r.perfect) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </main>
</template>
