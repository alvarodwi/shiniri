<script setup lang="ts">
// The ‹ Season N › header of the raid pages: steps through `seasons` (oldest first). `label` renames it (Year).
const props = withDefaults(defineProps<{ seasons: number[]; season: number; label?: string }>(), {
  label: 'Season',
})
const emit = defineEmits<{ pick: [season: number] }>()

const step = (by: number) => {
  const next = props.seasons[props.seasons.indexOf(props.season) + by]
  if (next !== undefined) emit('pick', next)
}
</script>

<template>
  <div role="group" class="flex items-center justify-between" :aria-label="label">
    <button
      type="button"
      class="focus press grid size-11 place-items-center disabled:opacity-35"
      :aria-label="`Previous ${label.toLowerCase()}`"
      :disabled="seasons.indexOf(season) <= 0"
      @click="step(-1)"
    >
      <span class="i-ph-caret-left-bold" aria-hidden="true" />
    </button>
    <div class="season" aria-live="polite">
      <b>{{ label }} {{ season }}</b>
      <slot />
    </div>
    <button
      type="button"
      class="focus press grid size-11 place-items-center disabled:opacity-35"
      :aria-label="`Next ${label.toLowerCase()}`"
      :disabled="seasons.indexOf(season) === seasons.length - 1"
      @click="step(1)"
    >
      <span class="i-ph-caret-right-bold" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.season {
  display: flex;
  flex-direction: column;
  align-items: center;
  color: var(--pencil);
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums lining-nums;
}
.season b {
  color: var(--ink);
  font-family: 'Zen Old Mincho', Literata, serif;
  font-size: 1.6rem;
  font-weight: 600;
}
</style>
