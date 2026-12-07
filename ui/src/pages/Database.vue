<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

import BackToTop from '@/components/BackToTop.vue'
import AttrIcon from '@/components/nikke/AttrIcon.vue'
import NikkeFilters from '@/components/nikke/NikkeFilters.vue'
import StickyNote from '@/components/StickyNote.vue'
import { skinArt, skinsByRid } from '@/services/costume/costumeDatabase'
import { attrIcon, attrLabel, filterNikkes, noFilters } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { useCostumeStore } from '@/stores/costumeStore'
import { useNikkeStore } from '@/stores/nikkeStore'
import { stickerStyle } from '@/utils/sticker'

const BATCH = 24
const nikkes = useNikkeStore()
const costumes = useCostumeStore()

const query = ref('')
const filters = ref(noFilters())
const visible = ref(BATCH)
// Newest release first, undated last; the sort is stable, so equal dates keep the sheet's order.
const sorted = computed(() =>
  [...nikkes.nikkes].sort((a, b) =>
    !a.releaseDate || !b.releaseDate
      ? Number(!a.releaseDate) - Number(!b.releaseDate)
      : b.releaseDate.localeCompare(a.releaseDate),
  ),
)
const results = computed(() => filterNikkes(sorted.value, query.value, filters.value))
const shown = computed(() => results.value.slice(0, visible.value))
watch([query, filters], () => (visible.value = BATCH))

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

// The viewer: a native modal dialog (focus trap, Esc, inert page). The strip swaps the large art.
const viewer = ref<HTMLDialogElement | null>(null)
const picked = ref<Nikke | null>(null)
const skin = ref(0)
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
// The element's note colour: the backdrop behind the print.
const TINT: Record<string, string> = {
  fire: 'apricot',
  water: 'blue',
  wind: 'mint',
  electronic: 'yellow',
  iron: 'pink',
}
const tint = (n: Nikke) => `var(--note-${TINT[n.element.toLowerCase()] ?? 'yellow'})`
const bigKey = (n: Nikke, s: number) => `full-${n.resourceId}-${s}`
// The prints are cut-outs on same-size canvases, with the figure at different heights and sides.
// Once a print loads, find where the figure really is and put its feet on one shared baseline and
// its middle in the middle of the window, so a short Nikke stands lower than a tall one and wide
// poses (hair, a gun) are not cut by the window.
const BASELINE = 0.95
const placed = ref<Record<string, { bottom: number; mid: number }>>({})
function measure(e: Event, key: string) {
  const size = 256
  const g = Object.assign(document.createElement('canvas'), {
    width: size,
    height: size,
  }).getContext('2d', { willReadFrequently: true })
  if (!g) return
  try {
    g.drawImage(e.target as HTMLImageElement, 0, 0, size, size)
    const px = g.getImageData(0, 0, size, size).data
    let bottom = -1
    let left = size
    let right = -1
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (px[(y * size + x) * 4 + 3]! > 20) {
          bottom = y
          left = Math.min(left, x)
          right = Math.max(right, x)
        }
      }
    }
    if (bottom >= 0) {
      placed.value[key] = { bottom: (bottom + 1) / size, mid: (left + right + 1) / 2 / size }
    }
  } catch {
    // shortcut: a tainted canvas leaves the print where the art put it; none expected, same origin
  }
}
// Percentages of the print's own size, so they hold at any window height.
const fit = (n: Nikke, s: number) => {
  const p = placed.value[bigKey(n, s)]
  return {
    '--tx': `calc(-50% + ${((0.5 - (p?.mid ?? 0.5)) * 100).toFixed(1)}%)`,
    '--drop': `${((BASELINE - (p?.bottom ?? BASELINE)) * 100).toFixed(1)}%`,
  }
}
function view(n: Nikke) {
  picked.value = n
  skin.value = 0
  viewer.value?.showModal()
}

// One batch more each time the sentinel below the grid scrolls into view. Re-observing after a batch
// makes the observer report again, in case the sentinel is still on screen.
const sentinel = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null
function more(entries: IntersectionObserverEntry[]) {
  const el = sentinel.value
  if (!el || !entries.some((e) => e.isIntersecting) || visible.value >= results.value.length) return
  visible.value += BATCH
  observer?.unobserve(el)
  nextTick(() => sentinel.value && observer?.observe(sentinel.value))
}
watch(sentinel, (el, old) => {
  if (old) observer?.unobserve(old)
  if (el) observer?.observe(el)
})
onMounted(() => {
  observer = new IntersectionObserver(more)
  if (sentinel.value) observer.observe(sentinel.value)
  nikkes.load()
  costumes.load() // a failure only leaves the base skins
})
onUnmounted(() => observer?.disconnect())
</script>

<template>
  <main class="flex w-full max-w-xl flex-col pb-16" :aria-busy="nikkes.status === 'loading'">
    <h2 class="page-title px-4 pt-2 text-center">Database</h2>
    <p class="sr-only" aria-live="polite">
      {{ nikkes.status === 'loading' ? 'Reading the Nikkes' : '' }}
    </p>

    <p v-if="nikkes.error" role="alert" class="text-accent-ink px-4 py-2">{{ nikkes.error }}</p>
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
            <span class="relative block" :style="tilt(n)">
              <img
                v-if="hasArt(n) && !broken.has(`mi-${n.resourceId}`)"
                :src="skinArt('mi', rid(n), 0)"
                alt=""
                loading="lazy"
                class="photo-sticker block aspect-[2/3] w-full object-[50%_12%]"
                @error="broken.add(`mi-${n.resourceId}`)"
              />
              <span
                v-else
                class="photo-slot ink-soft grid aspect-[2/3] w-full place-items-center text-3xl"
              >
                {{ n.name.charAt(0) }}
              </span>
              <span
                v-if="n.limited"
                class="count-sticker absolute -right-2 -bottom-2 px-1.5 text-xs font-bold"
              >
                Limited
              </span>
            </span>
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

    <!-- Tap anywhere on the print to put it back; Esc and the tape close it too. -->
    <dialog
      ref="viewer"
      class="viewer m-auto w-full max-w-sm p-4"
      :aria-label="picked?.name ?? 'Nikke'"
      @close="picked = null"
    >
      <div
        v-if="picked"
        class="grid gap-4"
        :style="{ '--el': tint(picked), '--reserve': strip.length > 1 ? '25.5rem' : '20.25rem' }"
      >
        <div class="relative flex min-w-0 flex-col items-center gap-4">
          <div v-if="hasArt(picked)" class="stage">
            <span class="stage-name font-display" aria-hidden="true">{{ picked.name }}</span>
            <ul v-if="strip.length > 1" class="skins flex gap-2 overflow-x-auto">
              <li v-for="s in strip" :key="s.skin" class="w-9 shrink-0">
                <button
                  type="button"
                  class="focus block w-full"
                  :class="{ 'opacity-45': !s.owned }"
                  :aria-pressed="skin === s.skin"
                  :aria-label="`${s.label}${s.owned ? '' : ', not owned'}`"
                  :title="s.label"
                  @click="skin = s.skin"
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
                  <span
                    v-else
                    class="photo-slot ink-soft grid aspect-[1/2] w-full place-items-center"
                  >
                    {{ s.skin }}
                  </span>
                  <span v-if="!s.owned && s.price !== null" class="block text-center text-xs">
                    {{ s.price ? `$${s.price}` : 'Free' }}
                  </span>
                </button>
              </li>
            </ul>
            <div class="window">
              <img
                v-if="!broken.has(bigKey(picked, skin))"
                :key="bigKey(picked, skin)"
                :src="skinArt('full', rid(picked), skin)"
                alt=""
                class="viewer-print fig block"
                :style="fit(picked, skin)"
                @load="measure($event, bigKey(picked, skin))"
                @error="broken.add(bigKey(picked, skin))"
              />
              <span
                v-else
                class="photo-slot ink-soft grid h-full w-full place-items-center text-5xl"
              >
                {{ picked.name.charAt(0) }}
              </span>
            </div>
            <ul class="icons relative flex justify-center gap-2">
              <li v-for="k in ATTRS" :key="k" :title="attrLabel(k, picked[k])" class="icon-slot">
                <AttrIcon
                  :src="attrIcon(k, picked[k])"
                  :alt="`${k}: ${picked[k]}`"
                  :chip="k !== 'element' && k !== 'burst'"
                  class="size-full"
                />
              </li>
            </ul>
          </div>
        </div>
        <StickyNote :index="0" class="card w-full" aria-label="Details">
          <p class="badges flex items-center gap-1.5">
            <span v-if="picked.limited" class="badge badge-stamp">Limited</span>
            <span v-if="picked.overspec" class="badge badge-stamp">Overspec</span>
            <span v-if="picked.rarity" class="badge badge-seal font-display">{{
              picked.rarity
            }}</span>
          </p>
          <p class="card-name font-display leading-tight font-semibold">{{ picked.name }}</p>
          <p v-if="picked.releaseDate" class="mt-1 text-xs tabular-nums">
            Released {{ dayLabel(picked.releaseDate) }}
          </p>
          <div class="mt-3 flex justify-end">
            <button type="button" class="btn-tape focus" @click="viewer?.close()">Close</button>
          </div>
        </StickyNote>
      </div>
    </dialog>
  </main>
</template>

<style scoped>
.viewer {
  max-height: 100dvh;
  /* The big print plus the note can outgrow a short phone; scroll instead of clipping. */
  overflow-y: auto;
  border: 0;
  outline: none;
  background: none;
  color: inherit;
}
.viewer::backdrop {
  background: color-mix(in srgb, var(--sepia) 80%, transparent);
}
.viewer[open] .viewer-print {
  animation: lift 360ms cubic-bezier(0.16, 1, 0.3, 1);
}

/* A sheet of the element's note paper: the skin strip along its top, then a window onto the print
   (a die-cut sticker, the whole canvas shown, never cropped to a box), the name set huge up the
   margin. The details note overlaps the sheet's empty lower margin, on every screen size. */
.stage {
  position: relative;
  display: grid;
  width: 100%;
  gap: 0.5rem;
  overflow: hidden;
  padding: 0.5rem 0 3.75rem;
  background: var(--el);
  box-shadow: var(--paper-shadow);
  rotate: -1.2deg;
}
.stage-name {
  position: absolute;
  inset-block: 0.5rem;
  right: 0.25rem;
  writing-mode: vertical-rl;
  white-space: nowrap;
  font-size: 4.5rem;
  font-weight: 700;
  line-height: 0.9;
  color: var(--note-ink);
  opacity: 0.16;
  pointer-events: none;
}
.skins {
  position: relative;
  padding: 0.25rem 0.5rem;
}
/* On a desktop the dialog fits the viewport (the print shrinks to leave room for the strip and the
   note); on a phone the print keeps its size and the dialog scrolls. */
.window {
  --h: min(60dvh, 36rem);
  position: relative;
  height: var(--h);
}
@media (min-width: 768px) {
  .window {
    --h: max(14rem, min(calc(100dvh - var(--reserve)), 36rem));
  }
}
/* The canvas is square, so it is wider than the window and the window shows its middle part. */
.fig {
  position: absolute;
  top: 0;
  left: 50%;
  max-width: none;
  height: 100%;
  aspect-ratio: 1;
  translate: var(--tx, -50%) var(--drop, 0%);
  rotate: 2deg;
  filter: drop-shadow(2px 0 0 var(--keyline)) drop-shadow(-2px 0 0 var(--keyline))
    drop-shadow(0 2px 0 var(--keyline)) drop-shadow(0 -2px 0 var(--keyline))
    drop-shadow(0 8px 8px rgb(0 0 0 / 0.3));
}
.viewer .card {
  position: relative;
  margin-top: -3rem;
}
.viewer .card-name {
  font-size: 1.625rem;
  /* The badges hang over the top-right corner; keep a long name clear of them. */
  padding-right: 0.5rem;
}
.badges {
  position: absolute;
  top: 0;
  right: 0.75rem;
  translate: 0 -55%;
}
/* The five attributes: stickers laid under the figure's feet, alternately tilted. */
.icons li:nth-child(odd) {
  rotate: -4deg;
}
.icons li:nth-child(even) {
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
@keyframes lift {
  from {
    opacity: 0;
    transform: translateY(18px) scale(0.92) rotate(0deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .viewer[open] .viewer-print {
    animation: none;
  }
}
/* The chip hexagon is drawn by AttrIcon; the sticker shadow follows its shape. */
.icon-slot {
  filter: drop-shadow(0 3px 3px rgb(0 0 0 / 0.3));
}
</style>
