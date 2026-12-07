// The attribute icons come on canvases of different sizes with the glyph off-centre (the Missilis
// logo is a 42x99 sliver, the sniper icon is wider than the other weapons). To draw them evenly,
// find where the glyph really is once, then place it centred in a square box at a comparable size.
export type Glyph = { w: number; h: number; x0: number; y0: number; x1: number; y1: number }

// Percentages of the square box. Sized by the longer side, eased for thin glyphs so a sliver does
// not look as heavy as a round logo.
export function placement(g: Glyph, fill = 1) {
  const gw = g.x1 - g.x0
  const gh = g.y1 - g.y0
  const long = Math.max(gw, gh)
  const f = fill * (Math.min(gw, gh) / long) ** 0.3
  const wf = (g.w * f) / long
  const hf = (g.h * f) / long
  const pct = (n: number) => `${(n * 100).toFixed(2)}%`
  return {
    width: pct(wf),
    height: pct(hf),
    left: pct(0.5 - ((g.x0 + g.x1) / 2 / g.w) * wf),
    top: pct(0.5 - ((g.y0 + g.y1) / 2 / g.h) * hf),
  }
}

const cache = new Map<string, Promise<Glyph | null>>()

// Null when the image fails to load or the canvas is blocked: the caller falls back to `contain`.
export function measureIcon(src: string): Promise<Glyph | null> {
  let hit = cache.get(src)
  if (!hit) {
    hit = new Promise((resolve) => {
      const img = new Image()
      img.onerror = () => resolve(null)
      img.onload = () => {
        try {
          const { naturalWidth: w, naturalHeight: h } = img
          const g = Object.assign(document.createElement('canvas'), { width: w, height: h })
          const ctx = g.getContext('2d', { willReadFrequently: true })
          if (!ctx) return resolve(null)
          ctx.drawImage(img, 0, 0)
          const px = ctx.getImageData(0, 0, w, h).data
          let x0 = w
          let y0 = h
          let x1 = 0
          let y1 = 0
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              if (px[(y * w + x) * 4 + 3]! > 20) {
                x0 = Math.min(x0, x)
                x1 = Math.max(x1, x + 1)
                y0 = Math.min(y0, y)
                y1 = Math.max(y1, y + 1)
              }
            }
          }
          resolve(x1 > x0 && y1 > y0 ? { w, h, x0, y0, x1, y1 } : null)
        } catch {
          resolve(null)
        }
      }
      img.src = src
    })
    cache.set(src, hit)
  }
  return hit
}
