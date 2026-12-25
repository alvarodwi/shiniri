import type { CURRENCY } from '@/services/outpost/outpost'
import type { Boss } from '@/types/anomaly'
import type { ClassType, Manufacturer, Slot } from '@/types/gear'
import type { Weakness } from '@/types/soloRaid'

const img = (path: string) => `${import.meta.env.BASE_URL}img/${path}.webp`
// bestiary image id (rid) of each boss's Anomaly property; files come from `tools/assets.py --only boss`
const BOSS_FILE: Record<Boss, string> = {
  Kraken: 'bbg004_dmtr',
  Ultra: 'bbg006',
  'Mirror Container': 'xba001',
  Indivilia: 'ebg003_anmi_intercept',
  Harvester: 'bbg001',
}

export const bossArt = (b: Boss) => img(`boss/${BOSS_FILE[b]}`)
// Raid bosses go by the rid bosses.json gives (see RaidBoss).
export const ridArt = (rid: string) => img(`boss/${rid}`)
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
export const currencyArt = (
  currency:
    | (typeof CURRENCY)[keyof typeof CURRENCY]
    | 'gems'
    | 'recruit_voucher'
    | 'adv_recruit_voucher'
    | 'gold_mileage'
    | 'silver_mileage',
) => img(`items/currencies/${currency}`)
export const challengerArt = img('items/cases/challenger_box')
// The investment funds: one box opens as a single resource, the other gives a box of each.
export const supplyArt = img('items/cases/cg_supply_box')
export const growthArt = img('items/cases/growth_set_box')
// The recycle room's coloured consoles; Personal has the plain one.
export const recycleArt = (label: string) =>
  img(`items/recycle/${label === 'Personal' ? 'recycle' : label.toLowerCase()}_console`)
// A mold or its shards by sheet type ("Elysion Perfect Mold", "HQ Mold"): the file is `[perfect_]<kind>_mold`.
export const moldArt = (type: string) => {
  const kind = type.replace(' Perfect', '').replace(' Mold', '').toLowerCase()
  return img(`items/molds/${type.includes('Perfect') ? 'perfect_' : ''}${kind}_mold`)
}
// Row art in the recap ledgers: `white` art is inked by GearGlyph, colour art gets a keyline.
export type Art = { src: string; white: boolean }
export const white = (src: string): Art => ({ src, white: true })
export const color = (src: string): Art => ({ src, white: false })
