<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { bannerImage, bannerTag, comingUp } from '@/services/banner/banners'
import type { Banner } from '@/services/banner/banners'
import { useBannersStore } from '@/stores/bannersStore'
import { gameDay } from '@/utils/gameDay'

const store = useBannersStore()
const today = gameDay()
const coming = computed(() => comingUp(store.banners, today))
const SECTIONS = [
  { kind: 'nikke', title: 'Character banners' },
  { kind: 'costume', title: 'Costume banners' },
] as const
const sections = computed(() =>
  SECTIONS.map((s) => ({ ...s, items: coming.value.filter((b) => b.kind === s.kind) })),
)
const key = (b: Banner) => `${b.kind}-${b.resourceId}-${b.costume ?? ''}-${b.start}`
// Cards whose image file is missing; the initial shows instead of a broken image.
const broken = ref(new Set<string>())

onMounted(() => store.load())
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-12" :aria-busy="store.status === 'loading'">
    <div class="flex items-center gap-3 py-4">
      <h2 class="page-title">Banners</h2>
      <button
        type="button"
        class="btn-line ml-auto"
        :disabled="store.status === 'loading'"
        @click="store.load()"
      >
        {{ store.status === 'loading' ? 'Reading…' : 'Refresh' }}
      </button>
    </div>

    <p v-if="store.error" role="alert" class="text-accent-ink py-2">{{ store.error }}</p>

    <section
      v-for="s in sections"
      :key="s.kind"
      class="flex flex-col gap-2 pb-6"
      :aria-label="s.title"
    >
      <h3 class="field-label">{{ s.title }}</h3>
      <p v-if="!s.items.length" class="ink-soft text-sm">
        No {{ s.kind === 'nikke' ? 'character' : 'costume' }} banners listed yet. The calendar
        updates on patch day.
      </p>
      <ul v-else class="flex flex-col gap-2">
        <li
          v-for="b in s.items"
          :key="key(b)"
          class="paper rule flex gap-3 border-2 p-2"
          :class="{ 'opacity-70': b.start > today }"
          :style="b.start <= today ? 'border-color: var(--pick)' : ''"
        >
          <span class="rule relative block aspect-[3/4] w-20 shrink-0 overflow-hidden border">
            <img
              v-if="bannerImage(b, store.costumes) && !broken.has(key(b))"
              :src="bannerImage(b, store.costumes)!"
              alt=""
              loading="lazy"
              class="size-full object-cover object-[50%_25%]"
              @error="broken.add(key(b))"
            />
            <span v-else class="ink-soft grid size-full place-items-center text-xl">
              {{ b.name.charAt(0) }}
            </span>
          </span>
          <span class="flex min-w-0 flex-col justify-center gap-0.5 text-sm">
            <span class="font-bold">{{ b.costume || b.name }}</span>
            <span v-if="b.costume" class="ink-soft">{{ b.name }}</span>
            <span class="ink-soft tabular-nums">{{ b.start }} → {{ b.end }}</span>
            <span class="font-bold">{{ bannerTag(b, today) }}</span>
          </span>
        </li>
      </ul>
    </section>
  </main>
</template>
