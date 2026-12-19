// Shared by the template cut scripts and the case reader's tests.
import { inflateSync } from 'node:zlib'

import type { Pixels } from '../src/services/screenshot/pixels.ts'

// Minimal PNG decoder: 8-bit RGB or RGBA, not interlaced, which is what screenshots are.
export function decodePng(buf: Buffer): Pixels {
  let width = 0
  let height = 0
  let channels = 0
  const idat: Buffer[] = []
  for (let p = 8; p < buf.length;) {
    const len = buf.readUInt32BE(p)
    const type = buf.toString('ascii', p + 4, p + 8)
    const body = buf.subarray(p + 8, p + 8 + len)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      if (body[8] !== 8 || body[12] !== 0) throw new Error('only 8-bit, non-interlaced PNGs')
      channels = { 2: 3, 6: 4 }[body[9]] ?? 0
      if (!channels) throw new Error('only RGB or RGBA PNGs')
    }
    if (type === 'IDAT') idat.push(body)
    p += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * channels
  const px = new Uint8Array(stride * height)
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x]
      const a = x >= channels ? px[y * stride + x - channels] : 0
      const b = y ? px[(y - 1) * stride + x] : 0
      const c = x >= channels && y ? px[(y - 1) * stride + x - channels] : 0
      const pa = Math.abs(b - c)
      const pb = Math.abs(a - c)
      const pc = Math.abs(a + b - 2 * c)
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      px[y * stride + x] = (v + [0, a, b, (a + b) >> 1, paeth][f]) & 255
    }
  }
  const data = new Uint8Array(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    for (let k = 0; k < 3; k++) data[i * 4 + k] = px[i * channels + k]
    data[i * 4 + 3] = 255
  }
  return { width, height, data }
}
