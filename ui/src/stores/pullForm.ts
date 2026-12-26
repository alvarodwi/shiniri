import { OVERCORE_TAB } from '@/config/sheets'
import type { TabSpec } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readNikkes } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { checkOvercores } from '@/services/overcore/overcore'
import type { OvercoreSource } from '@/services/overcore/overcore'
import { writeTabsAtEnd } from '@/services/sheets/tabWriter'
import type { Cell } from '@/types/sheet'

// What every pull form's store has. `discard` resets the form, after a save too.
type PullForm = {
  nikkes: Nikke[]
  status: 'idle' | 'loading' | 'saving' | 'saved' | 'error'
  error: string | null
  // The last read failed, so reading again is the way on.
  reread: boolean
  lastSaved: string | null
  remark: string | null
  readonly canSave: boolean
  discard(): void
  load(api: SheetsApi): Promise<boolean>
}

// Reads the Nikkes, then whatever else the form needs. Runs on every visit to the page, so it must
// not undo a save in flight or a typed entry.
export async function loadForm(
  form: PullForm,
  api: SheetsApi,
  readRest?: () => Promise<void>,
): Promise<boolean> {
  if (form.status === 'saving') return false
  form.status = 'loading'
  form.error = null
  form.reread = false
  try {
    form.nikkes = await readNikkes(api)
    await readRest?.()
    form.status = 'idle'
    return true
  } catch (e) {
    form.nikkes = []
    form.status = 'error'
    form.reread = true
    form.error = (e as Error).message
    return false
  }
}

// Writes the rows and any Overcore rows in one batch, then clears and reloads the form.
export async function saveForm(
  form: PullForm,
  api: SheetsApi,
  s: {
    tab: TabSpec
    from: OvercoreSource
    detail?: string
    date: string
    names: string[]
    rows: Cell[][] | null
  },
): Promise<void> {
  if (!form.canSave || !s.rows) return
  form.status = 'saving'
  form.error = null
  form.reread = false
  form.lastSaved = null
  form.remark = null
  try {
    const oc = await checkOvercores(api, {
      from: s.from,
      detail: s.detail ?? '',
      date: s.date,
      names: s.names,
      nikkes: form.nikkes,
    })
    const { updatedRanges } = await writeTabsAtEnd(
      api,
      [
        { tab: s.tab, rows: s.rows },
        ...(oc.rows.length ? [{ tab: OVERCORE_TAB, rows: oc.rows }] : []),
      ],
      s.from,
    )
    form.remark = oc.remark
    // Clear the form before reloading, so a failed reload can't leave the rows to be saved twice.
    form.discard()
    form.lastSaved = updatedRanges[0]
    form.status = 'idle' // the write is done; let load run
    if (await form.load(api)) form.status = 'saved'
  } catch (e) {
    form.status = 'error'
    form.error = (e as Error).message
  }
}
