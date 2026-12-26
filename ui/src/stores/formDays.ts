import { defineStore } from 'pinia'

// The day on which each form's date was last set, by default or by hand. The forms keep their input
// while their page is closed, so this is kept with them.
export const useFormDays = defineStore('formDays', {
  state: (): { setOn: Record<string, string> } => ({ setOn: {} }),
})
