import type { SheetsApi } from '@/services/google/sheetsApi'
import { columnLetter } from '@/services/sheets/tabWriter'
import type { Columns, Fact } from '@/services/stats/facts'

const quoteTab = (tab: string) => `'${tab.replace(/'/g, "''")}'`

// In-memory only, per loader: one read per tab header row and per column. A failed read is
// evicted so a retry refetches. Everything a fact needs from one spreadsheet goes in two requests
// (the header rows, then the columns), because Sheets limits reads per minute.
export function createLoader() {
  const cache = new Map<string, Promise<unknown[][]>>()

  // One batchGet for the ranges not cached yet; every range resolves from its own slot.
  function readAll(api: SheetsApi, id: string, ranges: string[]) {
    const missing = [...new Set(ranges)].filter((r) => !cache.has(`${id}!${r}`))
    if (missing.length) {
      const batch = api.batchGetValues
        ? api.batchGetValues(id, missing, 'UNFORMATTED_VALUE')
        : Promise.all(missing.map((r) => api.getValues(id, r, 'UNFORMATTED_VALUE')))
      missing.forEach((range, i) => {
        const key = `${id}!${range}`
        const hit = batch.then((all) => all[i] ?? [])
        cache.set(key, hit)
        hit.catch(() => cache.delete(key))
      })
    }
    return Promise.all(ranges.map((r) => cache.get(`${id}!${r}`)!))
  }

  return async function load(api: SheetsApi, fact: Pick<Fact, 'reads'>): Promise<Columns> {
    const out: Columns = {}
    const sheets = new Map<string, Fact['reads']>()
    for (const r of fact.reads)
      sheets.set(r.tab.spreadsheetId, [...(sheets.get(r.tab.spreadsheetId) ?? []), r])
    for (const [id, reads] of sheets) {
      const headers = await readAll(
        api,
        id,
        reads.map(({ tab }) => `${quoteTab(tab.tab)}!1:1`),
      )
      const wanted = reads.flatMap(({ tab, columns }, r) => {
        const [header = []] = headers[r]
        return columns.map((name) => {
          const i = header.indexOf(name)
          if (i < 0) throw new Error(`Tab ${tab.tab} has no header "${name}".`)
          const letter = columnLetter(i + 1)
          return { tab: tab.tab, name, range: `${quoteTab(tab.tab)}!${letter}:${letter}` }
        })
      })
      const values = await readAll(
        api,
        id,
        wanted.map((w) => w.range),
      )
      wanted.forEach(({ tab, name }, i) => {
        out[tab] = { ...out[tab], [name]: values[i].slice(1).map((r) => r[0] ?? '') }
      })
    }
    return out
  }
}
