import { GROUND_Y, VIEW_H, VIEW_W } from "../constants";
import { THEMES } from "../game/levels";
import type { LevelId } from "../types";
import { drawCentered, drawText, textWidth } from "./font";
import * as P from "./palette";
import { bake, Buf, hash2, rect, type Ctx } from "./pix";

export const SIGN_H = 15;
export const MAX_LABEL = 84;

export function signWidth(label: string): number {
  return Math.min(MAX_LABEL, textWidth(label)) + 12;
}

export type SignState = "idle" | "grey" | "ok" | "blueprint";

const signCache = new Map<string, HTMLCanvasElement>();

function signImage(label: string, w: number, state: SignState): HTMLCanvasElement {
  const key = `${state}|${w}|${label}`;
  let img = signCache.get(key);
  if (img) return img;
  const h = SIGN_H;
  img = bake(w, h, (b) => {
    if (state === "blueprint") {
      b.rect(0, 0, w, h, "#1c3a6a");
      b.rect(1, 1, w - 2, h - 2, "#2f62b0");
      for (let x = 3; x < w - 2; x += 4) b.rect(x, 1, 1, h - 2, "#3a6fbc");
      for (let y = 3; y < h - 2; y += 4) b.rect(1, y, w - 2, 1, "#3a6fbc");
      for (let x = 2; x < w - 2; x += 2) {
        b.set(x, 2, "#bfe0ff");
        b.set(x, h - 3, "#bfe0ff");
      }
      for (let y = 2; y < h - 2; y += 2) {
        b.set(2, y, "#bfe0ff");
        b.set(w - 3, y, "#bfe0ff");
      }
      return;
    }
    const [fill, lt, dk, trim] =
      state === "ok" ? ["#2f8a4c", "#5cc07a", "#1f5e36", "#c8f0a0"]
      : state === "grey" ? ["#6d6672", "#857e8a", "#4e4954", "#9a94a0"]
      : ["#7a4a2e", "#a8704a", "#4f2e1e", P.GOLD];
    b.rect(0, 0, w, h, P.INK);
    b.rect(1, 1, w - 2, h - 2, fill);
    b.rect(1, 1, w - 2, 1, lt);
    b.rect(1, h - 2, w - 2, 1, dk);
    b.box(2, 2, w - 4, h - 4, trim);
    for (const [x, y] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]] as const) b.set(x, y, state === "idle" ? P.GOLD_LT : trim);
    if (state === "idle") {
      for (let x = 4; x < w - 4; x += 9) b.rect(x, 6 + (x % 3), 4, 1, "#6e4229");
    }
  });
  signCache.set(key, img);
  return img;
}

export function drawWordSign(ctx: Ctx, x: number, y: number, w: number, label: string, state: SignState, glow = 0, t = 0): void {
  x = Math.round(x);
  y = Math.round(y);
  if (glow > 0) {
    const r = 2 + Math.round((Math.sin(t * 20) + 1) * 1);
    for (let i = -r; i < w + r; i += 2) {
      rect(ctx, x + i, y - r, 1, 1, "#9af0a8");
      rect(ctx, x + i + 1, y + SIGN_H + r - 1, 1, 1, "#9af0a8");
    }
    for (let j = -r; j < SIGN_H + r; j += 2) {
      rect(ctx, x - r, y + j, 1, 1, "#9af0a8");
      rect(ctx, x + w + r - 1, y + j + 1, 1, 1, "#9af0a8");
    }
    rect(ctx, x - 1, y - 1, w + 2, SIGN_H + 2, "#69c582");
  }
  ctx.drawImage(signImage(label, w, state), x, y);
  const color = state === "grey" ? "#c8c2cc" : state === "blueprint" ? "#e6f4ff" : P.WHITE;
  const shadow = state === "blueprint" ? "#1c3a6a" : state === "ok" ? "#1f5e36" : state === "grey" ? "#4e4954" : "#3a2117";
  drawCentered(ctx, label, x + w / 2, y + 4, color, { shadow });
}

export function drawBirdLabel(ctx: Ctx, cx: number, y: number, label: string, grey: boolean): void {
  const w = textWidth(label) + 8;
  const x = Math.round(cx - w / 2);
  y = Math.round(y);
  rect(ctx, x, y, w, 11, P.INK);
  rect(ctx, x + 1, y + 1, w - 2, 9, grey ? "#6d6672" : P.NAVY);
  rect(ctx, x + 1, y + 1, w - 2, 1, grey ? "#857e8a" : P.NAVY_LT);
  rect(ctx, Math.round(cx) - 1, y + 11, 3, 1, P.INK);
  rect(ctx, Math.round(cx), y + 12, 1, 1, P.INK);
  drawText(ctx, label, x + 4, y + 2, grey ? "#c8c2cc" : P.WHITE);
}

/* ---------- terrain ---------- */

const ARCH = 100;
const TERRAIN_H = VIEW_H - GROUND_Y;

function archTile(theme: LevelId): Buf {
  const kind = THEMES[theme].terrain;
  const b = new Buf(ARCH, TERRAIN_H);
  const brick = kind === "brick" ? P.BRICK : kind === "tube" ? "#d8c8a8" : kind === "cobble" ? "#8a6a62" : kind === "cream" ? "#e4d2b4" : kind === "stone" ? "#c8b48a" : "#a39a8a";
  const brickLt = kind === "brick" ? P.BRICK_LT : kind === "tube" ? "#efe3cc" : kind === "cobble" ? "#a88478" : kind === "cream" ? "#f4e6cc" : kind === "stone" ? "#e0cc9e" : "#b8b0a0";
  const brickDk = kind === "brick" ? P.BRICK_DK : kind === "tube" ? "#b8a888" : kind === "cobble" ? "#6a4e48" : kind === "cream" ? "#c4b090" : kind === "stone" ? "#a89068" : "#857c70";
  const mortar = kind === "brick" ? "#e0bfa6" : kind === "tube" ? "#c8b898" : "#cfc6b4";
  b.rect(0, 0, ARCH, TERRAIN_H, brick);
  const bw = kind === "brick" || kind === "cobble" ? 10 : kind === "tube" ? 12 : 20;
  const bh = kind === "brick" || kind === "cobble" ? 4 : 6;
  for (let y = 8, row = 0; y < TERRAIN_H; y += bh, row++) {
    b.rect(0, y, ARCH, 1, mortar);
    const off = row % 2 ? bw / 2 : 0;
    for (let x = off; x < ARCH; x += bw) {
      b.rect(x, y, 1, bh, mortar);
      const n = hash2(x, y, theme);
      if (n < 0.3) b.rect(x + 1, y + 1, bw - 1, 1, brickLt);
      else if (n > 0.75) b.rect(x + 1, y + bh - 1, bw - 1, 1, brickDk);
      if (kind === "park" && n > 0.82) b.rect(x + 2, y + 1, 4, 2, "#6f9a50");
    }
  }
  const open = kind === "brick" || kind === "park" || kind === "stone";
  if (open) {
    // arch opening
    const cx = ARCH / 2;
    const rx = 40;
    const top = 16;
    const spring = TERRAIN_H + 4;
    for (let y = top - 5; y < TERRAIN_H; y++) {
      for (let x = 0; x < ARCH; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - spring) / (spring - top);
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < 1) b.set(x, y, 0);
        else if (d < 1.03) b.set(x, y, P.INK);
        else if (d < 1.13) {
          const ang = Math.atan2(dy, dx);
          const seg = Math.floor(ang * 9);
          b.set(x, y, seg % 2 ? P.STONE_LT : P.STONE);
          if (d > 1.1) b.set(x, y, P.STONE_DK);
        } else if (d < 1.16) b.set(x, y, brickDk);
      }
    }
    // keystone
    b.rect(cx - 3, top - 6, 6, 6, P.INK);
    b.rect(cx - 2, top - 5, 4, 4, P.STONE_LT);
    // pillar at tile edge
    for (const px of [0, ARCH - 6]) {
      b.rect(px, 12, 6, TERRAIN_H - 12, P.STONE);
    }
    b.rect(0, 12, 2, TERRAIN_H - 12, P.STONE_LT);
    b.rect(ARCH - 6, 12, 1, TERRAIN_H - 12, P.INK);
    b.rect(5, 12, 1, TERRAIN_H - 12, P.INK);
    b.rect(3, 12, 2, TERRAIN_H - 12, P.STONE_DK);
    for (let y = 18; y < TERRAIN_H; y += 7) {
      b.rect(0, y, 5, 1, P.STONE_DK);
      b.rect(ARCH - 5, y, 5, 1, P.STONE_DK);
    }
    b.rect(0, 11, 8, 3, P.STONE_LT);
    b.rect(ARCH - 8, 11, 8, 3, P.STONE_LT);
    b.rect(0, 14, 8, 1, P.STONE_DK);
    b.rect(ARCH - 8, 14, 8, 1, P.STONE_DK);
    b.rect(0, TERRAIN_H - 5, 8, 5, P.STONE);
    b.rect(ARCH - 8, TERRAIN_H - 5, 8, 5, P.STONE);
    b.rect(0, TERRAIN_H - 5, 8, 1, P.STONE_LT);
    b.rect(ARCH - 8, TERRAIN_H - 5, 8, 1, P.STONE_LT);
  } else {
    b.rect(0, TERRAIN_H - 2, ARCH, 2, brickDk);
  }

  // walkway
  if (kind === "brick" || kind === "stone") {
    b.rect(0, 0, ARCH, 1, P.INK);
    b.rect(0, 1, ARCH, 2, "#c8604a");
    b.rect(0, 1, ARCH, 1, "#e08068");
    b.rect(0, 3, ARCH, 4, P.STONE_LT);
    b.rect(0, 6, ARCH, 1, P.STONE);
    for (let x = 0; x < ARCH; x += 20) b.rect(x + 10, 3, 1, 4, P.STONE_DK);
    b.rect(0, 7, ARCH, 1, P.INK);
  } else if (kind === "tube") {
    b.rect(0, 0, ARCH, 1, P.INK);
    b.rect(0, 1, ARCH, 2, "#f2e2b0");
    b.rect(0, 3, ARCH, 4, "#efe6d2");
    for (let x = 0; x < ARCH; x += 8) b.rect(x, 3, 1, 4, "#d2c4aa");
    b.rect(0, 7, ARCH, 1, "#c8a84a");
    b.rect(0, 8, ARCH, 1, P.INK);
  } else if (kind === "cobble" || kind === "cream") {
    b.rect(0, 0, ARCH, 1, P.INK);
    b.rect(0, 1, ARCH, 6, kind === "cream" ? "#d8c8b0" : "#9a8478");
    for (let y = 2; y < 7; y += 2) {
      for (let x = (y % 4) * 2; x < ARCH; x += 6) b.rect(x, y, 4, 1, kind === "cream" ? "#c4b49a" : "#7a685e");
    }
    b.rect(0, 7, ARCH, 1, P.INK);
  } else {
    b.rect(0, 0, ARCH, 1, P.INK);
    b.rect(0, 1, ARCH, 3, "#d8c09a");
    b.rect(0, 1, ARCH, 1, "#ecd8b4");
    for (let x = 0; x < ARCH; x += 7) b.set(x + (x % 3), 2, "#b8a07a");
    b.rect(0, 4, ARCH, 4, P.GRASS);
    b.rect(0, 4, ARCH, 1, P.GRASS_LT);
    for (let x = 0; x < ARCH; x++) {
      const d = Math.floor(hash2(x, 3, 5) * 4);
      b.rect(x, 8, 1, d, d > 2 ? P.GRASS_DK : P.GRASS);
      if (hash2(x, 9, 5) > 0.93) b.set(x, 5, ["#ffd35a", "#f07a8a", "#ffffff", "#c08ae0"][x % 4]!);
    }
    // moss on pillar
    for (let i = 0; i < 10; i++) {
      b.rect(Math.floor(hash2(i, 1, 8) * 5), 16 + i * 3, 2, 2, "#6f9a50");
    }
  }
  return b;
}

const terrainCache = new Map<number, HTMLCanvasElement>();
function terrain(theme: LevelId): HTMLCanvasElement {
  let img = terrainCache.get(theme);
  if (!img) {
    img = archTile(theme).canvas();
    terrainCache.set(theme, img);
  }
  return img;
}

const railCache = new Map<number, HTMLCanvasElement>();
function rail(theme: LevelId): HTMLCanvasElement {
  let img = railCache.get(theme);
  if (!img) {
    const kind = THEMES[theme].rail;
    img = bake(ARCH, 14, (b) => {
      if (kind === "iron") {
        const iron = "#2f3446";
        b.rect(0, 2, ARCH, 2, iron);
        b.rect(0, 2, ARCH, 1, "#4c5470");
        b.rect(0, 11, ARCH, 1, iron);
        for (let x = 2; x < ARCH; x += 5) b.rect(x, 4, 1, 10, iron);
        for (let x = 0; x < ARCH; x += 50) {
          b.rect(x, 0, 3, 14, iron);
          b.rect(x, 0, 1, 14, "#4c5470");
        }
      } else if (kind === "yellow") {
        b.rect(0, 10, ARCH, 2, "#e8c84a");
        b.rect(0, 12, ARCH, 1, "#b8942e");
        for (let x = 0; x < ARCH; x += 20) b.rect(x, 8, 2, 6, "#d8c8a0");
      } else if (kind === "bollard") {
        for (let x = 4; x < ARCH; x += 24) {
          b.rect(x, 2, 4, 12, "#3a3f54");
          b.rect(x, 2, 4, 2, "#e8c84a");
          b.rect(x + 1, 4, 1, 8, "#5a6480");
        }
        b.rect(0, 12, ARCH, 1, "#2f3446");
      } else {
        // low park fence
        b.rect(0, 5, ARCH, 2, "#f4f0e4");
        b.rect(0, 7, ARCH, 1, "#c8bca8");
        b.rect(0, 10, ARCH, 1, "#f4f0e4");
        for (let x = 0; x < ARCH; x += 25) {
          b.rect(x, 2, 3, 12, "#f4f0e4");
          b.rect(x + 2, 2, 1, 12, "#c8bca8");
          b.rect(x, 1, 3, 1, "#3f8a5a");
        }
      }
    });
    railCache.set(theme, img);
  }
  return img;
}

function tileStrip(ctx: Ctx, img: HTMLCanvasElement, x0: number, x1: number, y: number, cam: number): void {
  const sx0 = Math.max(x0, cam);
  const sx1 = Math.min(x1, cam + VIEW_W);
  if (sx1 <= sx0) return;
  let wx = Math.floor(sx0);
  const end = Math.ceil(sx1);
  while (wx < end) {
    const off = ((wx % ARCH) + ARCH) % ARCH;
    const w = Math.min(ARCH - off, end - wx);
    ctx.drawImage(img, off, 0, w, img.height, wx - Math.round(cam), y, w, img.height);
    wx += w;
  }
}

export function drawRailing(ctx: Ctx, theme: LevelId, x: number, w: number, cam: number): void {
  tileStrip(ctx, rail(theme), x, x + w, GROUND_Y - 14, cam);
}

export function drawGround(ctx: Ctx, theme: LevelId, x: number, w: number, cam: number): void {
  tileStrip(ctx, terrain(theme), x, x + w, GROUND_Y, cam);
  const c = Math.round(cam);
  for (const edge of [x, x + w - 1]) {
    const sx = edge - c;
    if (sx < -2 || sx > VIEW_W) continue;
    rect(ctx, sx, GROUND_Y, 1, TERRAIN_H, P.INK);
    const inner = edge === x ? sx + 1 : sx - 2;
    rect(ctx, inner, GROUND_Y + 8, 2, TERRAIN_H - 8, P.STONE);
  }
}

const waterCache = new Map<number, HTMLCanvasElement>();
export function drawWater(ctx: Ctx, theme: LevelId, cam: number, t: number): void {
  let img = waterCache.get(theme);
  const top = GROUND_Y;
  const gap = THEMES[theme].gap;
  if (!img) {
    img = bake(VIEW_W, VIEW_H - top, (b) => {
      if (gap === "track") {
        b.rect(0, 0, VIEW_W, b.h, "#2a2430");
        b.rect(0, 8, VIEW_W, 3, "#6a5a48");
        b.rect(0, 16, VIEW_W, 3, "#6a5a48");
        for (let x = 0; x < VIEW_W; x += 10) b.rect(x, 6, 6, 14, "#3a3228");
        b.rect(0, 7, VIEW_W, 1, "#c8b898");
        b.rect(0, 18, VIEW_W, 1, "#c8b898");
        return;
      }
      if (gap === "pit") {
        b.rect(0, 0, VIEW_W, b.h, "#3a3038");
        b.blend(0, 0, VIEW_W, 10, "#5a4a48", "#3a3038");
        b.speckle(0, 8, VIEW_W, b.h - 8, "#2a2228", 0.08, 4);
        return;
      }
      if (gap === "mews") {
        b.rect(0, 0, VIEW_W, b.h, "#4a6a58");
        b.blend(0, 0, VIEW_W, 10, "#6a8a68", "#4a6a58");
        b.rect(0, 28, VIEW_W, b.h - 28, "#3a5448");
        return;
      }
      const a = gap === "thames" ? "#4e89a7" : "#4f9cc0";
      const m = gap === "thames" ? P.WATER : "#3a82a4";
      const d = gap === "thames" ? P.WATER_DK : "#2e6c8e";
      b.rect(0, 0, VIEW_W, b.h, m);
      b.blend(0, 0, VIEW_W, 12, a, m);
      b.blend(0, 28, VIEW_W, 8, m, d);
      b.rect(0, 36, VIEW_W, b.h - 36, d);
    });
    waterCache.set(theme, img);
  }
  ctx.drawImage(img, 0, top);
  if (gap !== "thames" && gap !== "serpentine") return;
  const step = Math.floor(t * 3);
  for (let i = 0; i < 26; i++) {
    const span = VIEW_W + 20;
    const wx = i * 41 + (step + i) % 6;
    const x = ((((wx - cam * 0.8) % span) + span) % span) - 10;
    const y = top + 4 + ((i * 11) % 32);
    rect(ctx, x, y, 5 + (i % 4) * 2, 1, i % 3 === 0 ? P.WATER_HI : "#7ab0cc");
  }
}

export function drawBridgeBlock(ctx: Ctx, x: number, y: number, theme: LevelId, built: boolean, pop: number): void {
  x = Math.round(x);
  y = Math.round(y);
  if (!built) {
    for (let i = 0; i < 8; i += 2) {
      rect(ctx, x + i, y, 1, 1, "#cfe8ff");
      rect(ctx, x + i + 1, y + 7, 1, 1, "#cfe8ff");
    }
    rect(ctx, x, y + 2, 1, 1, "#cfe8ff");
    rect(ctx, x, y + 4, 1, 1, "#cfe8ff");
    rect(ctx, x, y + 6, 1, 1, "#cfe8ff");
    return;
  }
  const lift = Math.round(pop * 4);
  const yy = y - lift;
  rect(ctx, x, yy, 8, 8, P.INK);
  const bridge = THEMES[theme].bridge;
  if (bridge === "brick") {
    rect(ctx, x + 1, yy + 1, 7, 6, P.BRICK);
    rect(ctx, x + 1, yy + 1, 7, 2, P.STONE_LT);
    rect(ctx, x + 1, yy + 5, 7, 1, P.BRICK_DK);
    rect(ctx, x + 4, yy + 3, 1, 2, P.MORTAR);
  } else if (bridge === "metal") {
    rect(ctx, x + 1, yy + 1, 7, 6, "#8a90a0");
    rect(ctx, x + 1, yy + 1, 7, 2, "#c8d0dc");
    rect(ctx, x + 1, yy + 5, 7, 1, "#5a6070");
    rect(ctx, x + 3, yy + 3, 2, 2, "#e8c84a");
  } else if (bridge === "plank") {
    rect(ctx, x + 1, yy + 1, 7, 6, "#c4a070");
    rect(ctx, x + 1, yy + 1, 7, 1, "#e0c090");
    rect(ctx, x + 1, yy + 5, 7, 1, "#8a6840");
    rect(ctx, x + 4, yy + 2, 1, 4, "#8a6840");
  } else {
    rect(ctx, x + 1, yy + 1, 7, 6, "#b07a48");
    rect(ctx, x + 1, yy + 1, 7, 1, "#d6a06c");
    rect(ctx, x + 1, yy + 5, 7, 1, "#7a4a2e");
    rect(ctx, x + 2, yy + 3, 1, 1, "#5a3420");
    rect(ctx, x + 6, yy + 3, 1, 1, "#5a3420");
  }
  if (pop > 0.5) rect(ctx, x + 1, yy + 1, 7, 1, "#bfe0ff");
}

export function drawFlagpole(ctx: Ctx, x: number, ground: number): void {
  x = Math.round(x);
  rect(ctx, x - 1, ground - 78, 4, 78, P.INK);
  rect(ctx, x, ground - 78, 2, 78, "#e6e0d4");
  rect(ctx, x + 1, ground - 78, 1, 78, "#b8b0a4");
  rect(ctx, x - 2, ground - 82, 6, 5, P.INK);
  rect(ctx, x - 1, ground - 81, 4, 3, P.GOLD);
  rect(ctx, x - 4, ground - 4, 10, 4, P.INK);
  rect(ctx, x - 3, ground - 3, 8, 3, P.STONE);
}
