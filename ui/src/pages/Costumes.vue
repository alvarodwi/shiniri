<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

import BackToTop from '@/components/BackToTop.vue'
import StickyNote from '@/components/StickyNote.vue'
import {
  byReleaseMonth,
  costumeImage,
  newestReleaseFirst,
  ownedNewestFirst,
  searchOwned,
  type Costume,
} from '@/services/costume/costumeDatabase'
import { useCostumeStore } from '@/stores/costumeStore'
import { stickerStyle } from '@/utils/sticker'

const BATCH = 24
const store = useCostumeStore()

const query = ref('')
const visible = ref(BATCH)
const results = computed(() => newestReleaseFirst(searchOwned(store.costumes, query.value)))
const ownedCount = computed(() => ownedNewestFirst(store.costumes).length)
// Of the owned costumes the search shows; Free and blank prices add 0.
const total = computed(() => results.value.reduce((sum, c) => sum + (c.priceUsd ?? 0), 0))
const groups = computed(() => byReleaseMonth(results.value.slice(0, visible.value)))
// Images whose file is missing; the dashed slot shows instead of a broken image.
const broken = ref(new Set<string>())
const art = (c: Costume) => (broken.value.has(c.costumeId) ? null : costumeImage(c.image))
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

watch(query, () => (visible.value = BATCH))

// The viewer: a native modal dialog (focus trap, Esc, inert page) holding the whole uncropped print.
const viewer = ref<HTMLDialogElement | null>(null)
const picked = ref<Costume | null>(null)
function view(c: Costume) {
  picked.value = c
  viewer.value?.showModal()
}

// One batch more each time the sentinel below the album scrolls into view. Re-observing after a
// batch makes the observer report again, in case the sentinel is still on screen.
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
  store.load()
})
onUnmounted(() => observer?.disconnect())
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-16" :aria-busy="store.status === 'loading'">
    <h2 class="page-title pt-2 text-center">Costumes</h2>
    <p class="sr-only" aria-live="polite">
      {{ store.status === 'loading' ? 'Reading the costumes' : '' }}
    </p>

    <p v-if="store.error" role="alert" class="text-accent-ink py-2">{{ store.error }}</p>
    <p v-if="store.status === 'loading' && !store.costumes.length" class="ink-soft py-8">
      Reading the costumes…
    </p>

    <!-- A failed refresh keeps showing the costumes already read -->
    <template v-else-if="!store.error || store.costumes.length">
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Search">
        <label for="costume-search" class="field-label pt-1">Search</label>
        <input
          id="costume-search"
          v-model="query"
          type="search"
          placeholder="nikke or costume…"
          class="input-line w-full"
        />
        <div class="flex items-center justify-between gap-3 pt-1 text-sm tabular-nums">
          <span>
            {{ ownedCount }} owned<template v-if="total"> · ${{ total.toFixed(2) }}</template>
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

      <p v-if="!ownedCount" class="ink-soft py-8">No owned costumes yet.</p>
      <p v-else-if="!results.length" class="ink-soft py-8">No match.</p>

      <!-- The album: a running head per release month, then two columns of prints, the right one
           dropped so the page reads as pasted in by hand. -->
      <section
        v-for="g in groups"
        :key="`${g.month}-${g.costumes[0]!.costumeId}`"
        class="mt-8"
        :aria-label="monthLabel(g.month)"
      >
        <h3 class="running-head text-center">
          {{ monthLabel(g.month) }} <span class="tabular-nums">· {{ g.costumes.length }}</span>
        </h3>
        <ul class="album mt-5 grid grid-cols-2 gap-x-6 gap-y-7 sm:gap-x-10">
          <li v-for="c in g.costumes" :key="c.costumeId">
            <button
              type="button"
              class="focus block w-full text-left"
              :aria-label="`${c.nikke}, ${c.costumeName || 'costume'}`"
              @click="view(c)"
            >
              <span class="relative block" :style="tilt(c)">
                <img
                  v-if="art(c)"
                  :src="art(c)!"
                  alt=""
                  loading="lazy"
                  class="print photo-sticker block aspect-[2/3] w-full object-[50%_12%]"
                  @error="broken.add(c.costumeId)"
                />
                <span
                  v-else
                  class="photo-slot ink-soft grid aspect-[2/3] w-full place-items-center text-3xl"
                >
                  {{ (c.costumeName || c.nikke).charAt(0) }}
                </span>
                <span
                  v-if="c.priceUsd !== null"
                  class="price count-sticker absolute -right-2 -bottom-2 px-1.5 text-xs font-bold"
                >
                  {{ price(c) }}
                </span>
              </span>
              <span class="mt-2.5 block truncate text-sm font-semibold">{{ c.nikke }}</span>
              <span class="ink-soft block truncate text-sm italic">{{ c.costumeName }}</span>
            </button>
          </li>
        </ul>
      </section>
      <div ref="sentinel" class="h-px" aria-hidden="true" />
      <BackToTop />
    </template>

    <!-- Tap anywhere to put the print back; Esc and the tape close it too. -->
    <dialog
      ref="viewer"
      class="viewer m-auto w-full max-w-sm p-4"
      :aria-label="picked ? `${picked.nikke}, ${picked.costumeName}` : 'Costume'"
      @close="picked = null"
      @click="viewer?.close()"
    >
      <div v-if="picked" class="flex flex-col items-center gap-5">
        <img
          v-if="art(picked)"
          :src="art(picked)!"
          alt=""
          class="viewer-print photo-sticker block aspect-[1/2] h-[min(52dvh,34rem)] w-auto"
          :style="tilt(picked)"
        />
        <span
          v-else
          class="viewer-print photo-slot paper ink-soft grid aspect-[1/2] h-[min(40dvh,20rem)] place-items-center text-5xl"
        >
          {{ (picked.costumeName || picked.nikke).charAt(0) }}
        </span>
        <StickyNote :index="0" class="w-full" aria-label="Details">
          <p class="font-display text-2xl leading-tight font-semibold">{{ picked.nikke }}</p>
          <p class="italic">{{ picked.costumeName }}</p>
          <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-sm">
            <template v-if="picked.releaseDate">
              <dt>Released</dt>
              <dd class="tabular-nums">{{ dayLabel(picked.releaseDate) }}</dd>
            </template>
            <template v-if="picked.grade">
              <dt>Grade</dt>
              <dd>{{ picked.grade }}</dd>
            </template>
            <template v-if="picked.source">
              <dt>Source</dt>
              <dd>{{ picked.source }}</dd>
            </template>
            <template v-if="picked.priceUsd !== null">
              <dt>Price</dt>
              <dd class="tabular-nums">{{ price(picked) }}</dd>
            </template>
          </dl>
          <div class="mt-3 flex justify-end">
            <button type="button" class="btn-tape focus" @click="viewer?.close()">Close</button>
          </div>
        </StickyNote>
      </div>
    </dialog>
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
.print {
  transition:
    transform 240ms cubic-bezier(0.16, 1, 0.3, 1),
    box-shadow 240ms ease-out;
}
button:hover .print,
button:focus-visible .print {
  box-shadow: 0 6px 10px rgb(0 0 0 / 0.3);
  transform: translateY(-3px) rotate(calc(var(--tilt, 0deg) * 0.3));
}
/* The price sticker leans against its print. */
.price {
  rotate: calc(var(--tilt, 0deg) * -0.4);
}
.viewer {
  max-height: 100dvh;
  overflow: visible;
  border: 0;
  outline: none;
  background: none;
  color: inherit;
}
.viewer::backdrop {
  background: color-mix(in srgb, var(--sepia) 80%, transparent);
}
/* The one moment: the print is lifted off the album page and laid down at its tilt. */
.viewer[open] .viewer-print {
  animation: lift 360ms cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes lift {
  from {
    opacity: 0;
    transform: translateY(18px) scale(0.92) rotate(0deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .print {
    transition: none;
  }
  .viewer[open] .viewer-print {
    animation: none;
  }
}
</style>
