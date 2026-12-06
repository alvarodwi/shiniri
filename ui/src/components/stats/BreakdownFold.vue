<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import type { Breakdown } from '@/services/stats/facts'

const props = defineProps<{ breakdown: Breakdown; open?: boolean }>()

const SHOWN = 10
const isOpen = ref(props.open ?? false)
// A pin's link marks the card once it has loaded.
watch(
  () => props.open,
  (open) => open && (isOpen.value = true),
)
// Sections that show every line instead of the first ten.
const expanded = ref(new Set<string>())

const sections = computed(() =>
  [
    { id: 'tied', title: 'Tied', lines: props.breakdown.tied },
    { id: 'rows', title: 'Rows', lines: props.breakdown.rows },
  ].filter((s) => s.lines.length),
)
const shown = (s: { id: string; lines: string[] }) =>
  expanded.value.has(s.id) ? s.lines : s.lines.slice(0, SHOWN)
</script>

<template>
  <div v-if="sections.length" class="flex flex-col gap-2">
    <button
      type="button"
      class="focus press self-start text-sm font-semibold underline underline-offset-4"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen"
    >
      {{ isOpen ? 'Hide the rows' : 'Show the rows ✏️' }}
    </button>
    <div v-if="isOpen" class="flex max-h-[50vh] flex-col gap-3 overflow-y-auto pr-1">
      <section v-for="s in sections" :key="s.id" class="flex flex-col gap-1">
        <h4 class="running-head">{{ s.title }} ({{ s.lines.length }})</h4>
        <ol class="flex flex-col gap-0.5 text-sm leading-snug tabular-nums">
          <li v-for="(line, i) in shown(s)" :key="i" class="break-words">
            {{ line
            }}<span v-if="s.id === 'tied' && i === 0" class="ml-1 italic">(the answer)</span>
          </li>
        </ol>
        <button
          v-if="s.lines.length > SHOWN && !expanded.has(s.id)"
          type="button"
          class="focus press self-start text-sm italic underline underline-offset-4"
          @click="expanded = new Set([...expanded, s.id])"
        >
          Show all {{ s.lines.length }}
        </button>
      </section>
    </div>
  </div>
</template>
