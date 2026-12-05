<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

import BackToTop from '@/components/BackToTop.vue'

// The bottom sheet every Stats picker sits in, the same shell as the NIKKE picker: scrim, paper, a title row with room for actions, a body that scrolls on its own, and one Close at the foot.
defineProps<{ title: string; label?: string }>()
const emit = defineEmits<{ close: [] }>()

// Esc only fires from inside the dialog, so focus it on open and hand focus back on close. The page
// behind stops scrolling meanwhile.
// shortcut: no focus trap, Tab can leave the dialog; add one if keyboard use matters.
const dialog = ref<HTMLElement | null>(null)
const scroller = ref<HTMLElement | null>(null)
const opener = document.activeElement as HTMLElement | null
onMounted(() => {
  dialog.value?.focus()
  document.documentElement.style.overflow = 'hidden'
})
onBeforeUnmount(() => {
  document.documentElement.style.overflow = ''
  // A sheet that was replaced by the next one has already handed the focus on.
  const at = document.activeElement
  if (!at || at === document.body || dialog.value?.contains(at)) opener?.focus()
})
defineExpose({ dialog })
</script>

<template>
  <Teleport to="body">
    <div
      class="sheet-scrim bg-graphite/60 fixed inset-0 z-50 flex items-end"
      @click.self="emit('close')"
    >
      <div
        ref="dialog"
        tabindex="-1"
        role="dialog"
        aria-modal="true"
        :aria-label="label ?? title"
        class="sheet-panel paper ink relative mx-auto flex h-[88dvh] w-full max-w-xl flex-col rounded-t-[6px] shadow-[0_-8px_24px_rgb(0_0_0/0.3)] outline-none"
        @keydown.esc="emit('close')"
      >
        <div class="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
          <h3 class="font-shop text-xl">{{ title }}</h3>
          <div class="flex gap-3"><slot name="actions" /></div>
        </div>
        <div
          ref="scroller"
          class="rule flex min-h-0 grow flex-col gap-3 overflow-y-auto border-t p-4"
        >
          <slot />
        </div>
        <BackToTop :scroller="scroller" />
        <div class="rule border-t px-4 py-2">
          <button type="button" class="btn-save" @click="emit('close')">Close</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.sheet-scrim {
  animation: scrim-in 200ms ease-out;
}
.sheet-panel {
  animation: sheet-up 280ms cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes scrim-in {
  from {
    opacity: 0;
  }
}
@keyframes sheet-up {
  from {
    transform: translateY(100%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .sheet-scrim,
  .sheet-panel {
    animation: none;
  }
}
</style>
