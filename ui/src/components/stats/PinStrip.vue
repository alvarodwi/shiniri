<script setup lang="ts">
import { reactive, watch } from 'vue'

import GlossText from '@/components/GlossText.vue'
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
        answers[k] = fact.compute(cols, p.values, gameDay(new Date())) ?? 'No answer'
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
  <section v-if="pins.pins.length" aria-label="Pinned facts" class="grid grid-cols-2 gap-3">
    <article
      v-for="p in pins.pins"
      :key="pinKey(p)"
      class="paper rule-ink flex flex-col gap-1 border p-3"
    >
      <template v-for="fact in [FACTS.find((f) => f.id === p.id)!]" :key="fact.id">
        <h3 class="text-sm leading-tight font-semibold text-balance">
          <GlossText :text="fact.title" />
        </h3>
        <p class="ink-soft text-xs leading-snug text-pretty">
          <GlossText :text="fillQuestion(fact, p.values)" />
        </p>
        <p class="text-xl leading-tight font-semibold break-words tabular-nums">
          {{ answers[pinKey(p)] ?? 'Unavailable' }}
        </p>
        <button
          type="button"
          class="btn-line paper mt-1 self-end text-xs"
          :aria-label="`Unpin ${fact.title}`"
          @click="pins.toggle(p)"
        >
          Unpin
        </button>
      </template>
    </article>
  </section>
</template>
