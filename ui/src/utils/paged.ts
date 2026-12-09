import { nextTick, ref, watch, type Ref, type WatchSource } from 'vue'

import { useNearBottom } from '@/utils/nearBottom'

// Batched display of a long list: `visible` grows by one batch each time `sentinel` (an empty
// element after the list) comes near the screen, and falls back to one batch when a `reset`
// source changes (a new search or filter).
export function usePaged(
  sentinel: Ref<HTMLElement | null>,
  total: () => number,
  reset: WatchSource | WatchSource[],
  batch = 24,
) {
  const visible = ref(batch)
  watch(Array.isArray(reset) ? reset : [reset], () => (visible.value = batch))
  const check = useNearBottom(sentinel, () => {
    if (visible.value >= total()) return
    visible.value += batch
    nextTick(check)
  })
  return visible
}
