<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { bannerTag, comingUp } from '@/services/banner/banners'
import type { Banner } from '@/services/banner/banners'
import { nikkeIcon } from '@/services/nikke/nikkeDatabase'
import { daysBetween } from '@/services/stats/rules'
import { useBannersStore } from '@/stores/bannersStore'
import { NOTE_COLORS, stickerStyle } from '@/utils/sticker'
import { useToday } from '@/utils/today'

const store = useBannersStore()
const today = useToday()
const coming = computed(() => comingUp(store.banners ?? [], today.value))
const live = computed(() => coming.value.filter((b) => b.start <= today.value))
const next = computed(() => coming.value.filter((b) => b.start > today.value))

const key = (b: Banner) => `${b.resourceId}-${b.start}`
// Cards whose image file is missing; the initial shows instead of a broken image.
const broken = ref(new Set<string>())
// Keyed on the Nikke, so a print keeps its tilt whatever else is on the bill.
const tilt = (b: Banner) => stickerStyle(Number(b.resourceId) || 0)

const day = (iso: string) =>
  new Date(`${iso}T00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// The programme numbers its acts on, live then announced, each on its own pastel.
function roman(n: number) {
  let s = ''
  for (const [v, r] of [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ] as const)
    for (; n >= v; n -= v) s += r
  return s
}
const act = (i: number) => ({
  numeral: roman(i + 1),
  color: `var(--note-${NOTE_COLORS[(i + 1) % NOTE_COLORS.length]})`,
})

// When every live banner shares one window, the remark names it once.
const COUNT = ['', '', 'both', 'all three', 'all four', 'all five']
const sharedWindow = computed(() => {
  const [first, ...rest] = live.value
  if (!first || rest.some((b) => b.start !== first.start || b.end !== first.end)) return ''
  const range = `${day(first.start)} → ${day(first.end)}`
  const all = COUNT[live.value.length] ?? `all ${live.value.length}`
  return all ? `${range}, ${all}` : range
})

// Nothing on the bill until a read worked: "nothing running" would be a guess.
const bill = computed(() => {
  if (!store.banners) return []
  return [
    { title: 'Now showing', banners: live.value, offset: 0, coming: false },
    { title: 'Coming soon', banners: next.value, offset: live.value.length, coming: true },
  ]
})

onMounted(() => store.load())
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-16" :aria-busy="store.status === 'loading'">
    <div class="flex items-center gap-3 pt-2">
      <h2 class="page-title">Banners</h2>
      <button
        type="button"
        class="btn-tape focus ml-auto disabled:opacity-45"
        :disabled="store.status === 'loading'"
        @click="store.load()"
      >
        <span class="tape-emoji rotate-8" aria-hidden="true">🔄</span>
        {{ store.status === 'loading' ? 'Reading…' : 'Refresh' }}
      </button>
    </div>

    <div v-if="store.error" role="alert" class="pt-5">
      <p class="text-accent-ink">Couldn't read the banners.</p>
      <p class="ink-soft text-sm">{{ store.error }}</p>
      <button type="button" class="btn-tape focus mt-3" @click="store.load()">Try again</button>
    </div>
    <p v-else-if="!store.banners" role="status" class="ink-soft py-8">Reading the banners…</p>

    <!-- A theatre programme set like a contents page: each banner a line whose dotted leaders run
         to the day it ends (now showing) or starts (coming soon). -->
    <section
      v-for="part in bill"
      :key="part.title"
      class="pt-7"
      :aria-labelledby="`bill-${part.coming ? 'next' : 'live'}`"
    >
      <h3 :id="`bill-${part.coming ? 'next' : 'live'}`" class="running-head text-center">
        <span aria-hidden="true">— </span>{{ part.title }}<span aria-hidden="true"> —</span>
      </h3>
      <p
        v-if="!part.coming && sharedWindow"
        class="font-hand ink-soft mt-1 text-center text-sm font-semibold tabular-nums"
      >
        {{ sharedWindow }}
      </p>

      <ul v-if="part.banners.length" class="mt-2 flex flex-col">
        <li
          v-for="(b, i) in part.banners"
          :key="key(b)"
          class="grid grid-cols-[4rem_1fr] items-center gap-3.5 py-3"
        >
          <span class="relative block" :style="tilt(b)">
            <img
              v-if="nikkeIcon(b.resourceId) && !broken.has(key(b))"
              :src="nikkeIcon(b.resourceId)!"
              alt=""
              loading="lazy"
              class="photo-sticker block aspect-[3/4] w-16 object-[50%_25%]"
              @error="broken.add(key(b))"
            />
            <span
              v-else
              class="photo-slot ink-soft grid aspect-[3/4] w-16 place-items-center text-xl"
              aria-hidden="true"
            >
              {{ b.name.charAt(0) }}
            </span>
            <span
              class="act count-sticker font-display"
              :style="{ background: act(part.offset + i).color }"
              aria-hidden="true"
            >
              {{ act(part.offset + i).numeral }}
            </span>
          </span>
          <span class="min-w-0">
            <span class="bill-line">
              <span class="min-w-0 font-bold">{{ b.name }}</span>
              <span class="leader" aria-hidden="true" />
              <time
                :datetime="part.coming ? b.start : b.end"
                class="whitespace-nowrap tabular-nums"
              >
                <span class="sr-only">{{ part.coming ? 'from' : 'until' }} </span>
                {{ day(part.coming ? b.start : b.end) }}
              </time>
            </span>
            <!-- A day or less left gets the proofreader's wavy ink underline. -->
            <span class="ink-soft mt-0.5 block text-sm italic tabular-nums">
              <span
                :class="{
                  'ink underline decoration-wavy decoration-[1.5px] underline-offset-[4px]':
                    !part.coming && daysBetween(today, b.end) <= 1,
                }"
                >{{ bannerTag(b, today) }}</span
              ><template v-if="part.coming"> · until {{ day(b.end) }}</template>
            </span>
          </span>
        </li>
      </ul>

      <!-- Nothing announced: the next act is left blank on the bill. -->
      <div v-else-if="part.coming" class="mt-2 grid grid-cols-[4rem_1fr] items-center gap-3.5 py-3">
        <span class="relative block" aria-hidden="true">
          <span class="photo-slot ink-soft grid aspect-[3/4] w-16 place-items-center text-xl"
            >?</span
          >
          <span class="act act-blank font-display">{{ act(part.offset).numeral }}</span>
        </span>
        <p class="bill-line ink-soft">
          <span class="italic">to be announced</span>
          <span class="leader" aria-hidden="true" />
          <span aria-hidden="true">?</span>
        </p>
      </div>
      <p v-else class="font-hand ink-soft mt-3 text-center text-sm font-semibold">
        nothing running right now
      </p>
    </section>

    <p
      v-if="store.banners && !next.length"
      class="font-hand ink-soft mt-5 mr-2 rotate-[-3deg] self-end text-sm font-semibold"
    >
      the calendar updates on patch day
    </p>
  </main>
</template>

<style scoped>
/* A contents line: the leaders sit on the last line of a name that wraps. */
.bill-line {
  display: flex;
  align-items: last baseline;
  gap: 0.375rem;
  font-size: 1.0625rem;
  line-height: 1.35;
}
/* The act numeral is a sticker on the print's corner, leaning against it. */
.act {
  position: absolute;
  right: -0.625rem;
  bottom: -0.5rem;
  display: grid;
  place-items: center;
  min-width: 1.75rem;
  height: 1.5rem;
  padding-inline: 0.25rem;
  rotate: calc(var(--tilt, 0deg) * -0.4);
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1;
}
.act-blank {
  background: var(--page);
  border: 2px dashed var(--line);
  border-radius: 6px;
}
.leader {
  flex: 1;
  min-width: 1rem;
  border-bottom: 2px dotted var(--line);
  translate: 0 -0.3em;
}
</style>
