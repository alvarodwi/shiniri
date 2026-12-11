<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import BackToTop from '@/components/BackToTop.vue'
import PrintTile from '@/components/PrintTile.vue'
import PrintViewer from '@/components/PrintViewer.vue'
import StickyNote from '@/components/StickyNote.vue'
import {
  byReleaseMonth,
  costumeImage,
  newestReleaseFirst,
  ownedNewestFirst,
  parseSkin,
  searchOwned,
  skinArt,
  type Costume,
} from '@/services/costume/costumeDatabase'
import { useCostumeStore } from '@/stores/costumeStore'
import { artBounds, type Bounds } from '@/utils/artBounds'
import { usePaged } from '@/utils/paged'
import { NOTE_COLORS, stickerStyle } from '@/utils/sticker'

const store = useCostumeStore()

const query = ref('')
const results = computed(() => newestReleaseFirst(searchOwned(store.costumes, query.value)))
const sentinel = ref<HTMLElement | null>(null)
const visible = usePaged(sentinel, () => results.value.length, query)
const ownedCount = computed(() => ownedNewestFirst(store.costumes).length)
// Of the owned costumes the search shows; Free and blank prices add 0.
const total = computed(() => results.value.reduce((sum, c) => sum + (c.priceUsd ?? 0), 0))
const groups = computed(() => byReleaseMonth(results.value.slice(0, visible.value)))
// Month heads count the whole result, not the batch shown so far.
const monthCounts = computed(() => {
  const counts = new Map<string, number>()
  for (const c of results.value) {
    const m = c.releaseDate.slice(0, 7)
    counts.set(m, (counts.get(m) ?? 0) + 1)
  }
  return counts
})
const filtering = computed(() => query.value.trim() !== '')
const announce = computed(() => {
  if (store.status === 'loading') return 'Reading the costumes'
  if (!filtering.value) return ''
  return results.value.length ? `${results.value.length} costumes shown` : 'No match'
})
// Keyed on the costume, so a print keeps its tilt whatever the search shows.
const tilt = (c: Costume) => stickerStyle(Number(c.costumeId) || 0)
const price = (c: Costume) => (c.priceUsd ? `$${c.priceUsd}` : 'Free')

const monthLabel = (month: string) =>
  month
    ? new Date(`${month}-01T00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : 'Undated'
const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

// The viewer: a flip card. The front is the full art (the thumbnail when that file is missing), the
// back the details. Arrow keys and a swipe step through the album in its shown order.
const viewer = ref<InstanceType<typeof PrintViewer> | null>(null)
const picked = ref<Costume | null>(null)
const flipped = ref(false)
const fullBroken = ref(false)
const bounds = ref<Bounds | null>(null)
function show(c: Costume) {
  picked.value = c
  flipped.value = false
  fullBroken.value = false
  bounds.value = null
}
function view(c: Costume) {
  show(c)
  viewer.value?.open()
}
function step(by: number) {
  if (!picked.value) return
  const i = results.value.findIndex((c) => c.costumeId === picked.value!.costumeId)
  const next = results.value[i + by]
  if (next) show(next)
}
// The card is a 2:3 window on a square canvas. Scale the canvas so the figure fills the card's width
// (never below the plain fit, and never so far that a tall figure is more than 1.3 cards high), then
// centre the window on the figure. A figure taller than the card hangs its head from the top edge
// instead, so the face always stays in. Sizes are in card heights.
// 1-based place of the open costume in the shown order, for the "3 of 41" line.
const pos = computed(() =>
  picked.value ? results.value.findIndex((c) => c.costumeId === picked.value!.costumeId) + 1 : 0,
)
// The card's mat is the back note's pastel, so both faces of one costume share a colour.
const mat = computed(
  () => `var(--note-${NOTE_COLORS[(Number(picked.value?.costumeId) || 0) % NOTE_COLORS.length]})`,
)
const artStyle = computed(() => {
  const b = bounds.value
  if (!b) return { height: '100%', left: '50%', top: '0', transform: 'translateX(-50%)' }
  const h = b.bottom - b.top
  const k = Math.max(1, Math.min((0.94 * (2 / 3)) / (b.right - b.left), 1.3 / h))
  const cx = (b.left + b.right) / 2
  const top = h * k > 0.92 ? 4 - b.top * k * 100 : 50 - ((b.top + b.bottom) / 2) * k * 100
  return {
    height: `${k * 100}%`,
    left: `calc(50% - ${cx * k * 100}% * 1.5)`,
    top: `${top}%`,
  }
})
const fullArt = computed(() => {
  const s = picked.value && parseSkin(picked.value.image)
  return s ? skinArt('full', s.rid, s.skin) : null
})

const searchInput = ref<HTMLInputElement | null>(null)
// On a pointer device Top also lands in the search field; on touch it would raise the keyboard.
function focusSearch() {
  if (window.matchMedia('(hover: hover)').matches) searchInput.value?.focus({ preventScroll: true })
}

onMounted(() => store.load())
</script>

<template>
  <main class="flex w-full max-w-2xl flex-col px-3 pb-16" :aria-busy="store.status === 'loading'">
    <h2 class="page-title pt-2 text-center">Costumes</h2>
    <p class="sr-only" aria-live="polite">{{ announce }}</p>

    <div v-if="store.error" role="alert" class="py-2">
      <p class="text-accent-ink">Couldn't read the costumes. Try again.</p>
      <p class="ink-soft text-sm">{{ store.error }}</p>
      <button
        v-if="!store.costumes.length"
        type="button"
        class="btn-tape focus mt-3 disabled:opacity-45"
        :disabled="store.status === 'loading'"
        @click="store.load()"
      >
        {{ store.status === 'loading' ? 'Reading…' : 'Try again' }}
      </button>
    </div>
    <p
      v-if="store.status === 'loading' && !store.costumes.length"
      class="ink-soft py-8 text-center"
    >
      Reading the costumes…
    </p>

    <!-- A failed refresh keeps showing the costumes already read -->
    <template v-else-if="!store.error || store.costumes.length">
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Search">
        <label for="costume-search" class="field-label pt-1">Search</label>
        <input
          id="costume-search"
          ref="searchInput"
          v-model="query"
          type="search"
          enterkeyhint="search"
          placeholder="Nikke or costume name"
          class="input-line w-full"
        />
        <div class="flex items-center justify-between gap-3 pt-1 text-sm tabular-nums">
          <span>
            <template v-if="filtering">{{ results.length }} of {{ ownedCount }} shown</template>
            <template v-else>{{ ownedCount }} owned</template>
            <template v-if="total"> · ${{ total.toFixed(2) }} spent</template>
          </span>
          <button
            type="button"
            class="btn-tape focus disabled:opacity-45"
            :disabled="store.status === 'loading'"
            @click="store.load()"
          >
            <span class="tape-emoji rotate-8" aria-hidden="true">🔄</span>
            {{ store.status === 'loading' ? 'Reading…' : 'Refresh' }}
          </button>
        </div>
      </StickyNote>

      <p v-if="!ownedCount" class="ink-soft py-8 text-center">
        No owned costumes yet. Costumes marked owned in the sheet show up here.
      </p>
      <div v-else-if="!results.length" class="py-8 text-center">
        <p class="ink-soft">No match for “{{ query.trim() }}”.</p>
        <button type="button" class="btn-tape focus mx-auto mt-3 w-fit" @click="query = ''">
          Clear search
        </button>
      </div>

      <!-- The album: a running head per release month, then two columns of prints, the right one
           dropped so the page reads as pasted in by hand. -->
      <section
        v-for="g in groups"
        :key="`${g.month}-${g.costumes[0]!.costumeId}`"
        class="mt-8"
        :aria-label="monthLabel(g.month)"
      >
        <h3 class="running-head month-head text-center">
          {{ monthLabel(g.month) }}
          <span class="tabular-nums">· {{ monthCounts.get(g.month) }}</span>
        </h3>
        <ul class="album mt-5 grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-6">
          <li v-for="c in g.costumes" :key="c.costumeId">
            <button
              type="button"
              class="print-focus block w-full text-left outline-none"
              :aria-label="`${c.nikke}, ${c.costumeName || 'costume'}`"
              @click="view(c)"
            >
              <PrintTile
                :src="costumeImage(c.image)"
                :fallback="c.costumeName || c.nikke"
                :tilt="tilt(c)"
              >
                <span
                  v-if="c.priceUsd !== null"
                  class="price count-sticker absolute -right-2 -bottom-2 px-1.5 text-xs font-bold"
                >
                  {{ price(c) }}
                </span>
              </PrintTile>
              <span class="mt-2.5 block truncate pr-1 text-[0.9375rem] font-semibold">{{
                c.nikke
              }}</span>
              <span class="ink-soft line-clamp-2 block pr-1 text-[0.9375rem] italic">{{
                c.costumeName
              }}</span>
            </button>
          </li>
        </ul>
      </section>
      <div ref="sentinel" class="h-px" aria-hidden="true" />
      <p
        v-if="results.length && visible >= results.length"
        class="ink-soft mt-10 text-center text-sm italic"
      >
        End of the album
      </p>
      <BackToTop @click="focusSearch" />
    </template>

    <!-- Tap beside the card to put it back; Esc and the tape close it too. Tap the card to turn it. -->
    <PrintViewer
      ref="viewer"
      :label="picked ? `${picked.nikke}, ${picked.costumeName}` : 'Costume'"
      @close="picked = null"
      @step="step"
    >
      <div v-if="picked" class="viewer-keep flex flex-col items-center">
        <div class="flip viewer-print" :class="{ flipped }" :style="tilt(picked)">
          <div class="flip-card">
            <button
              type="button"
              class="flip-face front focus"
              :style="{ '--mat': mat }"
              :inert="flipped"
              :aria-label="`${picked.nikke}, ${picked.costumeName}. Show details`"
              @click="flipped = true"
            >
              <img
                v-if="fullArt && !fullBroken"
                :key="fullArt"
                :src="fullArt"
                alt=""
                class="art absolute aspect-square max-w-none"
                :style="artStyle"
                @load="bounds = artBounds($event.target as HTMLImageElement)"
                @error="fullBroken = true"
              />
              <img
                v-else-if="costumeImage(picked.image)"
                :src="costumeImage(picked.image)!"
                alt=""
                class="size-full object-cover object-[50%_12%]"
              />
              <span v-else class="ink-soft grid size-full place-items-center p-4 italic">
                {{ picked.costumeName || picked.nikke }}
              </span>
              <span
                class="count-sticker absolute right-3 bottom-3 rotate-2 px-3 py-0.5 text-sm font-bold"
                aria-hidden="true"
              >
                Details ↻
              </span>
            </button>
            <StickyNote
              :index="Number(picked.costumeId) || 0"
              class="flip-face back flex flex-col"
              :inert="!flipped"
            >
              <div class="min-h-0 flex-1 overflow-hidden px-1.5 pt-2">
                <header>
                  <div class="flex items-end justify-between gap-3">
                    <img
                      v-if="costumeImage(picked.image)"
                      :src="costumeImage(picked.image)!"
                      alt=""
                      class="photo-sticker aspect-[2/3] w-[48%] shrink-0 -rotate-3 object-cover object-[50%_12%]"
                    />
                    <span v-if="picked.grade" class="grade-stamp mb-2 inline-block">
                      {{ picked.grade }}
                    </span>
                  </div>
                  <p
                    class="font-display mt-3 line-clamp-2 text-2xl leading-none font-bold break-words"
                  >
                    {{ picked.nikke }}
                  </p>
                  <p class="mt-1.5 line-clamp-2 break-words whitespace-normal italic">
                    {{ picked.costumeName.replace(/\u00a0/g, ' ') }}
                  </p>
                </header>
                <dl class="facts mt-4 grid grid-cols-[auto_1fr] gap-x-4 text-sm">
                  <template v-if="picked.releaseDate">
                    <dt>Released</dt>
                    <dd class="tabular-nums">{{ dayLabel(picked.releaseDate) }}</dd>
                  </template>
                  <template v-if="picked.source">
                    <dt>Source</dt>
                    <dd class="line-clamp-2">{{ picked.source }}</dd>
                  </template>
                </dl>
              </div>
              <div class="flex items-end justify-between gap-2 pt-3">
                <span
                  v-if="picked.priceUsd !== null"
                  class="count-sticker -rotate-3 px-3 py-0.5 text-xl font-bold"
                >
                  {{ price(picked) }}
                </span>
                <span v-else />
                <button type="button" class="btn-tape focus" @click="flipped = false">Art</button>
              </div>
            </StickyNote>
          </div>
        </div>
        <div class="mt-5 flex items-center gap-3">
          <button
            type="button"
            class="btn-tape focus min-w-11"
            :disabled="pos <= 1"
            aria-label="Previous costume"
            @click="step(-1)"
          >
            ‹
          </button>
          <button type="button" class="btn-tape focus" @click="viewer?.close()">Close</button>
          <button
            type="button"
            class="btn-tape focus min-w-11"
            :disabled="pos >= results.length"
            aria-label="Next costume"
            @click="step(1)"
          >
            ›
          </button>
        </div>
        <p class="viewer-count mt-2 text-sm tabular-nums">{{ pos }} of {{ results.length }}</p>
      </div>
    </PrintViewer>
  </main>
</template>

<style scoped>
/* The right-hand column sits half a caption lower, like prints pasted in by hand. */
.album > li:nth-child(even) {
  transform: translateY(2.25rem);
}
.album:has(> li:nth-child(2)) {
  padding-bottom: 2.25rem;
}
/* The month is the album's only structure: a step above the pencil running head it shares. */
.month-head {
  font-size: 0.9375rem;
  font-weight: 700;
}
#costume-search::placeholder {
  color: color-mix(in srgb, var(--note-ink) 72%, transparent);
  opacity: 1;
}
/* The price sticker leans against its print. */
.price {
  rotate: calc(var(--tilt, 0deg) * -0.4);
}
/* The card fills the panel: a 2:3 window onto the square art (the sides are empty canvas), as
   tall as the screen leaves room for, with the Close tape under it. The tilt is a tenth of the
   grid's: a rotated card past the dialog's padding would add a scrollbar, and so would a deep
   perspective while it turns. */
.flip {
  width: min(100%, max(10rem, calc((100dvh - 7.5rem) * 2 / 3)));
  aspect-ratio: 2 / 3;
  perspective: 3000px;
  rotate: calc(var(--tilt, 0deg) * 0.05);
}
.flip-card {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 520ms cubic-bezier(0.16, 1, 0.3, 1);
}
.flipped .flip-card {
  transform: rotateY(180deg);
}
.flip-face {
  position: absolute;
  inset: 0;
  overflow: hidden;
  backface-visibility: hidden;
}
.front {
  --glow: rgb(255 255 255 / 0.55);
  --dot: rgb(0 0 0 / 0.07);
  background:
    radial-gradient(ellipse at 50% 42%, var(--glow), transparent 62%),
    radial-gradient(circle at 1px 1px, var(--dot) 1px, transparent 1.5px) 0 0 / 7px 7px,
    var(--mat, var(--well));
  border: 2px solid var(--keyline);
  border-radius: 2px;
  box-shadow: var(--paper-shadow);
}
/* The grade, inked on the note like a rubber stamp: a doubled keyline in note ink, leaning. */
:global(:root.dark) .front {
  --glow: rgb(255 255 255 / 0.12);
  --dot: rgb(255 255 255 / 0.06);
}
.btn-tape:disabled {
  opacity: 0.45;
  filter: saturate(0.3);
}
/* The counter sits on the dark backdrop in both themes, so it can't use the page's ink-soft. */
.viewer-count {
  color: #cfc2a8;
}
.grade-stamp {
  border: 2px solid currentColor;
  outline: 1px solid currentColor;
  outline-offset: 2px;
  border-radius: 3px;
  padding: 0.1rem 0.6rem;
  font-size: 0.8125rem;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  rotate: -4deg;
}
.facts > * {
  padding-block: 0.4rem;
  border-bottom: 1px dashed var(--rule);
}
.facts > dt {
  font-weight: 600;
}
/* The cut-out is a die-cut sticker pressed on the mat: keyline edge, paper shadow. */
.art {
  filter: drop-shadow(2px 0 0 var(--keyline)) drop-shadow(-2px 0 0 var(--keyline))
    drop-shadow(0 2px 0 var(--keyline)) drop-shadow(0 -2px 0 var(--keyline))
    drop-shadow(0 6px 8px rgb(0 0 0 / 0.3));
}
.back {
  transform: rotateY(180deg);
}
@media (prefers-reduced-motion: reduce) {
  .flip-card {
    transition: none;
  }
}
</style>
