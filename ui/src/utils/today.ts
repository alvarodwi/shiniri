import { useDocumentVisibility, useIntervalFn } from '@vueuse/core'
import { ref, watch } from 'vue'

import { gameDay } from '@/utils/gameDay'

// The game day, or another kind of day, for a page that can stay open past the reset. It is read again
// every minute, and at once when the page comes back into view.
export function useToday(day: () => string = gameDay) {
  const today = ref(day())
  const read = () => void (today.value = day())
  useIntervalFn(read, 60_000)
  watch(useDocumentVisibility(), (v) => v === 'visible' && read())
  return today
}
