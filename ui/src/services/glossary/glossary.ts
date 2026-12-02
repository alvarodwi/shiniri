import raw from '../../../../GLOSSARY.md?raw'

export type Segment = { text: string; term?: string }

// Everyday words that GLOSSARY.md also defines; underlining them would mark every sentence.
const COMMON = new Set(['pull', 'open', 'run', 'box', 'target', 'purchase', 'trait'])
// Sections about the app itself, not the game.
const APP = new Set(['Facts', 'Report', 'Progress'])

const plain = (s: string) => s.replace(/[*`_]/g, '')

// "**Term**:\nDefinition" entries, the _Avoid_ lines dropped.
function parse(md: string) {
  const defs = new Map<string, string>()
  let section = ''
  for (const block of md.split(/\n\s*\n/)) {
    const heading = /^## (.+)/m.exec(block)
    if (heading) section = heading[1]
    const m = /^\*\*(.+?)\*\*:\n([^\n]+)/m.exec(block)
    if (!m || APP.has(section) || COMMON.has(m[1].toLowerCase())) continue
    defs.set(m[1].toLowerCase(), plain(m[2]).trim())
  }
  return defs
}

const defs = parse(raw)
// Longest first, so "hard mode" wins over "mode"; an optional s or es covers plurals.
const pattern = new RegExp(
  `\\b(${[...defs.keys()]
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'))
    .join('|')})(?:e?s)?\\b`,
  'gi',
)

export const define = (term: string) => defs.get(term.toLowerCase())

// Splits text so each glossary term is marked the first time it appears.
export function annotate(text: string): Segment[] {
  const out: Segment[] = []
  const seen = new Set<string>()
  let last = 0
  for (const m of text.matchAll(pattern)) {
    const key = m[1].toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    if (m.index > last) out.push({ text: text.slice(last, m.index) })
    out.push({ text: m[0], term: key })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last) })
  return out
}
