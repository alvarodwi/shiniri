<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'

// Appears once the list has scrolled a screen or so. Scrolls the page, or `scroller` when a panel
// scrolls on its own (then it sits inside that panel, which must be positioned).
const props = defineProps<{ scroller?: HTMLElement | null }>()

const show = ref(false)
let target: HTMLElement | Window | null = null
const top = () => (props.scroller ? props.scroller.scrollTop : window.scrollY)
const update = () => (show.value = top() > 600)

watch(
  () => props.scroller,
  (el) => {
    target?.removeEventListener('scroll', update)
    target = el ?? window
    target.addEventListener('scroll', update, { passive: true })
    update()
  },
  { immediate: true },
)
onBeforeUnmount(() => target?.removeEventListener('scroll', update))

function toTop() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const opts: ScrollToOptions = { top: 0, behavior: reduced ? 'auto' : 'smooth' }
  ;(props.scroller ?? window).scrollTo(opts)
}
</script>

<template>
  <button
    v-if="show"
    type="button"
    class="btn-tape focus z-20"
    :class="
      scroller
        ? '!absolute right-4 bottom-20'
        : '!fixed right-[max(1rem,calc(50%_-_17rem))] bottom-4'
    "
    @click="toTop"
  >
    <span class="tape-emoji" aria-hidden="true">⬆️</span>
    Top
  </button>
</template>
