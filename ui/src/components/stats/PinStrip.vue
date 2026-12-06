<script setup lang="ts">
import { reactive, watch } from 'vue'

import GlossText from '@/components/GlossText.vue'
import StickyNote from '@/components/StickyNote.vue'
import { CATEGORY_LOOK } from '@/services/stats/categoryLook'
import { FACTS, fillQuestion } from '@/services/stats/facts'
import { pinKey } from '@/services/stats/pins'
import { sheetsApi } from '@/stores/authStore'
import { usePinStore } from '@/stores/pinStore'
import { useStatsStore } from '@/stores/statsStore'
import { gameDay } from '@/utils/gameDay'

// Each pinned fact answers from the shared read cache, one read at a time (the loader rate limit).
const pins = usePinStore()
const stats = useStatsStore()
const answers = reactive<Record<string, string>>({})

watch(
  () => pins.pins,
  async (list) => {
    for (const p of list) {
      const k = pinKey(p)
      const fact = FACTS.find((f) => f.id === p.id)
      if (!fact || k in answers) continue
      answers[k] = 'Reading…'
      try {
        const cols = await stats.load(sheetsApi, fact)
        answers[k] = fact.compute(cols, p.values, gameDay(new Date())).answer ?? 'No answer'
      } catch (e) {
        delete answers[k] // a later visit reads again
        console.error(e)
      }
    }
  },
  { immediate: true },
)
</script>

<template>
  <section v-if="pins.pins.length" aria-label="Pinned facts" class="grid grid-cols-2 gap-4 pt-2">
    <template v-for="(p, i) in pins.pins" :key="pinKey(p)">
      <StickyNote
        v-for="fact in [FACTS.find((f) => f.id === p.id)!]"
        :key="fact.id"
        tag="article"
        :index="i"
        :color="CATEGORY_LOOK[fact.category].color"
        class="flex flex-col gap-1 !pt-4"
      >
        <span
          class="emoji-sticker pointer-events-none absolute -top-3 -right-1 rotate-12 text-2xl"
          aria-hidden="true"
          >{{ CATEGORY_LOOK[fact.category].emoji }}</span
        >
        <h3 class="pr-5 text-sm leading-tight font-semibold text-balance">
          <GlossText :text="fact.title" />
        </h3>
        <p class="text-xs leading-snug text-pretty italic">
          <GlossText :text="fillQuestion(fact, p.values)" />
        </p>
        <p class="font-display pt-1 text-xl leading-tight font-semibold break-words tabular-nums">
          {{ answers[pinKey(p)] ?? 'Unavailable' }}
        </p>
        <button
          type="button"
          class="btn-tape focus mt-auto self-end !px-3 text-xs"
          :aria-label="`Unpin ${fact.title}`"
          @click="pins.toggle(p)"
        >
          <span class="tape-emoji !text-base" aria-hidden="true">👋</span>Unpin
        </button>
      </StickyNote>
    </template>
  </section>
</template>
