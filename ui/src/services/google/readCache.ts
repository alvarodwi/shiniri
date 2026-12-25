import { ref } from 'vue'

import { ttlOf } from '@/config/readTtl'
import { SheetsApiError } from '@/services/google/sheetsApi'
import type { SheetsApi, ValueRender } from '@/services/google/sheetsApi'

// A disposable read cache under the read-only pages (docs/decisions/0018). Never read by a writer.
export interface CacheEntry {
  key: string
  tab: string
  readAt: number
  data: string[][]
}

export interface CacheStore {
  get(key: string): Promise<CacheEntry | undefined>
  set(entry: CacheEntry): Promise<void>
  delete(key: string): Promise<void>
  list(): Promise<CacheEntry[]>
  clear(): Promise<void>
}

export function memoryStore(): CacheStore {
  const m = new Map<string, CacheEntry>()
  return {
    get: (k) => Promise.resolve(m.get(k)),
    set: (e) => Promise.resolve(void m.set(e.key, e)),
    delete: (k) => Promise.resolve(void m.delete(k)),
    list: () => Promise.resolve([...m.values()]),
    clear: () => Promise.resolve(m.clear()),
  }
}

export function idbStore(name = 'shiniri-read-cache'): CacheStore {
  let db: Promise<IDBDatabase> | undefined
  const open = () =>
    (db ??= new Promise((resolve, reject) => {
      const req = indexedDB.open(name, 1)
      req.onupgradeneeded = () => req.result.createObjectStore('reads', { keyPath: 'key' })
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error ?? new Error('Could not open the read cache'))
    }))
  const run = async <T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>) => {
    const tx = (await open()).transaction('reads', mode)
    const req = op(tx.objectStore('reads'))
    return new Promise<T>((resolve, reject) => {
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = tx.onabort = () =>
        reject(tx.error ?? new Error('Read cache transaction aborted'))
    })
  }
  return {
    get: (k) => run('readonly', (s) => s.get(k)),
    set: async (e) => void (await run('readwrite', (s) => s.put(e))),
    delete: async (k) => void (await run('readwrite', (s) => s.delete(k))),
    list: () => run('readonly', (s) => s.getAll()),
    clear: async () => void (await run('readwrite', (s) => s.clear())),
  }
}

// 'Tab'!A1:B2 or Tab!A:A -> Tab
export function tabOf(range: string): string {
  const m = /^(?:'((?:[^']|'')+)'|([^!]+))!/.exec(range)
  return m ? (m[1] ?? m[2]).replace(/''/g, "'") : range
}

export interface CachedTab {
  tab: string
  ranges: number
  readAt: number // oldest read of the tab
  expiresAt: number
}

export function createReadCache(
  inner: SheetsApi,
  store: CacheStore,
  version: string,
  now: () => number = Date.now,
) {
  // Set when a 429 was answered from an expired copy: how old that copy is.
  const staleReadAt = ref<number | null>(null)
  const prefix = `${version}|`
  const keyOf = (id: string, range: string, render: ValueRender) =>
    `${prefix}${id}|${render}|${range}`

  // The cache is best effort: a broken store means a plain read, never a failed one.
  const safe = async <T>(p: Promise<T>, fallback: T): Promise<T> => p.catch(() => fallback)

  // Old app versions' keys go on the first use.
  let purged: Promise<void> | undefined
  const purge = () =>
    (purged ??= safe(
      store
        .list()
        .then((all) =>
          Promise.all(all.filter((e) => !e.key.startsWith(prefix)).map((e) => store.delete(e.key))),
        )
        .then(() => {}),
      undefined,
    ))

  async function read(id: string, ranges: string[], render: ValueRender): Promise<string[][][]> {
    await purge()
    const unique = [...new Set(ranges)]
    const found = new Map<string, string[][]>()
    const old = new Map<string, CacheEntry>()
    for (const r of unique) {
      const e = await safe(store.get(keyOf(id, r, render)), undefined)
      if (!e) continue
      if (now() - e.readAt < ttlOf(e.tab)) found.set(r, e.data)
      else old.set(r, e)
    }
    const missing = unique.filter((r) => !found.has(r))
    if (missing.length) {
      try {
        const fresh = inner.batchGetValues
          ? await inner.batchGetValues(id, missing, render)
          : await Promise.all(missing.map((r) => inner.getValues(id, r, render)))
        staleReadAt.value = null
        for (const [i, r] of missing.entries()) {
          const data = fresh[i] ?? []
          found.set(r, data)
          await safe(
            store.set({ key: keyOf(id, r, render), tab: tabOf(r), readAt: now(), data }),
            undefined,
          )
        }
      } catch (e) {
        if (!(e instanceof SheetsApiError) || e.status !== 429 || !missing.every((r) => old.has(r)))
          throw e
        for (const r of missing) found.set(r, old.get(r)!.data)
        staleReadAt.value = Math.min(...missing.map((r) => old.get(r)!.readAt))
      }
    }
    return ranges.map((r) => found.get(r)!)
  }

  const api: SheetsApi = {
    getValues: async (id, range, render = 'FORMATTED_VALUE') =>
      (await read(id, [range], render))[0],
    batchGetValues: (id, ranges, render = 'FORMATTED_VALUE') => read(id, ranges, render),
    batchUpdateValues: (...a) => inner.batchUpdateValues(...a),
    ensureRows: (...a) => inner.ensureRows(...a),
  }

  async function dropTabs(tabs: string[]) {
    const set = new Set(tabs)
    const all = await safe(store.list(), [])
    await Promise.all(
      all.filter((e) => set.has(e.tab)).map((e) => safe(store.delete(e.key), undefined)),
    )
  }

  async function tabs(): Promise<CachedTab[]> {
    const byTab = new Map<string, CachedTab>()
    for (const e of await safe(store.list(), [])) {
      if (!e.key.startsWith(prefix)) continue
      const t = byTab.get(e.tab)
      if (t) {
        t.ranges++
        t.readAt = Math.min(t.readAt, e.readAt)
      } else byTab.set(e.tab, { tab: e.tab, ranges: 1, readAt: e.readAt, expiresAt: 0 })
    }
    for (const t of byTab.values()) t.expiresAt = t.readAt + ttlOf(t.tab)
    return [...byTab.values()].sort((a, b) => a.tab.localeCompare(b.tab))
  }

  return { api, staleReadAt, dropTabs, tabs, clear: () => safe(store.clear(), undefined) }
}

export type ReadCache = ReturnType<typeof createReadCache>
