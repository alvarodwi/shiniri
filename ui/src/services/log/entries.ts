import type { AuditEntry } from '@/stores/logStore'

// Forms each sheet's writers log, in the order the filter shows them. A form seen in the audit tab
// but missing here still gets a chip, at the end.
export const FORMS: Record<string, string[]> = {
  Journal: ['Anomaly', 'Gear', 'Level', 'SoloRaid'],
  Gacha: ['Social', 'Event', 'Ordinary', 'Mold', 'Exchange', 'Extra', 'Spending'],
}

export const formsOf = (sheet: string, entries: AuditEntry[]) => {
  const known = FORMS[sheet] ?? []
  return [...known, ...new Set(entries.map((e) => e.form).filter((f) => f && !known.includes(f)))]
}
