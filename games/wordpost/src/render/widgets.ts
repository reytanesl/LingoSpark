import { drawCentered, drawText, textWidth, type TextOpts } from "./font";
import * as P from "./palette";
import { bake, Buf, frame, hash2, rect, type Ctx } from "./pix";

export interface Tone {
  fill: string;
  light: string;
  dark: string;
  text: string;
}

export const TONES = {
  green: { fill: P.GREEN, light: P.GREEN_LT, dark: P.GREEN_DK, text: P.WHITE },
  gold: { fill: "#e9b44a", light: "#ffd77e", dark: "#b5802a", text: "#3a2418" },
  wood: { fill: "#a8704a", light: "#c99166", dark: "#7a4a2e", text: P.WHITE },
  navy: { fill: P.NAVY, light: P.NAVY_LT, dark: "#262e40", text: P.WHITE },
  red: { fill: P.RED, light: P.RED_LT, dark: P.RED_DK, text: P.WHITE },
  grey: { fill: "#6d6672", light: "#8a8390", dark: "#4e4954", text: "#d8d2d8" },
} satisfies Record<string, Tone>;

export function panel(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string, light?: string, dark?: string, edge = P.INK): void {
  rect(ctx, x, y, w, h, edge);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, fill);
  if (light) rect(ctx, x + 1, y + 1, w - 2, 1, light);
  if (dark) rect(ctx, x + 1, y + h - 2, w - 2, 1, dark);
}

export function button(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  tone: Tone,
  o: { hover?: boolean; bold?: boolean; icon?: HTMLCanvasElement; text?: TextOpts } = {},
): void {
  rect(ctx, x, y + 1, w, h, P.INK);
  rect(ctx, x, y, w, h, P.INK);
  const lift = o.hover ? 0 : 0;
  rect(ctx, x + 1, y + 1 + lift, w - 2, h - 2, tone.fill);
  rect(ctx, x + 1, y + 1, w - 2, 1, o.hover ? P.WHITE : tone.light);
  rect(ctx, x + 1, y + h - 3, w - 2, 2, tone.dark);
  if (o.hover) frame(ctx, x - 1, y - 1, w + 2, h + 3, P.GOLD_LT);
  const opts: TextOpts = { bold: o.bold ?? false, ...(tone.text === P.WHITE ? { shadow: tone.dark } : {}), ...o.text };
  const tw = textWidth(label, opts);
  const iw = o.icon ? o.icon.width + (label ? 4 : 0) : 0;
  const sx = Math.round(x + (w - tw - iw) / 2);
  const ty = Math.round(y + (h - 8) / 2);
  if (o.icon) ctx.drawImage(o.icon, sx, Math.round(y + (h - o.icon.height) / 2) - 1);
  drawText(ctx, label, sx + iw, ty, tone.text, opts);
}

const woodCache = new Map<string, HTMLCanvasElement>();

/** Framed wooden board with plank grain. */
export function woodBoard(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  const key = `${w}x${h}`;
  let img = woodCache.get(key);
  if (!img) {
    img = bake(w, h, (b) => {
      b.rect(0, 0, w, h, P.INK);
      b.rect(1, 1, w - 2, h - 2, P.WOOD);
      b.rect(1, 1, w - 2, 1, P.WOOD_HI);
      b.rect(1, 1, 1, h - 2, P.WOOD_LT);
      b.rect(1, h - 3, w - 2, 2, P.WOOD_DK);
      b.rect(w - 2, 1, 1, h - 2, P.WOOD_DK);
      b.box(3, 3, w - 6, h - 6, P.WOOD_LT);
      b.box(4, 4, w - 8, h - 8, P.WOOD_DK);
      for (let yy = 6; yy < h - 6; yy += 1) {
        for (let xx = 6; xx < w - 6; xx++) {
          const n = hash2(xx >> 4, yy, 7);
          if (n < 0.03) b.set(xx, yy, "#7a4a2e");
          else if (n > 0.97) b.set(xx, yy, "#643c25");
        }
      }
      for (const [cx, cy] of [[2, 2], [w - 4, 2], [2, h - 4], [w - 4, h - 4]] as const) {
        b.rect(cx, cy, 2, 2, P.GOLD);
      }
    });
    woodCache.set(key, img);
  }
  ctx.drawImage(img, x, y);
}

export function inset(ctx: Ctx, x: number, y: number, w: number, h: number, fill = P.WOOD_DK): void {
  rect(ctx, x, y, w, h, P.WOOD_DEEP);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, fill);
  rect(ctx, x + 1, y + 1, w - 2, 1, "#3f2419");
  rect(ctx, x, y + h, w, 1, P.WOOD_MD);
}

export function heading(ctx: Ctx, text: string, x: number, y: number): void {
  drawText(ctx, text, x, y, P.GOLD, { bold: true, shadow: P.WOOD_DEEP });
}

export function plaque(ctx: Ctx, cx: number, y: number, text: string, fill = P.WOOD_LT, color = P.INK): void {
  const w = textWidth(text) + 12;
  const x = Math.round(cx - w / 2);
  panel(ctx, x, y, w, 13, fill, P.WOOD_HI, P.WOOD_MD);
  drawCentered(ctx, text, cx, y + 3, color);
}

export function tag(ctx: Ctx, cx: number, y: number, text: string, fill: string, color = P.WHITE): void {
  const w = textWidth(text) + 8;
  const x = Math.round(cx - w / 2);
  rect(ctx, x, y, w, 11, P.INK);
  rect(ctx, x + 1, y + 1, w - 2, 9, fill);
  drawText(ctx, text, x + 4, y + 2, color);
}

export function bubble(ctx: Ctx, cx: number, y: number, text: string): void {
  const w = textWidth(text, { bold: true }) + 12;
  const x = Math.round(cx - w / 2);
  rect(ctx, x + 1, y, w - 2, 15, P.INK);
  rect(ctx, x, y + 1, w, 13, P.INK);
  rect(ctx, x + 1, y + 1, w - 2, 13, P.WHITE);
  rect(ctx, x + 1, y + 13, w - 2, 1, "#e6dccb");
  const tx = Math.round(cx) - 2;
  rect(ctx, tx, y + 14, 5, 1, P.WHITE);
  rect(ctx, tx, y + 15, 5, 1, P.INK);
  rect(ctx, tx + 1, y + 15, 3, 1, P.WHITE);
  rect(ctx, tx + 1, y + 16, 3, 1, P.INK);
  rect(ctx, tx + 2, y + 16, 1, 1, P.WHITE);
  rect(ctx, tx + 2, y + 17, 1, 1, P.INK);
  drawText(ctx, text, x + 6, y + 4, P.INK, { bold: true });
}

export function woodFill(b: Buf, x: number, y: number, w: number, h: number): void {
  b.rect(x, y, w, h, P.WOOD);
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const n = hash2(xx >> 4, yy, 11);
      if (n < 0.03) b.set(xx, yy, "#7a4a2e");
      else if (n > 0.97) b.set(xx, yy, "#643c25");
    }
  }
}
