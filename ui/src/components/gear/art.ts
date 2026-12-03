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
// Full-colour crates, one per resource: each is opened separately (see the Outpost page).
const CASE_FILE = { credits: 'credit', battleData: 'battle_data', coreDust: 'core_dust' } as const
export const caseArt = (r: keyof typeof CASE_FILE) => img(`items/cases/${CASE_FILE[r]}_case`)
// The currency a box pays out, for amounts: the crates above are the boxes themselves.
const CURRENCY_FILE = {
  credits: 'credits',
  battleData: 'battle_data',
  coreDust: 'core_dust',
} as const
export const currencyArt = (r: keyof typeof CURRENCY_FILE) =>
  img(`items/currencies/${CURRENCY_FILE[r]}`)
export const challengerArt = img('items/cases/challenger_box')
// The investment funds: one box opens as a single resource, the other gives a box of each.
export const supplyArt = img('items/cases/cg_supply_box')
export const growthArt = img('items/cases/growth_set_box')
