import { classArt, corpArt, elementArt, bossArt } from '@/components/gear/art'
import { attrIcon } from '@/services/nikke/nikkeDatabase'
import { BOSSES } from '@/types/anomaly'
import { CLASS_TYPES, MANUFACTURERS } from '@/types/gear'
import { WEAKNESSES } from '@/types/soloRaid'

// The filter options that have an icon, keyed by what the option says. An unlisted option shows as
// text only. Values never overlap between groups, so the option text alone is enough.
const img = (path: string) => `${import.meta.env.BASE_URL}img/${path}.webp`
export type Art = { src: string; mono: boolean }
// `mono`: a white glyph that the sheet inverts on paper (the attribute icons). Element, boss and
// mold art are coloured and drawn as they are.
const mono = (src: string): Art => ({ src, mono: true })
const color = (src: string): Art => ({ src, mono: false })
const ART = new Map<string, Art>([
  ...MANUFACTURERS.map((m) => [m, mono(corpArt(m))] as const),
  ...CLASS_TYPES.map((c) => [c, mono(classArt(c))] as const),
  ...WEAKNESSES.map((w) => [w, color(elementArt(w))] as const),
  ...BOSSES.map((b) => [b, color(bossArt(b))] as const),
  ['Burst I', mono(attrIcon('burst', 'step1'))],
  ['Burst II', mono(attrIcon('burst', 'step2'))],
  ['Burst III', mono(attrIcon('burst', 'step3'))],
  ['Purple', color(img('items/molds/purple_mold'))],
  ['HQ', color(img('items/molds/yellow_mold'))],
  ...(['AR', 'SMG', 'SG', 'SR', 'RL', 'MG'] as const).map(
    (w) => [w, mono(attrIcon('weapon', w.toLowerCase()))] as const,
  ),
])
export const optionArt = (value: string) => ART.get(value) ?? null
// The facts spell "no filter" as an ordinary option ("any boss", "any non-Perfect mold"), so this
// is the one place that knows the spelling.
export const isAny = (value: string) => /^any\b/i.test(value)
