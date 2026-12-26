// The date fills itself in and follows the game day (DayNote.vue), so it alone never counts as unsaved input.
export function isEntryDirty(entry: object, fresh: object): boolean {
  return JSON.stringify({ ...entry, date: '' }) !== JSON.stringify({ ...fresh, date: '' })
}
