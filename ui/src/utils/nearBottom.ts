import { nextTick, onBeforeUnmount, onMounted, type Ref, watch } from 'vue'

// How far below the screen the sentinel may sit and still count as reached, so the next chunk is
// already there when the thumb gets to the end.
const MARGIN = 400

export const isNearBottom = (top: number, viewport: number, margin = MARGIN) =>
  top - viewport <= margin

// Calls `onNear` while the sentinel is within reach of the screen: on scroll, on resize and whenever
// the sentinel appears. A scroll listener instead of IntersectionObserver, which never reported on
// Firefox mobile. Returns `check`; call it after a chunk lands, in case the sentinel is still near.
export function useNearBottom(sentinel: Ref<HTMLElement | null>, onNear: () => void) {
  const check = () => {
    const el = sentinel.value
    if (el && isNearBottom(el.getBoundingClientRect().top, window.innerHeight)) onNear()
  }
  watch(sentinel, () => nextTick(check))
  onMounted(() => {
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check, { passive: true })
    check()
  })
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', check)
    window.removeEventListener('resize', check)
  })
  return check
}
