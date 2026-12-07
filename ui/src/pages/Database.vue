<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

import BackToTop from '@/components/BackToTop.vue'
import NikkeFilters from '@/components/nikke/NikkeFilters.vue'
import StickyNote from '@/components/StickyNote.vue'
import { skinArt, skinsByRid } from '@/services/costume/costumeDatabase'
import { attrIcon, filterNikkes, noFilters } from '@/services/nikke/nikkeDatabase'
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
const bigKey = (n: Nikke, s: number) => `full-${n.resourceId}-${s}`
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
              <img
                v-for="k in ATTRS"
                :key="k"
                :src="attrIcon(k, n[k])"
                alt=""
                class="tap-glyph size-4"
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
      <div v-if="picked" class="flex flex-col items-center gap-4">
        <img
          v-if="hasArt(picked) && !broken.has(bigKey(picked, skin))"
          :key="bigKey(picked, skin)"
          :src="skinArt('full', rid(picked), skin)"
          alt=""
          class="viewer-print photo-sticker block aspect-[1/2] h-[min(46dvh,30rem)] w-auto"
          :style="tilt(picked)"
          @error="broken.add(bigKey(picked, skin))"
        />
        <ul v-if="strip.length > 1" class="flex max-w-full gap-2 overflow-x-auto px-1 py-1">
          <li v-for="s in strip" :key="s.skin" class="w-12 shrink-0">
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
                class="photo-print block aspect-square w-full object-cover object-top"
                :class="{ 'photo-sticker': skin === s.skin }"
                @error="broken.add(`mi-${picked.resourceId}-${s.skin}`)"
              />
              <span v-else class="photo-slot ink-soft grid aspect-square w-full place-items-center">
                {{ s.skin }}
              </span>
              <span v-if="!s.owned && s.price !== null" class="block text-center text-xs">
                {{ s.price ? `$${s.price}` : 'Free' }}
              </span>
            </button>
          </li>
        </ul>
        <StickyNote :index="0" class="w-full" aria-label="Details">
          <p class="font-display text-2xl leading-tight font-semibold">{{ picked.name }}</p>
          <p v-if="picked.limited || picked.overspec" class="text-sm italic">
            {{
              [picked.limited && 'Limited', picked.overspec && 'Overspec']
                .filter(Boolean)
                .join(' · ')
            }}
          </p>
          <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-sm">
            <template
              v-for="[label, value] in [
                ['Rarity', picked.rarity],
                ['Maker', picked.manufacturer],
                ['Class', picked.class],
                ['Weapon', picked.weapon],
                ['Element', picked.element],
                ['Burst', picked.burst],
              ]"
              :key="label"
            >
              <template v-if="value">
                <dt>{{ label }}</dt>
                <dd>{{ value }}</dd>
              </template>
            </template>
            <template v-if="picked.releaseDate">
              <dt>Released</dt>
              <dd class="tabular-nums">{{ dayLabel(picked.releaseDate) }}</dd>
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
  .viewer[open] .viewer-print {
    animation: none;
  }
}
</style>
