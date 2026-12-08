<script setup lang="ts">
import { computed, ref } from 'vue'

import { annotate, define } from '@/services/glossary/glossary'

// Text whose game terms are underlined: hover gives the glossary line. Unless `hover` is set,
// a tap also opens it below, for phones.
const props = defineProps<{ text: string; hover?: boolean }>()
const segments = computed(() => annotate(props.text))
const open = ref('')
const toggle = (t: string) => (open.value = open.value === t ? '' : t)
</script>

<template>
  <span>
    <template v-for="(s, i) in segments" :key="i">
      <span
        v-if="s.term && hover"
        class="cursor-help underline decoration-dotted underline-offset-4"
        :title="define(s.term)"
        >{{ s.text }}</span
      >
      <button
        v-else-if="s.term"
        type="button"
        class="focus cursor-help text-[length:inherit] tracking-[inherit] [text-transform:inherit] underline decoration-dotted underline-offset-4"
        :class="open === s.term ? 'decoration-solid' : ''"
        :title="define(s.term)"
        :aria-expanded="open === s.term"
        @click="toggle(s.term)"
      >
        {{ s.text }}
      </button>
      <template v-else>{{ s.text }}</template>
    </template>
    <span
      v-if="open && !hover"
      role="note"
      class="rule mt-2 block w-64 max-w-[calc(100vw-5rem)] border px-3 py-2 text-left text-sm leading-snug font-normal tracking-normal text-pretty break-words whitespace-normal normal-case not-italic"
    >
      <b class="ink capitalize">{{ open }}.</b> {{ define(open) }}
    </span>
  </span>
</template>
