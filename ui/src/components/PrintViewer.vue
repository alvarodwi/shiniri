<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import { ref } from 'vue'

// The viewer shell shared by the Costumes and Database pages and the Anomaly screenshot reader: a native modal dialog (focus trap,
// Esc, inert page) over a sepia backdrop. A tap beside the content closes it; arrow keys and a
// horizontal swipe emit `step` so a page can move to the next print. Mark the content `.viewer-print`
// to give it the lift-in animation; `.viewer-keep` keeps taps on it from closing the dialog, and
// `.viewer-scroll` keeps a swipe on it from stepping.
defineProps<{ label: string }>()
const emit = defineEmits<{ close: []; step: [by: number] }>()

const dialog = ref<HTMLDialogElement | null>(null)
defineExpose({
  open: () => dialog.value?.showModal(),
  close: () => dialog.value?.close(),
})

function backdropClick(e: MouseEvent) {
  if (!(e.target as HTMLElement).closest('.viewer-keep')) dialog.value?.close()
}
// On the window: the focus falls to the page when the focused button turns inert or disabled.
useEventListener(window, 'keydown', (e) => {
  if (!dialog.value?.open) return
  if (e.key === 'ArrowLeft') emit('step', -1)
  if (e.key === 'ArrowRight') emit('step', 1)
})
let swipeX: number | null = null
function swipeStart(e: TouchEvent) {
  swipeX = (e.target as HTMLElement).closest('.viewer-scroll') ? null : e.touches[0].clientX
}
function swipeEnd(e: TouchEvent) {
  if (swipeX === null) return
  const dx = e.changedTouches[0].clientX - swipeX
  if (Math.abs(dx) > 60) emit('step', dx < 0 ? 1 : -1)
}
</script>

<template>
  <dialog
    ref="dialog"
    class="viewer m-auto w-full max-w-sm p-4"
    :aria-label="label"
    @close="emit('close')"
    @click="backdropClick"
    @touchstart.passive="swipeStart"
    @touchend.passive="swipeEnd"
  >
    <slot />
  </dialog>
</template>

<style scoped>
.viewer {
  max-height: 100dvh;
  /* The print plus the note can outgrow a short phone; scroll instead of clipping. */
  overflow-y: auto;
  overflow-x: clip;
  border: 0;
  outline: none;
  background: none;
  color: inherit;
}
.viewer::backdrop {
  background: color-mix(in srgb, var(--sepia) 80%, transparent);
}
/* The one moment: the print is lifted off the page and laid down at its tilt. */
.viewer[open] :global(.viewer-print) {
  animation: lift 360ms cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes lift {
  from {
    opacity: 0;
    transform: translateY(18px) scale(0.92) rotate(0deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .viewer[open] :global(.viewer-print) {
    animation: none;
  }
}
</style>
