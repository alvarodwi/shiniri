<script setup lang="ts">
// The joke line shown after a save that produced an Overcore row, pencilled in the margin on a blue
// note (DESIGN.md, the Pencil Rule).
import { computed } from 'vue'

import StickyNote from '@/components/StickyNote.vue'

const props = defineProps<{ text: string }>()
const base = import.meta.env.BASE_URL
// "Body Labels" gets its in-game icon after it; the text itself is unchanged.
const parts = computed(() => props.text.split(/(Body Labels)/))
</script>

<template>
  <StickyNote color="blue" :index="1" remark role="status" class="stick-on font-hand self-start">
    <p class="pt-1 text-sm">Overcore</p>
    <p class="text-lg leading-snug">
      <template v-for="(p, i) in parts" :key="i"
        >{{ p
        }}<img
          v-if="p === 'Body Labels'"
          :src="`${base}img/items/currencies/body_label.webp`"
          alt=""
          class="sticker-sm inline size-6 align-text-bottom"
      /></template>
    </p>
  </StickyNote>
</template>
