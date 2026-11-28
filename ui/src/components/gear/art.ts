import type { Boss } from '@/types/anomaly'
import type { ClassType, Manufacturer, Slot } from '@/types/gear'
import type { Weakness } from '@/types/soloRaid'

const img = (path: string) => `${import.meta.env.BASE_URL}img/${path}.webp`
const BOSS_FILE: Record<Boss, string> = {
  Kraken: 'ai_kraken',
  Ultra: 'ai_ultra',
  'Mirror Container': 'ai_mirror_container',
  Indivilia: 'ai_indivilia',
  Harvester: 'ai_harvester',
}

export const bossArt = (b: Boss) => img(`boss/${BOSS_FILE[b]}`)
export const classArt = (c: ClassType) => img(`icons/icn_class_${c.toLowerCase()}`)
export const corpArt = (m: Manufacturer) => img(`icons/icn_corp_${m.toLowerCase()}`)
export const elementArt = (w: Weakness) => img(`icons/icn_ele_${w.toLowerCase()}`)
export const gearArt = (c: ClassType, s: Slot) =>
  img(`items/gears/${c.toLowerCase()}_${s.toLowerCase()}`)
export const rockArt = img('items/currencies/custom_modules')
