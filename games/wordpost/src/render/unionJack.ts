import * as P from "./palette";
import { Buf, type Ctx } from "./pix";

const BLUE = "#1f3a8a";
const WHITE = "#fbf6ec";
const RED = "#d02a3a";

/**
 * Full Union Jack sampled from the official 2:1 geometry:
 * St Andrew's white saltire, St Patrick's counterchanged red saltire
 * and St George's red cross with white fimbriation.
 */
export function unionJackBuf(w: number, h: number): Buf {
  const b = new Buf(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // flag space 60 x 30
      const fx = ((x + 0.5) / w) * 60;
      const fy = ((y + 0.5) / h) * 30;
      const dx = fx - 30;
      const dy = fy - 15;
      let c = BLUE;
      // perpendicular distance to the two diagonals
      const len = Math.hypot(2, 1);
      const d1 = (fx - 2 * fy) / len; // top-left to bottom-right
      const d2 = (60 - fx - 2 * fy) / len; // top-right to bottom-left
      const whiteHalf = Math.max(3, 30 / h);
      const redHalf = Math.max(1.2, 15 / h);
      if (Math.abs(d1) < whiteHalf || Math.abs(d2) < whiteHalf) c = WHITE;
      // counterchanged red saltire
      const left = dx < 0;
      const top = dy < 0;
      if (left === top) {
        // d1 diagonal
        const off = left ? d1 : -d1;
        if (off > -redHalf * 0.2 && off < redHalf * 1.6) c = RED;
      } else {
        const off = left ? -d2 : d2;
        if (off > -redHalf * 0.2 && off < redHalf * 1.6) c = RED;
      }
      const crossW = Math.max(3, 30 / h);
      const fimb = crossW + Math.max(2, 30 / h);
      if (Math.abs(dx) < fimb || Math.abs(dy) < fimb) c = WHITE;
      if (Math.abs(dx) < crossW || Math.abs(dy) < crossW) c = RED;
      b.set(x, y, c);
    }
  }
  return b;
}

const cache = new Map<string, HTMLCanvasElement>();
export function unionJack(w: number, h: number, border = true): HTMLCanvasElement {
  const key = `${w}x${h}${border}`;
  let img = cache.get(key);
  if (!img) {
    const f = unionJackBuf(w, h);
    if (border) {
      const b = new Buf(w + 2, h + 2);
      b.rect(0, 0, w + 2, h + 2, P.INK);
      b.stamp(f, 1, 1);
      img = b.canvas();
    } else img = f.canvas();
    cache.set(key, img);
  }
  return img;
}

export function drawWavingFlag(ctx: Ctx, x: number, y: number, w: number, h: number, t: number): void {
  const src = unionJack(w, h, true);
  for (let col = 0; col < src.width; col++) {
    const wave = Math.round(Math.sin(t * 5 - col * 0.35) * Math.min(1.5, col / 10));
    ctx.drawImage(src, col, 0, 1, src.height, Math.round(x) + col, Math.round(y) + wave, 1, src.height);
  }
}
