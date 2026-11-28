export const GEMS_PER_PULL = 300

export type Currency = { gems: string; tix: string }

// A blank currency counts as 0, so filling just gems or just tix is enough; both blank gives 0 pulls.
const amount = (s: string): number | null =>
  s.trim() === '' ? 0 : /^\d+$/.test(s.trim()) ? Number(s) : null

// Pulls entered as one number, split across currencies: tix cover pulls first (capped at the total),
// gems pay for the rest at GEMS_PER_PULL each. Blank pulls blank both.
export function splitPulls(times: string, tix: string): Currency {
  const t = amount(times)
  if (!t) return t === 0 && times.trim() ? { gems: '0', tix: '0' } : { gems: '', tix: '' }
  const x = Math.min(amount(tix) ?? 0, t)
  return { gems: String((t - x) * GEMS_PER_PULL), tix: String(x) }
}

// The amounts and the pull count (what the sheet's own formula gives: 300 gems = 1 voucher = 1 pull),
// or null while an amount is invalid, gems isn't a whole number of vouchers, or it's under 1 pull.
export function pulls(c: Currency): { gems: number; tix: number; times: number } | null {
  const gems = amount(c.gems)
  const tix = amount(c.tix)
  if (gems === null || tix === null || gems % GEMS_PER_PULL !== 0) return null
  const times = tix + gems / GEMS_PER_PULL
  return times < 1 ? null : { gems, tix, times }
}
