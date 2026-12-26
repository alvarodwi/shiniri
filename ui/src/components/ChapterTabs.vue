<script setup lang="ts">
// The sub-pages of one page as a contents line (DESIGN.md, Chapter tabs): bare chapter names,
// centred, the open one in full ink with a pencil underline. When they don't fit on one line they
// split evenly over two (six go 3 + 3, not 5 + 1). Tabs, not a TapGroup: they switch what the page
// shows. The parent owns the state and may refuse a pick (unsaved input); panels take the id
// `${id}-panel-${value}`.
import { useResizeObserver } from '@vueuse/core'
import { nextTick, ref } from 'vue'

const props = defineProps<{
  options: readonly { value: string; label: string; dirty?: boolean }[]
  selected: string
  label: string
  id: string
}>()
const emit = defineEmits<{ pick: [value: string] }>()

const tabId = (v: string) => `${props.id}-tab-${v}`

// Measured, not `text-wrap: balance`, which some phone browsers ignore. Tab widths don't change
// with the break, so the sum says whether one line fits.
// shortcut: two lines at most, fine below ~10 tabs; add rows if a page ever has more.
const line = ref<HTMLElement>()
const split = ref(false)
useResizeObserver(line, () => {
  const el = line.value!
  const tabs = [...el.querySelectorAll<HTMLElement>('.chapter-tab')]
  const width = tabs.reduce((sum, t) => sum + t.offsetWidth + 16, 0) // 16: the tab's margins
  split.value = width > el.clientWidth
})

// Arrows step round the line, Home and End jump to its ends; the step also picks (automatic tabs).
async function onKey(e: KeyboardEvent) {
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
  emit('pick', props.options[to].value)
  // The parent may have refused, so the focus goes to the tab that is open now.
  await nextTick()
  document.getElementById(tabId(props.selected))?.focus()
}
</script>

<template>
  <div ref="line" role="tablist" :aria-label="label" class="chapter-line pt-2" @keydown="onKey">
    <template v-for="(o, i) in options" :key="o.value">
      <br v-if="split && i === Math.ceil(options.length / 2)" />
      <button
        :id="tabId(o.value)"
        type="button"
        role="tab"
        class="chapter-tab focus"
        :aria-selected="o.value === selected"
        :aria-controls="o.value === selected ? `${id}-panel-${o.value}` : undefined"
        :tabindex="o.value === selected ? 0 : -1"
        @click="emit('pick', o.value)"
      >
        {{ o.label }}
        <!-- Unsaved input waits on this tab. -->
        <template v-if="o.dirty"
          ><span aria-hidden="true">•</span><span class="sr-only"> (unsaved)</span></template
        >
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
    </template>
  </div>
</template>
