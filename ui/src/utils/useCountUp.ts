import { ref, watch } from 'vue'
import type { Ref } from 'vue'

// A headline figure that counts up from 0 when it changes; reduced motion shows it at once.
export function useCountUp(total: Ref<number>) {
  const shown = ref(0)
  let frame = 0
  watch(
    total,
    (to) => {
      // Or an earlier count, still running, would end on its own figure.
      cancelAnimationFrame(frame)
      if (matchMedia('(prefers-reduced-motion: reduce)').matches || !to)
        return void (shown.value = to)
      const t0 = performance.now()
      const tick = (t: number) => {
        // A frame's time can lie just before t0.
        const k = Math.min(Math.max((t - t0) / 700, 0), 1)
        shown.value = Math.round(to * (1 - (1 - k) ** 4))
        if (k < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    },
    { immediate: true },
  )
  return shown
}
