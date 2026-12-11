import { nextTick, watch } from 'vue'
import type { ComponentPublicInstance, Ref } from 'vue'

// The last pick gets a moment to be seen before a card or sacrifice folds. One beat for both.
export const FOLD_DELAY_MS = 900
const EASE_MS = 240

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Eases the box's height whenever `trigger` changes, so a fold or a reveal never snaps the
// content below it up under the thumb. The DOM already holds the final layout; only the height
// is animated, from the old size to the new one.
export function useHeightEase(
  box: Ref<ComponentPublicInstance | HTMLElement | null>,
  trigger: () => unknown,
) {
  const el = () => {
    const b = box.value
    return b && '$el' in b ? (b.$el as HTMLElement) : b
  }
  let from = 0
  // `sync` reads the height before Vue patches the DOM.
  watch(trigger, () => (from = el()?.offsetHeight ?? 0), { flush: 'sync' })
  watch(trigger, async () => {
    const node = el()
    await nextTick()
    if (!node || calm() || !node.animate) return
    const to = node.offsetHeight
    if (!from || Math.abs(from - to) < 2) return
    node.style.overflow = 'clip'
    const run = node.animate(
      { height: [`${from}px`, `${to}px`] },
      { duration: EASE_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
    run.onfinish = run.oncancel = () => (node.style.overflow = '')
  })
}
