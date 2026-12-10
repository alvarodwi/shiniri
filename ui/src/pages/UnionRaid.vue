<script setup lang="ts">
import { useStorage } from '@vueuse/core'
import { computed, onMounted, ref } from 'vue'

import { elementArt } from '@/components/gear/art'
import RaidBoss from '@/components/RaidBoss.vue'
import SeasonStepper from '@/components/SeasonStepper.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import SquadIcons from '@/components/union/SquadIcons.vue'
import { formatLarge } from '@/services/stats/format'
import { ME } from '@/services/stats/unionRaidFacts'
import { bossRows, memberRows } from '@/services/unionRaid/unionView'
import type { Mode, SeasonRow } from '@/services/unionRaid/unionView'
import { useUnionRaidStore } from '@/stores/unionRaidStore'
import type { Weakness } from '@/types/soloRaid'
import { NOTE_COLORS } from '@/utils/sticker'

const store = useUnionRaidStore()
onMounted(() => store.load())

// Normal opens the season on day 1, Hard follows from day 2: the taps run in that order.
const MODES = [
  { value: 'normal', label: 'Normal' },
  { value: 'hard', label: 'Hard' },
]
const VIEWS = [
  { value: 'members', label: 'Members' },
  { value: 'bosses', label: 'Bosses' },
]

// Remembered like the Raid page's Solo | Union tab.
const mode = useStorage<Mode>('shiniri.unionMode', 'hard')
const view = useStorage<'members' | 'bosses'>('shiniri.unionView', 'members')
const picked = ref<number | null>(null)
// Several rows may stay open, so two members' squads can be read side by side.
const open = ref<string[]>([])

const seasons = computed(() => [...new Set(store.hits.map((h) => h.season))].sort((a, b) => a - b))
// Newest finished season until one is picked.
const season = computed(() => picked.value ?? seasons.value.at(-1) ?? null)
function pickSeason(n: number) {
  picked.value = n
  open.value = []
}
const members = computed(() =>
  season.value ? memberRows(store.hits, season.value, mode.value) : [],
)
const bosses = computed(() => (season.value ? bossRows(store.hits, season.value, mode.value) : []))
const progress = computed(() => store.seasons.find((s) => s.season === season.value))

function setMode(m: string) {
  mode.value = m as Mode
  open.value = []
}
function setView(v: string) {
  view.value = v as 'members' | 'bosses'
  open.value = []
}
const toggle = (key: string) =>
  (open.value = open.value.includes(key)
    ? open.value.filter((k) => k !== key)
    : [...open.value, key])

// Hard level 4 is ranked by damage dealt (shown on the recap note), every other level by HP left.
function summary(s: SeasonRow) {
  const parts = [s.mode && `${s.mode[0].toUpperCase()}${s.mode.slice(1)} level ${s.level ?? '?'}`]
  if (s.bossesDown !== null) parts.push(`${s.bossesDown} bosses down`)
  if (s.damageDealt === null && s.hpLeft !== null) parts.push(`${formatLarge(s.hpLeft)} HP left`)
  return parts.filter(Boolean).join(' · ')
}
const full = (n: number) => n.toLocaleString('en-US')

const mine = computed(() => members.value.find((m) => m.mine))
const rank = computed(() => members.value.findIndex((m) => m.mine) + 1)
// The union's total for the mode: the figure the in-game ranking uses. Hard takes the season's own
// damageDealt when the sheet has it, else the hits' sum.
const total = computed(
  () =>
    (mode.value === 'hard' ? progress.value?.damageDealt : null) ??
    members.value.reduce((s, m) => s + m.damage, 0),
)
// A small share keeps a decimal: 0.4% must not read as 0%.
const share = computed(() => {
  if (!mine.value || !total.value) return '0'
  const pct = (mine.value.damage / total.value) * 100
  return pct < 10 ? pct.toFixed(1) : String(Math.round(pct))
})
// Hits as pencil tally marks: groups of five, the fifth a stroke across the other four.
const tally = (n: number) =>
  Array.from({ length: Math.ceil(n / 5) }, (_, g) => Math.min(5, n - g * 5))
// Fixed tilts for the boss art slots (DESIGN.md: never random at runtime).
const BOSS_TILT = [-6, 5, -3, 7, -5]
// A hit's day as a pastel label: one colour per raid day, so a member's days read at a glance.
const DAY_TILT = [-3, 2, -1.5, 3, -2]
const dayTag = (day: number, j: number) => ({
  background: `var(--note-${NOTE_COLORS[(day - 1 + NOTE_COLORS.length) % NOTE_COLORS.length]})`,
  rotate: `${DAY_TILT[j % DAY_TILT.length]}deg`,
})
</script>

<template>
  <main class="flex w-full max-w-xl flex-col gap-[1.1rem] px-4 pb-24">
    <p v-if="store.status === 'loading' || store.status === 'idle'" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else-if="store.status === 'error'">
      <p role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
      <button type="button" class="btn-save" @click="store.load()">Retry</button>
    </template>
    <p v-else-if="season === null" class="ink-soft py-8">No finished season in the sheet yet.</p>
    <template v-else>
      <SeasonStepper :seasons="seasons" :season="season" @pick="pickSeason">
        <span v-if="progress">{{ progress.start }} → {{ progress.end }}</span>
        <span v-if="progress">{{ summary(progress) }}</span>
      </SeasonStepper>

      <StickyNote :index="1" class="yours" aria-label="Your raid">
        <h3>your {{ mode }} raid</h3>
        <span v-if="mine" class="stat"
          ><small>Rank</small
          ><strong
            >#{{ rank }} <small>of {{ members.length }} hitting</small></strong
          ></span
        >
        <span v-if="mine" class="stat"
          ><small>Damage</small><strong>{{ formatLarge(mine.damage) }}</strong></span
        >
        <span v-if="mine" class="stat"
          ><small>Share</small><strong>{{ share }}%</strong></span
        >
        <span class="stat"
          ><small>Union total</small><strong>{{ formatLarge(total) }}</strong></span
        >
        <span v-if="!mine" class="ink-soft">No {{ mode }} hits from you this season.</span>
      </StickyNote>

      <StickyNote :index="0" class="filters" aria-label="Filters">
        <span class="field-label">Mode</span>
        <TapGroup variant="box" label="Mode" :options="MODES" :selected="mode" @pick="setMode" />
        <span class="field-label">Group by</span>
        <TapGroup
          variant="box"
          label="Group by"
          :options="VIEWS"
          :selected="view"
          @pick="setView"
        />
      </StickyNote>

      <p v-if="!members.length" class="ink-soft py-6">No {{ mode }} hits this season.</p>

      <ul v-else-if="view === 'members'" class="flex flex-col">
        <li v-for="(m, i) in members" :key="m.memberId">
          <button
            type="button"
            class="focus press row"
            :class="m.mine ? 'mine' : ''"
            :aria-expanded="open.includes(m.memberId)"
            @click="toggle(m.memberId)"
          >
            <span class="n">{{ i + 1 }}</span>
            <span class="nm">{{ m.nickname }}</span>
            <span class="d">{{ formatLarge(m.damage) }}</span>
            <span class="sub">
              <span class="tally" aria-hidden="true">
                <span
                  v-for="(k, g) in tally(m.hits.length)"
                  :key="g"
                  class="grp"
                  :class="k === 5 ? 'five' : ''"
                  ><i v-for="t in Math.min(4, k)" :key="t"
                /></span>
              </span>
              <span class="sr-only">{{ m.hits.length }} hits</span>
              <span>best {{ formatLarge(m.best) }}</span>
            </span>
          </button>
          <ul v-if="open.includes(m.memberId)" class="hits">
            <li v-for="(h, j) in m.hits" :key="j" class="hit">
              <span class="count-sticker day" :style="dayTag(h.day, j)">Day {{ h.day }}</span>
              <span class="what"
                >{{ h.boss }} <span class="ink-soft">lv {{ h.level }}</span></span
              >
              <span class="dealt">{{ full(h.damage) }}</span>
              <SquadIcons class="squad" :names="h.squad" :nikkes="store.nikkes" />
              <span
                v-if="h.final"
                class="sticker ko"
                role="img"
                aria-label="final hit"
                title="final hit"
                >💀</span
              >
            </li>
          </ul>
        </li>
      </ul>

      <ul v-else class="flex flex-col">
        <li v-for="(b, i) in bosses" :key="b.key">
          <button
            type="button"
            class="focus press row"
            :aria-expanded="open.includes(b.key)"
            @click="toggle(b.key)"
          >
            <RaidBoss
              class="boss"
              :style="{ '--tilt': `${BOSS_TILT[i % BOSS_TILT.length]}deg` }"
              :name="b.boss"
              :property="b.property"
            />
            <span class="nm">{{ b.boss }}</span>
            <span class="d">{{ formatLarge(b.damage) }}</span>
            <span class="sub">
              <span class="tabular-nums">{{ b.level }}-{{ b.step }}</span>
              <img
                v-if="b.weakness"
                class="ele"
                :src="elementArt(b.weakness as Weakness)"
                :alt="`weak to ${b.weakness}`"
              />
              <span class="tally" aria-hidden="true">
                <span
                  v-for="(k, g) in tally(b.hits.length)"
                  :key="g"
                  class="grp"
                  :class="k === 5 ? 'five' : ''"
                  ><i v-for="t in Math.min(4, k)" :key="t"
                /></span>
              </span>
              <span class="sr-only">{{ b.hits.length }} hits</span>
              <span v-if="b.finalBy" class="font-hand">finished by {{ b.finalBy }}</span>
            </span>
          </button>
          <ul v-if="open.includes(b.key)" class="hits">
            <li v-for="(h, j) in b.hits" :key="j" class="hit">
              <span class="count-sticker day" :style="dayTag(h.day, j)">Day {{ h.day }}</span>
              <span class="what" :class="h.nickname === ME ? 'font-bold' : ''">{{
                h.nickname
              }}</span>
              <span class="dealt">{{ full(h.damage) }}</span>
              <SquadIcons class="squad" :names="h.squad" :nikkes="store.nikkes" />
              <span
                v-if="h.final"
                class="sticker ko"
                role="img"
                aria-label="final hit"
                title="final hit"
                >💀</span
              >
            </li>
          </ul>
        </li>
      </ul>
    </template>
  </main>
</template>

<style scoped>
/* Your raid: the owner's line pulled out of the list onto its own note. */
.yours {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem 1rem;
  padding-top: 1.1rem;
}
.yours h3 {
  grid-column: 1 / -1;
  font-family: 'Klee One', Literata, serif;
  font-size: 1rem;
  font-weight: 600;
}
.stat {
  display: flex;
  flex-direction: column;
}
.stat small {
  font-size: 0.75rem;
}
.stat strong {
  font-size: 1.5rem;
  line-height: 1.15;
  font-variant-numeric: tabular-nums lining-nums;
}
.filters {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 0.35rem 0.9rem;
}
.row {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 0.15rem 0.6rem;
  align-items: center;
  width: 100%;
  min-height: 2.75rem;
  padding-block: 0.55rem;
  text-align: left;
}
.n {
  width: 1.5rem;
  color: var(--pencil);
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums lining-nums;
}
.nm {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.d {
  font-weight: 600;
  font-variant-numeric: tabular-nums lining-nums;
}
.sub {
  grid-column: 2 / 4;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  color: var(--pencil);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums lining-nums;
}
.mine .nm {
  font-weight: 700;
}
.mine .nm::after {
  content: '← you';
  margin-left: 0.4rem;
  font-family: 'Klee One', Literata, serif;
  font-size: 0.8125rem;
  font-weight: 600;
}
.tally {
  display: inline-flex;
  gap: 6px;
}
.grp {
  position: relative;
  display: inline-flex;
  gap: 2.5px;
  height: 12px;
}
.grp i {
  display: block;
  width: 1.5px;
  height: 100%;
  border-radius: 1px;
  background: var(--ink);
}
.grp i:nth-child(odd) {
  rotate: 4deg;
}
.grp.five::after {
  content: '';
  position: absolute;
  top: 50%;
  left: -2px;
  right: -2px;
  height: 1.5px;
  background: var(--ink);
  rotate: -24deg;
}
/* A die-cut slot, dashed like an empty GearPreview: boss art, or the initial until the lookup has it.
   Spans the name line and the sub line, so the art can be big without making the row taller. */
.boss {
  grid-row: span 2;
  display: grid;
  place-items: center;
  width: 4rem;
  height: 4rem;
  border: 1.5px dashed var(--line);
  border-radius: 8px;
  color: var(--pencil);
  font-family: 'Zen Old Mincho', Literata, serif;
  font-size: 1.6rem;
  font-weight: 600;
  rotate: var(--tilt, 0deg);
}
.ele {
  width: 16px;
  height: 16px;
}
.hits {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  padding: 0.5rem 0 1.25rem 2.1rem;
}
/* One hit: day label, who or what, the damage, then the squad as prints underneath. */
.hit {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 0.5rem 0.6rem;
}
.day {
  padding: 1px 6px;
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums lining-nums;
}
.what {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.9375rem;
}
.dealt {
  font-size: 0.9375rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums lining-nums;
}
.squad {
  grid-column: 1 / 3;
  padding-left: 2px;
}
/* The final hit: a skull sticker at the end of the squad row, under the damage it finished with. */
.ko {
  grid-column: 3;
  justify-self: end;
  font-size: 1.75rem;
  line-height: 1;
  --tilt: -12deg;
}
</style>
