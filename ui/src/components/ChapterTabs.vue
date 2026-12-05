<script setup lang="ts">
// The sub-pages of one page as a contents line (DESIGN.md, Chapter tabs): bare chapter names,
// centred, wrapping onto centred lines when there are many; the open one is in full ink with a
// pencil underline. Tabs, not a TapGroup: they switch what the page shows. The parent owns the
// state and may refuse a pick (unsaved input); panels take the id `${id}-panel-${value}`.
const props = defineProps<{
  options: readonly { value: string; label: string }[]
  selected: string
  label: string
  id: string
}>()
const emit = defineEmits<{ pick: [value: string] }>()

const tabId = (v: string) => `${props.id}-tab-${v}`

// Arrows step round the line, Home and End jump to its ends; the step also picks (automatic tabs).
function onKey(e: KeyboardEvent) {
  const i = props.options.findIndex((o) => o.value === props.selected)
  const n = props.options.length
  const to = {
    ArrowRight: (i + 1) % n,
    ArrowLeft: (i - 1 + n) % n,
    Home: 0,
    End: n - 1,
  }[e.key]
  if (to === undefined) return
  e.preventDefault()
  const v = props.options[to]!.value
  emit('pick', v)
  document.getElementById(tabId(v))?.focus()
}
</script>

<template>
  <div
    role="tablist"
    :aria-label="label"
    class="flex flex-wrap justify-center gap-x-4 pt-2"
    @keydown="onKey"
  >
    <button
      v-for="o in options"
      :id="tabId(o.value)"
      :key="o.value"
      type="button"
      role="tab"
      class="chapter-tab focus"
      :aria-selected="o.value === selected"
      :aria-controls="o.value === selected ? `${id}-panel-${o.value}` : undefined"
      :tabindex="o.value === selected ? 0 : -1"
      @click="emit('pick', o.value)"
    >
      {{ o.label }}
      <svg
        v-if="o.value === selected"
        class="tap-mark chapter-mark"
        viewBox="0 0 100 8"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M3 5 C18 3 38 6 58 4.5 C74 3.5 88 5.5 97 3" />
      </svg>
    </button>
  </div>
</template>
