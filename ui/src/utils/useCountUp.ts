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
        const k = Math.min((t - t0) / 700, 1)
        shown.value = Math.round(to * (1 - (1 - k) ** 4))
        if (k < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    },
    { immediate: true },
  )
  return shown
}
