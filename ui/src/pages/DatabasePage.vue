<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import BackToTop from '@/components/BackToTop.vue'
import FlipCard from '@/components/FlipCard.vue'
import AttrIcon from '@/components/nikke/AttrIcon.vue'
import NikkeFilters from '@/components/nikke/NikkeFilters.vue'
import PrintTile from '@/components/PrintTile.vue'
import PrintViewer from '@/components/PrintViewer.vue'
import ViewerFooter from '@/components/ViewerFooter.vue'
import { skinArt, skinsByRid } from '@/services/costume/costumeDatabase'
import { attrIcon, attrLabel, filterNikkes, noFilters } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { useCostumeStore } from '@/stores/costumeStore'
import { useNikkeStore } from '@/stores/nikkeStore'
import { usePaged } from '@/utils/paged'
import { stickerStyle, type NoteColor } from '@/utils/sticker'

const nikkes = useNikkeStore()
const costumes = useCostumeStore()

const query = ref('')
const filters = ref(noFilters())
// Newest release first, undated last; the sort is stable, so equal dates keep the sheet's order.
const sorted = computed(() =>
  [...nikkes.nikkes].sort((a, b) =>
    !a.releaseDate || !b.releaseDate
      ? Number(!a.releaseDate) - Number(!b.releaseDate)
      : b.releaseDate.localeCompare(a.releaseDate),
  ),
)
const results = computed(() => filterNikkes(sorted.value, query.value, filters.value))
const sentinel = ref<HTMLElement | null>(null)
const visible = usePaged(sentinel, () => results.value.length, [query, filters])
const shown = computed(() => results.value.slice(0, visible.value))

// Art whose file is missing; a letter tile shows instead of a broken image.
const broken = ref(new Set<string>())
const rid = (n: Nikke) => Number(n.resourceId)
const hasArt = (n: Nikke) => /^\d+$/.test(n.resourceId)
const tilt = (n: Nikke) => stickerStyle(Number(n.nameCode) || 0)
const ATTRS = ['manufacturer', 'class', 'weapon', 'element', 'burst'] as const
const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

// The viewer: a strip of skins over a flip card, the art on its front and the details on its back.
const viewer = ref<InstanceType<typeof PrintViewer> | null>(null)
const picked = ref<Nikke | null>(null)
const skin = ref(0)
const flipped = ref(false)
const skinMap = computed(() => skinsByRid(costumes.costumes))
// Base skin first (always owned), then the costumes by skin index.
const strip = computed(() => {
  const n = picked.value
  if (!n || !hasArt(n)) return []
  return [
    { skin: 0, owned: true, label: 'Base', price: null as number | null },
    ...(skinMap.value.get(rid(n)) ?? []).map((s) => ({
      skin: s.skin,
      owned: s.costume.owned,
      label:
        [s.costume.costumeName, s.costume.grade].filter(Boolean).join(' · ') || `Skin ${s.skin}`,
      price: s.costume.priceUsd,
    })),
  ]
})
// The element's note colour: the card and the strip's paper.
const TINT: Record<string, NoteColor> = {
  fire: 'apricot',
  water: 'blue',
  wind: 'mint',
  electronic: 'yellow',
  iron: 'pink',
}
const tint = (n: Nikke) => TINT[n.element.toLowerCase()] ?? 'yellow'
// The front is one button, so its label carries what the icons on it say.
const cardLabel = (n: Nikke) => {
  const attrs = ATTRS.filter((k) => n[k]).map(
    (k) => `${k === 'burst' ? 'Burst ' : ''}${attrLabel(k, n[k])}`,
  )
  return [n.name, attrs.join(', ')].filter(Boolean).join('. ')
}
function show(n: Nikke) {
  picked.value = n
  pick(0)
}
// Whoever picks a skin wants to see it, so the card turns back to the art.
function pick(s: number) {
  skin.value = s
  flipped.value = false
}
function view(n: Nikke) {
  show(n)
  viewer.value?.open()
}

// 1-based place of the open Nikke in the filtered order, for the "3 of 41" line.
const pos = computed(() =>
  picked.value ? results.value.findIndex((n) => n.nameCode === picked.value!.nameCode) + 1 : 0,
)
function step(by: number) {
  const next = results.value[pos.value - 1 + by]
  if (next) show(next)
}
// The skin on show, named in the note: the strip's thumbnails carry no text.
const current = computed(() => strip.value.find((s) => s.skin === skin.value))
function skinLine(s: { label: string; owned: boolean; price: number | null }) {
  const price = s.price === null ? '' : s.price ? `$${s.price}` : 'Free'
  return [s.label, s.owned ? '' : 'not owned', s.owned ? '' : price].filter(Boolean).join(' · ')
}

onMounted(() => {
  void nikkes.load()
  void costumes.load() // a failure only leaves the base skins
})
</script>

<template>
  <main class="flex w-full max-w-xl flex-col pb-16" :aria-busy="nikkes.status === 'loading'">
    <h2 class="page-title px-4 pt-2 text-center">Database</h2>
    <p class="sr-only" aria-live="polite">
      {{ nikkes.status === 'loading' ? 'Reading the Nikkes' : '' }}
    </p>

    <div v-if="nikkes.error" role="alert" class="px-4 py-2">
      <p class="text-accent-ink">Couldn't read the Nikkes. Try again.</p>
      <p class="ink-soft text-sm">{{ nikkes.error }}</p>
      <button
        type="button"
        class="btn-tape focus mt-3 disabled:opacity-45"
        :disabled="nikkes.status === 'loading'"
        @click="nikkes.load()"
      >
        Try again
      </button>
    </div>
    <p v-if="nikkes.status === 'loading' && !nikkes.nikkes.length" class="ink-soft px-4 py-8">
      Reading the Nikkes…
    </p>

    <!-- A failed refresh keeps showing the Nikkes already read -->
    <template v-else-if="!nikkes.error || nikkes.nikkes.length">
      <NikkeFilters
        v-model:query="query"
        v-model:filters="filters"
        :nikkes="nikkes.nikkes"
        :scroller="null"
        extra
      />
      <p class="ink-soft flex min-h-11 items-center px-4 text-sm tabular-nums" role="status">
        {{ results.length }} of {{ nikkes.nikkes.length }}
      </p>
      <p v-if="!results.length" class="ink-soft px-4 py-8">
        {{
          nikkes.nikkes.length ? 'No Nikke matches this combination.' : 'No Nikke in the list yet.'
        }}
      </p>

      <ul class="grid grid-cols-2 gap-x-6 gap-y-7 px-4 pt-3 sm:grid-cols-3 sm:gap-x-8">
        <li v-for="n in shown" :key="n.nameCode">
          <button type="button" class="focus block w-full text-left" @click="view(n)">
            <PrintTile
              :src="hasArt(n) ? skinArt('mi', rid(n), 0) : null"
              :fallback="n.name"
              :tilt="tilt(n)"
            >
              <span
                v-if="n.limited"
                class="count-sticker absolute -right-2 -bottom-2 px-1.5 text-xs font-bold"
              >
                Limited
              </span>
            </PrintTile>
            <span class="mt-2.5 block truncate text-sm font-semibold">{{ n.name }}</span>
            <span class="mt-1 flex gap-1" aria-hidden="true">
              <AttrIcon
                v-for="k in ATTRS"
                :key="k"
                :src="attrIcon(k, n[k])"
                :chip="k !== 'element' && k !== 'burst'"
                class="size-5 shrink-0"
                :class="{ hidden: !n[k] }"
              />
            </span>
          </button>
        </li>
      </ul>
      <div ref="sentinel" class="h-px" aria-hidden="true" />
      <BackToTop />
    </template>

    <!-- Tap beside the print to put it back; Esc and the tape close it too. -->
    <PrintViewer ref="viewer" :label="picked?.name ?? 'Nikke'" @close="picked = null" @step="step">
      <div
        v-if="picked"
        class="viewer-keep viewer-body flex flex-col items-center"
        :style="{ '--el': `var(--note-${tint(picked)})` }"
      >
        <!-- Only a Nikke with costumes has something to pick; the row stays so the card doesn't move. -->
        <ul
          class="skins viewer-scroll flex gap-2 overflow-x-auto"
          :class="{ invisible: strip.length < 2 }"
        >
          <li v-for="s in strip.length > 1 ? strip : []" :key="s.skin" class="w-11 shrink-0">
            <button
              type="button"
              class="focus block w-full px-1"
              :class="{ 'opacity-45': !s.owned }"
              :aria-pressed="skin === s.skin"
              :aria-label="`${s.label}${s.owned ? '' : ', not owned'}`"
              :title="s.label"
              @click="pick(s.skin)"
            >
              <img
                v-if="!broken.has(`mi-${picked.resourceId}-${s.skin}`)"
                :src="skinArt('mi', rid(picked), s.skin)"
                alt=""
                loading="lazy"
                class="photo-print block aspect-[1/2] w-full object-cover"
                :class="{ 'photo-sticker': skin === s.skin }"
                @error="broken.add(`mi-${picked.resourceId}-${s.skin}`)"
              />
              <span v-else class="photo-slot ink-soft grid aspect-[1/2] w-full place-items-center">
                {{ s.skin }}
              </span>
              <span v-if="!s.owned && s.price !== null" class="block text-center text-xs">
                {{ s.price ? `$${s.price}` : 'Free' }}
              </span>
            </button>
          </li>
        </ul>
        <FlipCard
          v-model:flipped="flipped"
          :art="hasArt(picked) ? skinArt('full', rid(picked), skin) : null"
          :thumb="hasArt(picked) ? skinArt('mi', rid(picked), skin) : null"
          :fallback="picked.name"
          :label="cardLabel(picked)"
          :index="Number(picked.nameCode) || 0"
          :color="tint(picked)"
          hint="top-3 left-3"
          :style="tilt(picked)"
        >
          <span class="stage-name font-display" aria-hidden="true">{{ picked.name }}</span>
          <span class="icons absolute inset-x-0 bottom-3 flex justify-center gap-2">
            <span
              v-for="k in ATTRS"
              v-show="picked[k]"
              :key="k"
              :title="attrLabel(k, picked[k])"
              class="icon-slot"
            >
              <AttrIcon
                :src="attrIcon(k, picked[k])"
                :alt="`${k}: ${picked[k]}`"
                :chip="k !== 'element' && k !== 'burst'"
                class="size-full"
              />
            </span>
          </span>
          <template #back="{ thumb, thumbFailed }">
            <div class="min-h-0 flex-1 overflow-hidden px-1.5 pt-2">
              <div class="flex items-end justify-between gap-3">
                <img
                  v-if="thumb"
                  :src="thumb"
                  alt=""
                  class="photo-sticker aspect-[2/3] w-[48%] shrink-0 -rotate-3 object-cover object-[50%_12%]"
                  @error="thumbFailed"
                />
                <div class="mb-2 flex flex-col items-center gap-3">
                  <span v-if="picked.limited" class="badge badge-stamp">Limited</span>
                  <span v-if="picked.overspec" class="badge badge-stamp">Overspec</span>
                  <span v-if="picked.rarity" class="badge badge-seal font-display">{{
                    picked.rarity
                  }}</span>
                </div>
              </div>
              <p
                class="font-display mt-3 line-clamp-2 text-2xl leading-tight font-bold break-words"
              >
                {{ picked.name }}
              </p>
              <p v-if="picked.releaseDate" class="mt-1.5 text-sm tabular-nums">
                Released {{ dayLabel(picked.releaseDate) }}
              </p>
              <p v-if="current" class="mt-1.5 line-clamp-2 text-sm">{{ skinLine(current) }}</p>
            </div>
            <div class="flex justify-end pt-3">
              <button type="button" class="btn-tape focus" @click="flipped = false">Art</button>
            </div>
          </template>
        </FlipCard>
        <ViewerFooter
          class="mt-5"
          :pos="pos"
          :total="results.length"
          noun="Nikke"
          @step="step"
          @close="viewer?.close()"
        />
      </div>
    </PrintViewer>
  </main>
</template>

<style scoped>
/* The strip's row (6rem) and its gap, on top of what the card leaves free by itself. */
.viewer-body {
  --flip-reserve: 14.75rem;
}
/* The skins lie on a slip of the element's note paper. */
.skins {
  width: 100%;
  min-height: 6rem;
  margin-bottom: 0.75rem;
  padding: 0.25rem 0.5rem;
  background: var(--el);
  color: var(--note-ink);
  box-shadow: var(--paper-shadow);
}
/* The name set huge up the margin, behind the figure. */
.stage-name {
  position: absolute;
  z-index: -1;
  top: 0.5rem;
  right: 0.25rem;
  bottom: 0.5rem;
  overflow: hidden;
  writing-mode: vertical-rl;
  text-align: start;
  white-space: nowrap;
  font-size: 4.5rem;
  font-weight: 700;
  line-height: 0.9;
  color: var(--note-ink);
  opacity: 0.16;
  pointer-events: none;
}
/* The five attributes: stickers laid over the figure's feet, alternately tilted. */
.icons > :nth-child(odd) {
  rotate: -4deg;
}
.icons > :nth-child(even) {
  rotate: 3deg;
}
.icon-slot {
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
}
/* Rarity as a red wax seal, Limited and Overspec as stamped tags. */
.badge {
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
}
.badge-seal {
  display: grid;
  place-items: center;
  width: 3rem;
  height: 3rem;
  border-radius: 9999px;
  background: var(--seal);
  color: var(--seal-text);
  box-shadow: 0 2px 4px rgb(42 36 30 / 0.3);
  rotate: -8deg;
}
.badge-stamp {
  padding: 0.3rem 0.5rem;
  border: 2px solid var(--seal);
  border-radius: 3px;
  color: var(--seal);
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  rotate: 4deg;
}
/* The chip hexagon is drawn by AttrIcon; the sticker shadow follows its shape. */
.icon-slot {
  filter: drop-shadow(0 3px 3px rgb(0 0 0 / 0.3));
}
</style>
