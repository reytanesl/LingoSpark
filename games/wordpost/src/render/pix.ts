export type Ctx = CanvasRenderingContext2D;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext("2d");
  if (ctx) ctx.imageSmoothingEnabled = false;
  return c;
}

export function ctx2d(c: HTMLCanvasElement): Ctx {
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Brak kontekstu 2D");
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function px(ctx: Ctx, x: number, y: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

export function frame(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  rect(ctx, x, y, w, 1, color);
  rect(ctx, x, y + h - 1, w, 1, color);
  rect(ctx, x, y, 1, h, color);
  rect(ctx, x + w - 1, y, 1, h, color);
}

export function blit(ctx: Ctx, img: HTMLCanvasElement, x: number, y: number, flip = false): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (!flip) {
    ctx.drawImage(img, ix, iy);
    return;
  }
  ctx.save();
  ctx.translate(ix + img.width, iy);
  ctx.scale(-1, 1);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

export function blitScaled(ctx: Ctx, img: HTMLCanvasElement, x: number, y: number, s: number): void {
  ctx.drawImage(img, Math.round(x), Math.round(y), img.width * s, img.height * s);
}

export function hash2(x: number, y: number, seed = 0): number {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const colorCache = new Map<string, number>();

export function rgb(hex: string): number {
  const hit = colorCache.get(hex);
  if (hit !== undefined) return hit;
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const v = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  colorCache.set(hex, v);
  return v;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function bayer(x: number, y: number): number {
  return (BAYER[((y & 3) << 2) | (x & 3)] ?? 0) / 16;
}

/** Offscreen pixel buffer used to bake every sprite and background layer. */
export class Buf {
  readonly w: number;
  readonly h: number;
  readonly data: Uint32Array;

  constructor(w: number, h: number) {
    this.w = Math.max(1, Math.round(w));
    this.h = Math.max(1, Math.round(h));
    this.data = new Uint32Array(this.w * this.h);
  }

  get(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.data[y * this.w + x] ?? 0;
  }

  set(x: number, y: number, c: string | number): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    this.data[iy * this.w + ix] = typeof c === "number" ? c : rgb(c);
  }

  clear(x: number, y: number, w = 1, h = 1): void {
    this.rect(x, y, w, h, 0);
  }

  rect(x: number, y: number, w: number, h: number, c: string | number): void {
    const v = typeof c === "number" ? c : rgb(c);
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.w, Math.round(x + w));
    const y1 = Math.min(this.h, Math.round(y + h));
    for (let yy = y0; yy < y1; yy++) {
      const row = yy * this.w;
      for (let xx = x0; xx < x1; xx++) this.data[row + xx] = v;
    }
  }

  box(x: number, y: number, w: number, h: number, c: string): void {
    this.rect(x, y, w, 1, c);
    this.rect(x, y + h - 1, w, 1, c);
    this.rect(x, y, 1, h, c);
    this.rect(x + w - 1, y, 1, h, c);
  }

  /** Filled rectangle with a dark outline and a light top/left bevel. */
  bevel(x: number, y: number, w: number, h: number, fill: string, light: string, dark: string, edge: string): void {
    this.rect(x, y, w, h, edge);
    this.rect(x + 1, y + 1, w - 2, h - 2, fill);
    this.rect(x + 1, y + 1, w - 2, 1, light);
    this.rect(x + 1, y + h - 2, w - 2, 1, dark);
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: string | number): void {
    const v = typeof c === "number" ? c : rgb(c);
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, v);
      }
    }
  }

  circle(cx: number, cy: number, r: number, c: string | number): void {
    this.ellipse(cx, cy, r, r, c);
  }

  ring(cx: number, cy: number, r: number, t: number, c: string): void {
    const v = rgb(c);
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= r && d > r - t) this.set(x, y, v);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: string, t = 1): void {
    const v = rgb(c);
    let x = Math.round(x0);
    let y = Math.round(y0);
    const xe = Math.round(x1);
    const ye = Math.round(y1);
    const dx = Math.abs(xe - x);
    const dy = -Math.abs(ye - y);
    const sx = x < xe ? 1 : -1;
    const sy = y < ye ? 1 : -1;
    let err = dx + dy;
    const o = Math.floor(t / 2);
    for (;;) {
      if (t === 1) this.set(x, y, v);
      else this.rect(x - o, y - o, t, t, v);
      if (x === xe && y === ye) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }

  poly(pts: readonly (readonly [number, number])[], c: string | number): void {
    const v = typeof c === "number" ? c : rgb(c);
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
    }
    for (let y = Math.floor(minY); y < Math.ceil(maxY); y++) {
      const sy = y + 0.5;
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % pts.length]!;
        if ((a[1] <= sy && b[1] > sy) || (b[1] <= sy && a[1] > sy)) {
          xs.push(a[0] + ((sy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const xa = Math.round(xs[i]!);
        const xb = Math.round(xs[i + 1]!);
        for (let x = xa; x < xb; x++) this.set(x, y, v);
      }
    }
  }

  /** Ordered dither between two colours; amount 0..1 of colour b. */
  dither(x: number, y: number, w: number, h: number, a: string, b: string, amount: number): void {
    const va = rgb(a);
    const vb = rgb(b);
    for (let yy = Math.round(y); yy < Math.round(y + h); yy++) {
      for (let xx = Math.round(x); xx < Math.round(x + w); xx++) {
        this.set(xx, yy, bayer(xx, yy) < amount ? vb : va);
      }
    }
  }

  /** Dithered transition band from top colour to bottom colour. */
  blend(x: number, y: number, w: number, h: number, top: string, bot: string): void {
    const va = rgb(top);
    const vb = rgb(bot);
    for (let r = 0; r < h; r++) {
      const amt = (r + 1) / (h + 1);
      const yy = Math.round(y) + r;
      for (let xx = Math.round(x); xx < Math.round(x + w); xx++) {
        this.set(xx, yy, bayer(xx, yy) < amt ? vb : va);
      }
    }
  }

  speckle(x: number, y: number, w: number, h: number, c: string, density: number, seed = 1): void {
    const v = rgb(c);
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        if (hash2(xx + x, yy + y, seed) < density) this.set(x + xx, y + yy, v);
      }
    }
  }

  /** Replace existing pixels of one colour inside a region. */
  recolor(x: number, y: number, w: number, h: number, from: string, to: string): void {
    const f = rgb(from);
    const t = rgb(to);
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (this.get(xx, yy) === f) this.set(xx, yy, t);
  }

  /** Draw only over already-opaque pixels. */
  shade(x: number, y: number, w: number, h: number, c: string): void {
    const v = rgb(c);
    for (let yy = Math.round(y); yy < Math.round(y + h); yy++) {
      for (let xx = Math.round(x); xx < Math.round(x + w); xx++) if (this.get(xx, yy) !== 0) this.set(xx, yy, v);
    }
  }

  outline(c: string, diagonal = false): this {
    const v = rgb(c);
    const src = this.data.slice();
    const w = this.w;
    const h = this.h;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (src[i] !== 0) continue;
        const l = x > 0 && src[i - 1] !== 0;
        const r = x < w - 1 && src[i + 1] !== 0;
        const u = y > 0 && src[i - w] !== 0;
        const d = y < h - 1 && src[i + w] !== 0;
        let hit = l || r || u || d;
        if (!hit && diagonal) {
          hit =
            (x > 0 && y > 0 && src[i - w - 1] !== 0) ||
            (x < w - 1 && y > 0 && src[i - w + 1] !== 0) ||
            (x > 0 && y < h - 1 && src[i + w - 1] !== 0) ||
            (x < w - 1 && y < h - 1 && src[i + w + 1] !== 0);
        }
        if (hit) this.data[i] = v;
      }
    }
    return this;
  }

  stamp(src: Buf, x: number, y: number, flip = false): void {
    const ox = Math.round(x);
    const oy = Math.round(y);
    for (let yy = 0; yy < src.h; yy++) {
      for (let xx = 0; xx < src.w; xx++) {
        const v = src.data[yy * src.w + (flip ? src.w - 1 - xx : xx)] ?? 0;
        if (v !== 0) this.set(ox + xx, oy + yy, v);
      }
    }
  }

  grid(rows: readonly string[], pal: Record<string, string>, x = 0, y = 0): this {
    rows.forEach((row, yy) => {
      for (let xx = 0; xx < row.length; xx++) {
        const c = pal[row[xx]!];
        if (c) this.set(x + xx, y + yy, c);
      }
    });
    return this;
  }

  canvas(): HTMLCanvasElement {
    const c = makeCanvas(this.w, this.h);
    const ctx = ctx2d(c);
    const img = ctx.createImageData(this.w, this.h);
    new Uint32Array(img.data.buffer).set(this.data);
    ctx.putImageData(img, 0, 0);
    return c;
  }
}

export function fromGrid(rows: readonly string[], pal: Record<string, string>): Buf {
  const w = Math.max(...rows.map((r) => r.length));
  return new Buf(w, rows.length).grid(rows, pal);
}

export function bake(w: number, h: number, fn: (b: Buf) => void): HTMLCanvasElement {
  const b = new Buf(w, h);
  fn(b);
  return b.canvas();
}
