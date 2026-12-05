// Fixed tilts and offsets for stickers and notes (DESIGN.md, Sticker). They come from these lists by
// index, never from Math.random, so a page looks the same on every visit.
const STICKER = [
  { tilt: -14, dx: -6, dy: 0 },
  { tilt: 9, dx: 4, dy: -4 },
  { tilt: -4, dx: 0, dy: 3 },
  { tilt: 17, dx: 5, dy: 0 },
  { tilt: -10, dx: 3, dy: -6 },
  { tilt: 6, dx: -4, dy: 2 },
  { tilt: -19, dx: 2, dy: -3 },
  { tilt: 12, dx: -3, dy: 4 },
] as const

// Notes holding controls stay within ±1° (The Upright Control Rule).
const NOTE = [-0.8, 0.6, -0.5, 0.9, -1] as const

export const stickerStyle = (i: number): Record<string, string> => {
  const s = STICKER[((i % STICKER.length) + STICKER.length) % STICKER.length]!
  return { '--tilt': `${s.tilt}deg`, '--dx': `${s.dx}px`, '--dy': `${s.dy}px` }
}

export const noteTilt = (i: number): number =>
  NOTE[((i % NOTE.length) + NOTE.length) % NOTE.length]!

export const NOTE_COLORS = ['yellow', 'pink', 'mint', 'blue', 'apricot'] as const
export type NoteColor = (typeof NOTE_COLORS)[number]
