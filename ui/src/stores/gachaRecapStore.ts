import { defineStore } from 'pinia'
import { ref } from 'vue'

import type { Costume } from '@/services/costume/costumeDatabase'
import { readCostumes } from '@/services/costume/costumeDatabase'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { nikkeIcon, readNikkes } from '@/services/nikke/nikkeDatabase'
import { GACHA_RECAP_READS, gachaRecap } from '@/services/recap/gachaRecap'
import type { GachaRecap } from '@/services/recap/gachaRecap'
import { cachedSheetsApi } from '@/stores/authStore'
import { useStatsStore } from '@/stores/statsStore'

export type GachaRecapState =
  | { status: 'loading' }
  | { status: 'ready'; recap: GachaRecap; artMissing: boolean; icons: Record<string, string> }
  | { status: 'error'; error: string }

// The Gacha Recap page. Core tabs go through the Facts loader (shared cache); CostumeDatabase and
// the Nikke database are optional, so a failed read there only drops the art.
export const useGachaRecapStore = defineStore('gachaRecap', () => {
  const stats = useStatsStore()
  const state = ref<GachaRecapState>({ status: 'loading' })

  async function load(api: SheetsApi = cachedSheetsApi) {
    state.value = { status: 'loading' }
    stats.startVisit()
    try {
      const cols = await stats.load(api, { reads: GACHA_RECAP_READS })
      const [costumes, nikkes] = await Promise.allSettled([readCostumes(api), readNikkes(api)])
      const icons: Record<string, string> = {}
      if (nikkes.status === 'fulfilled')
        for (const n of nikkes.value) {
          const src = nikkeIcon(n.resourceId)
          if (src) icons[n.name] = src
        }
      const list: Costume[] | null = costumes.status === 'fulfilled' ? costumes.value : null
      state.value = {
        status: 'ready',
        recap: gachaRecap(cols, list),
        artMissing: list === null,
        icons,
      }
    } catch (e) {
      state.value = { status: 'error', error: e instanceof Error ? e.message : String(e) }
    }
  }

  return { state, load }
})
