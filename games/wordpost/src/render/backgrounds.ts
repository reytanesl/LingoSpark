import { VIEW_H, VIEW_W } from "../constants";
import type { LevelId } from "../types";
import * as P from "./palette";
import { bufText } from "./font";
import { bake, blit, Buf, hash2, rect, type Ctx } from "./pix";
import { cloud, getProps, treeBuf } from "./sprites";

interface Layer {
  img: HTMLCanvasElement;
  speed: number;
  y: number;
}

interface Scene {
  sky: HTMLCanvasElement;
  clouds: HTMLCanvasElement[];
  layers: Layer[];
}

function skyBuf(bands: readonly (readonly [number, string])[]): Buf {
  const b = new Buf(VIEW_W, VIEW_H);
  for (let i = 0; i < bands.length; i++) {
    const [y, c] = bands[i]!;
    const next = bands[i + 1];
    const end = next ? next[0] : VIEW_H;
    b.rect(0, y, VIEW_W, end - y, c);
    if (next) b.blend(0, end - 6, VIEW_W, 6, c, next[1]);
  }
  return b;
}

/* ---------- landmarks ---------- */

function londonEye(b: Buf, cx: number, cy: number, r: number): void {
  const rim = "#e8eef4";
  const rimDk = "#a8b8cc";
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    b.line(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r, "#c4d0de");
  }
  b.ring(cx, cy, r, 1.6, rim);
  b.ring(cx, cy, r - 3, 1, rimDk);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    const x = Math.round(cx + Math.cos(a) * (r + 1));
    const y = Math.round(cy + Math.sin(a) * (r + 1));
    b.rect(x - 1, y - 1, 3, 3, rimDk);
    b.rect(x - 1, y - 1, 2, 2, rim);
  }
  b.circle(cx, cy, 3, rim);
  b.line(cx, cy, cx - 12, cy + r + 18, rimDk, 2);
  b.line(cx, cy, cx + 12, cy + r + 18, rimDk, 2);
}

function bigBen(b: Buf, x: number, base: number): void {
  const stone = "#d9b47a";
  const lt = "#efd29c";
  const dk = "#a8824e";
  const roof = "#3a4258";
  const roofLt = "#56607a";
  // Palace of Westminster wings
  const wing = (wx: number, ww: number) => {
    b.rect(wx, base - 34, ww, 34, stone);
    b.rect(wx, base - 34, ww, 1, lt);
    b.rect(wx - 1, base - 38, ww + 2, 4, roof);
    b.rect(wx - 1, base - 38, ww + 2, 1, roofLt);
    for (let i = wx + 2; i < wx + ww - 2; i += 6) {
      b.rect(i, base - 44, 2, 6, stone);
      b.set(i, base - 45, dk);
      b.rect(i + 2, base - 28, 2, 8, dk);
      b.rect(i + 2, base - 16, 2, 8, "#f2c45a");
      b.rect(i + 2, base - 16, 2, 1, "#fff0b0");
    }
    b.rect(wx, base - 19, ww, 1, lt);
  };
  wing(x - 46, 46);
  wing(x + 20, 40);
  // Victoria tower hint
  b.rect(x - 52, base - 52, 10, 52, stone);
  b.rect(x - 52, base - 52, 2, 52, lt);
  b.rect(x - 53, base - 55, 12, 3, roof);
  b.rect(x - 48, base - 64, 1, 9, roof);
  b.rect(x - 47, base - 64, 4, 2, "#d9483f");

  const top = base - 96;
  b.rect(x, top + 22, 20, 74, stone);
  b.rect(x, top + 22, 2, 74, lt);
  b.rect(x + 18, top + 22, 2, 74, dk);
  for (let i = 4; i < 18; i += 4) b.rect(x + i, top + 44, 1, 50, dk);
  for (let y = top + 52; y < base - 4; y += 12) b.rect(x, y, 20, 1, lt);
  // clock stage
  b.rect(x - 1, top + 22, 22, 20, stone);
  b.box(x - 1, top + 22, 22, 20, dk);
  b.rect(x, top + 23, 20, 1, lt);
  b.circle(x + 10, top + 32, 7, P.INK);
  b.circle(x + 10, top + 32, 6, "#fff6dc");
  b.line(x + 10, top + 32, x + 10, top + 28, P.INK);
  b.line(x + 10, top + 32, x + 13, top + 33, P.INK);
  for (const [px, py] of [[10, 27], [15, 32], [10, 37], [5, 32]] as const) b.set(x + px, top + py, dk);
  // belfry and spire
  b.rect(x + 1, top + 14, 18, 8, stone);
  for (let i = 3; i < 18; i += 4) b.rect(x + i, top + 15, 2, 6, roof);
  b.rect(x - 1, top + 12, 22, 2, roof);
  b.poly([[x + 1, top + 12], [x + 10, top - 8], [x + 19, top + 12]], roof);
  b.poly([[x + 1, top + 12], [x + 10, top - 8], [x + 8, top + 12]], roofLt);
  b.rect(x + 5, top + 6, 10, 2, P.GOLD);
  b.rect(x + 9, top - 14, 2, 7, P.GOLD);
  b.rect(x - 1, top + 8, 2, 4, roof);
  b.rect(x + 19, top + 8, 2, 4, roof);
}

function towerBridge(b: Buf, x: number, base: number): void {
  const stone = "#d6b07a";
  const lt = "#ecd09a";
  const dk = "#a07a4a";
  const roof = "#3a4258";
  const blue = "#5aa0d0";
  const blueDk = "#3a78a8";
  const span = 56;
  const tower = (tx: number) => {
    b.rect(tx, base - 62, 18, 62, stone);
    b.rect(tx, base - 62, 2, 62, lt);
    b.rect(tx + 16, base - 62, 2, 62, dk);
    for (let r = 0; r < 4; r++) {
      b.rect(tx + 4, base - 56 + r * 11, 3, 6, roof);
      b.rect(tx + 11, base - 56 + r * 11, 3, 6, roof);
    }
    b.rect(tx - 1, base - 64, 20, 3, roof);
    b.poly([[tx + 1, base - 64], [tx + 9, base - 76], [tx + 17, base - 64]], roof);
    b.poly([[tx + 1, base - 64], [tx + 9, base - 76], [tx + 7, base - 64]], "#56607a");
    b.rect(tx + 8, base - 80, 2, 4, P.GOLD);
    for (const cx of [tx - 1, tx + 16]) {
      b.rect(cx, base - 70, 3, 7, stone);
      b.rect(cx, base - 73, 3, 3, roof);
    }
    b.rect(tx - 3, base - 6, 24, 6, "#b8a898");
    b.rect(tx - 3, base - 6, 24, 1, "#d8cabb");
  };
  // suspension cables
  for (let i = 0; i < 34; i++) {
    const t = i / 34;
    const y = base - 44 + Math.round((1 - (1 - t) * (1 - t)) * 32);
    b.rect(x - 1 - i, y, 1, 2, blue);
    b.rect(x + span + 36 + i, y, 1, 2, blue);
    if (i % 5 === 0) b.rect(x - 1 - i, y, 1, base - 10 - y, blueDk);
    if (i % 5 === 0) b.rect(x + span + 36 + i, y, 1, base - 10 - y, blueDk);
  }
  b.rect(x - 36, base - 11, span + 108, 3, blue);
  b.rect(x - 36, base - 8, span + 108, 1, blueDk);
  b.rect(x + 18, base - 52, span, 4, blue);
  b.rect(x + 18, base - 52, span, 1, "#a8d4f0");
  b.rect(x + 18, base - 48, span, 1, blueDk);
  for (let i = 0; i < span; i += 6) b.rect(x + 18 + i, base - 51, 1, 3, blueDk);
  tower(x);
  tower(x + span + 18);
}

function stPauls(b: Buf, x: number, base: number): void {
  const c = "#b4aec6";
  const lt = "#cdc8dc";
  const dk = "#9a94ae";
  b.rect(x, base - 30, 70, 30, c);
  b.rect(x, base - 30, 70, 2, lt);
  for (let i = 4; i < 68; i += 6) b.rect(x + i, base - 24, 2, 20, dk);
  b.poly([[x + 18, base - 30], [x + 35, base - 40], [x + 52, base - 30]], lt);
  b.rect(x + 20, base - 52, 30, 16, c);
  for (let i = 22; i < 50; i += 4) b.rect(x + i, base - 50, 2, 12, dk);
  b.rect(x + 19, base - 54, 32, 2, lt);
  b.ellipse(x + 35, base - 54, 15, 16, c);
  b.rect(x + 19, base - 54, 32, 2, lt);
  b.ellipse(x + 30, base - 60, 5, 7, lt);
  b.rect(x + 32, base - 76, 6, 8, c);
  b.rect(x + 33, base - 80, 4, 4, lt);
  b.rect(x + 34, base - 86, 2, 6, dk);
  b.rect(x + 32, base - 84, 6, 1, dk);
  for (const tx of [x + 2, x + 60]) {
    b.rect(tx, base - 46, 8, 16, c);
    b.rect(tx + 1, base - 52, 6, 6, lt);
    b.rect(tx + 3, base - 58, 2, 6, dk);
  }
}

function skyline(b: Buf, base: number, c: string, lt: string, seed: number): void {
  let x = 0;
  let i = 0;
  while (x < b.w) {
    const w = 10 + Math.floor(hash2(i, 1, seed) * 18);
    const h = 10 + Math.floor(hash2(i, 2, seed) * 26);
    b.rect(x, base - h, w, h, c);
    b.rect(x, base - h, w, 1, lt);
    if (hash2(i, 3, seed) > 0.75) b.poly([[x, base - h], [x + w / 2, base - h - 10], [x + w, base - h]], c);
    x += w + Math.floor(hash2(i, 4, seed) * 6);
    i++;
  }
}

function townhouse(b: Buf, x: number, base: number, w: number, h: number, wall: string, wallDk: string, seed: number, ivy = true, trim = "#efe3d1"): void {
  const top = base - h;
  b.rect(x, top, w, h, wall);
  b.rect(x + w - 3, top, 3, h, wallDk);
  b.rect(x, top, 1, h, "#e8a088");
  // roof
  b.rect(x - 1, top - 2, w + 2, 3, trim);
  b.poly([[x, top - 2], [x + 4, top - 12], [x + w - 4, top - 12], [x + w, top - 2]], "#4a546c");
  b.rect(x + 4, top - 12, w - 8, 1, "#6a7490");
  for (let dx = x + 7; dx < x + w - 8; dx += 12) {
    b.rect(dx, top - 10, 6, 6, trim);
    b.rect(dx + 1, top - 9, 4, 4, "#8ab4cc");
  }
  b.rect(x + w - 10, top - 18, 5, 7, wallDk);
  b.rect(x + w - 11, top - 19, 7, 2, trim);
  const floors = Math.floor((h - 6) / 14);
  for (let f = 0; f < floors; f++) {
    const fy = top + 5 + f * 14;
    if (f > 0) b.rect(x, fy - 3, w, 1, trim);
    for (let wx = x + 4; wx < x + w - 8; wx += 11) {
      b.rect(wx, fy, 7, 9, trim);
      b.rect(wx + 1, fy + 1, 5, 7, "#7aa8c4");
      b.rect(wx + 1, fy + 1, 2, 2, "#cfe6f2");
      b.rect(wx + 3, fy + 1, 1, 7, trim);
      b.rect(wx + 1, fy + 4, 5, 1, trim);
      if (hash2(wx, fy, seed) > 0.45) {
        b.rect(wx - 1, fy + 9, 9, 2, "#7a4a2e");
        for (let k = 0; k < 9; k += 2) b.set(wx - 1 + k, fy + 8, ["#f07a8a", "#ffd35a", "#ffffff", "#e8506a"][(k + wx) % 4]!);
        b.set(wx + 2, fy + 8, P.LEAF);
      }
    }
  }
  if (ivy) {
    const ix = x + 2 + Math.floor(hash2(seed, 5) * (w - 8));
    for (let y = base - 1; y > top + 6; y--) {
      const wob = Math.round(Math.sin(y * 0.3 + seed) * 1.5);
      b.rect(ix + wob, y, 2, 1, P.LEAF_DK);
      if (y % 3 === 0) b.rect(ix + wob - 1, y, 4, 2, y % 2 ? P.LEAF : P.LEAF_LT);
    }
  }
}

function albertHall(b: Buf, x: number, base: number): void {
  const wall = "#c86a50";
  const lt = "#e08a6a";
  const dk = "#9a4a3a";
  b.rect(x, base - 30, 64, 30, wall);
  b.rect(x, base - 30, 3, 30, lt);
  b.rect(x + 61, base - 30, 3, 30, dk);
  b.rect(x - 1, base - 32, 66, 3, "#efe3d1");
  b.rect(x, base - 22, 64, 3, "#e8c890");
  for (let i = 4; i < 60; i += 8) {
    b.rect(x + i, base - 17, 4, 10, "#5a3a34");
    b.rect(x + i + 1, base - 18, 2, 1, "#5a3a34");
    b.rect(x + i, base - 28, 4, 4, "#5a3a34");
  }
  b.ellipse(x + 32, base - 32, 30, 14, "#7a90a8");
  b.rect(x - 1, base - 32, 66, 3, "#efe3d1");
  b.ellipse(x + 24, base - 38, 12, 5, "#a8bcd0");
  for (let i = 8; i < 60; i += 8) b.line(x + i, base - 33, x + 32 + (i - 32) * 0.4, base - 44, "#5a6e88");
  b.rect(x + 30, base - 50, 4, 4, "#efe3d1");
}

function kensington(b: Buf, x: number, base: number): void {
  const wall = "#b8604a";
  const trim = "#f2e6d0";
  b.rect(x, base - 34, 80, 34, wall);
  b.rect(x, base - 34, 80, 2, trim);
  b.rect(x, base - 18, 80, 1, trim);
  b.rect(x - 1, base - 38, 82, 4, "#5a647c");
  b.rect(x + 30, base - 46, 20, 46, wall);
  b.rect(x + 30, base - 46, 20, 2, trim);
  b.poly([[x + 29, base - 46], [x + 40, base - 54], [x + 51, base - 46]], trim);
  b.rect(x + 39, base - 64, 1, 10, "#3a4258");
  b.rect(x + 40, base - 64, 6, 4, "#2f5aa8");
  b.rect(x + 40, base - 62, 6, 1, "#d9483f");
  for (let i = 4; i < 78; i += 9) {
    for (const yy of [base - 29, base - 14]) {
      b.rect(x + i, yy, 5, 8, trim);
      b.rect(x + i + 1, yy + 1, 3, 6, "#6a8aa8");
    }
  }
  b.rect(x + 36, base - 12, 8, 12, "#4a2e24");
  b.rect(x, base - 34, 2, 34, trim);
  b.rect(x + 78, base - 34, 2, 34, trim);
}

function bandstand(b: Buf, x: number, base: number): void {
  b.rect(x, base - 6, 36, 6, "#d8cbb4");
  b.rect(x, base - 6, 36, 1, "#f2e8d4");
  b.rect(x + 2, base - 12, 32, 1, "#2f6a4a");
  for (let i = 3; i < 34; i += 7) b.rect(x + i, base - 26, 2, 20, "#f4f0e4");
  for (let i = 3; i < 34; i += 3) b.rect(x + i, base - 12, 1, 6, "#2f6a4a");
  b.poly([[x - 3, base - 26], [x + 18, base - 40], [x + 39, base - 26]], "#3f8a5a");
  b.poly([[x - 3, base - 26], [x + 18, base - 40], [x + 12, base - 26]], "#5aa870");
  b.rect(x - 3, base - 27, 42, 2, "#f4f0e4");
  for (let i = -2; i < 38; i += 4) b.rect(x + i, base - 25, 2, 2, "#f4f0e4");
  b.rect(x + 17, base - 45, 2, 6, P.GOLD);
}

function outlined(w: number, h: number, fn: (b: Buf) => void, edge = P.INK): Buf {
  const b = new Buf(w, h);
  fn(b);
  return b.outline(edge);
}

function wrapStamp(dst: Buf, src: Buf, x: number, y: number): void {
  dst.stamp(src, x, y);
  if (x + src.w > dst.w) dst.stamp(src, x - dst.w, y);
  if (x < 0) dst.stamp(src, x + dst.w, y);
}

function buildThames(): Scene {
  const sky = skyBuf([
    [0, "#6b97bf"],
    [26, "#7fa6c9"],
    [44, "#93b4d1"],
    [58, "#b3bfd2"],
    [70, "#d8b7b0"],
    [88, "#e8b9a4"],
    [104, "#efc19e"],
    [126, "#f4cba2"],
    [146, "#f9d8a7"],
    [168, "#fbe3b8"],
  ]).canvas();
  const clouds = [cloud(44, "#fff6e6", "#f0d6c0"), cloud(30, "#fff3e0", "#eccfb8"), cloud(56, "#fff8ec", "#f2dac4")];

  const W = 960;
  const far = new Buf(W, 120);
  skyline(far, 120, "#c9b8c4", "#d8c8d0", 3);
  stPauls(far, 560, 120);
  const farImg = far.canvas();

  const mid = new Buf(W, 150);
  const eye = outlined(100, 120, (b) => londonEye(b, 50, 46, 40), "#8a96aa");
  wrapStamp(mid, eye, 20, 30);
  const ben = outlined(140, 130, (b) => bigBen(b, 62, 129), "#4a3a40");
  wrapStamp(mid, ben, 120, 21);
  const tb = outlined(170, 90, (b) => towerBridge(b, 39, 89), "#4a3a40");
  wrapStamp(mid, tb, 318, 61);
  const sp = outlined(80, 96, (b) => stPauls(b, 5, 95), "#8a84a0");
  wrapStamp(mid, sp, 600, 55);
  const ben2 = outlined(140, 130, (b) => bigBen(b, 62, 129), "#4a3a40");
  wrapStamp(mid, ben2, 780, 21);

  const near = new Buf(W, 110);
  const houses: [number, number, number, string, string][] = [
    [0, 44, 62, "#c25a45", "#9e4035"],
    [46, 38, 50, "#b85a48", "#93402f"],
    [262, 40, 54, "#c86a50", "#a04a38"],
    [520, 42, 58, "#c25a45", "#9e4035"],
    [564, 36, 48, "#b0503e", "#8e3a2e"],
    [700, 40, 60, "#bd604a", "#984434"],
    [880, 40, 52, "#c86a50", "#a04a38"],
  ];
  houses.forEach(([x, w, h, c, d], i) => {
    const hb = outlined(w + 6, h + 24, (b) => townhouse(b, 3, h + 23, w, h, c, d, i + 1));
    wrapStamp(near, hb, x, 110 - hb.h);
  });
  for (const [i, tx] of [92, 200, 312, 470, 610, 660, 760, 830, 930].entries()) {
    const t = treeBuf(i + 10, "round", 0.8 + hash2(i, 9) * 0.3);
    wrapStamp(near, t, tx, 110 - t.h);
  }
  return {
    sky,
    clouds,
    layers: [
      { img: farImg, speed: 0.06, y: 82 },
      { img: mid.canvas(), speed: 0.14, y: 52 },
      { img: near.canvas(), speed: 0.3, y: 94 },
    ],
  };
}

function buildHyde(): Scene {
  const sky = skyBuf([
    [0, "#4f8cc4"],
    [24, "#5f9acd"],
    [44, "#74abd6"],
    [64, "#8bbcdf"],
    [84, "#a3cce7"],
    [104, "#bcdcef"],
    [126, "#d2e8f4"],
    [150, "#e6f2f6"],
  ]).canvas();
  const clouds = [cloud(46, "#ffffff", "#d6e6f2"), cloud(32, "#ffffff", "#d6e6f2"), cloud(58, "#ffffff", "#dbe9f4")];
  const W = 960;
  const far = new Buf(W, 110);
  skyline(far, 110, "#b8cfe0", "#cfe0ec", 8);
  const mid = new Buf(W, 120);
  wrapStamp(mid, outlined(72, 60, (b) => albertHall(b, 4, 59), "#4a3a40"), 20, 56);
  wrapStamp(mid, outlined(88, 72, (b) => kensington(b, 4, 71), "#4a3a40"), 190, 44);
  wrapStamp(mid, outlined(48, 52, (b) => bandstand(b, 6, 51), "#3a4a40"), 380, 64);
  wrapStamp(mid, outlined(72, 60, (b) => albertHall(b, 4, 59), "#4a3a40"), 560, 56);
  wrapStamp(mid, outlined(88, 72, (b) => kensington(b, 4, 71), "#4a3a40"), 760, 44);
  for (let x = 0; x < W; x += 12) {
    const r = 6 + hash2(x, 1, 2) * 5;
    mid.circle(x, 116, r, "#7aa86a");
    mid.circle(x - 2, 114, r * 0.55, "#93bf7a");
  }
  mid.rect(0, 114, W, 6, "#7aa86a");

  const near = new Buf(W, 110);
  for (let i = 0; i < 3; i++) {
    const x = 110 + i * 320;
    const hb = outlined(48, 80, (b) => townhouse(b, 3, 79, 42, 52, "#f2ead8", "#d2c6ae", 20 + i, false, "#8a7a6a"));
    wrapStamp(near, hb, x, 110 - hb.h);
  }
  for (let i = 0; i < 12; i++) {
    const kind = i % 3 === 0 ? "cherry" : i % 3 === 1 ? "oak" : "round";
    const t = treeBuf(40 + i, kind, kind === "oak" ? 1.25 : 1.05);
    wrapStamp(near, t, 160 + i * 80 + Math.floor(hash2(i, 7) * 16) - (i * 80 + 160 >= W ? W : 0), 110 - t.h);
  }
  return {
    sky,
    clouds,
    layers: [
      { img: far.canvas(), speed: 0.06, y: 88 },
      { img: mid.canvas(), speed: 0.15, y: 78 },
      { img: near.canvas(), speed: 0.32, y: 90 },
    ],
  };
}

function roundel(b: Buf, cx: number, cy: number, r: number): void {
  b.circle(cx, cy, r, "#c4323a");
  b.circle(cx, cy, Math.max(2, r - 2), "#f6f0e4");
  b.rect(cx - r - 2, cy - 2, r * 2 + 4, 5, "#1d4f91");
  b.rect(cx - r, cy - 1, r * 2, 3, "#3a78c8");
}

function phoneBuf(): Buf {
  return outlined(20, 36, (b) => {
    b.rect(3, 5, 14, 28, "#d8403a");
    b.rect(4, 3, 12, 2, "#d8403a");
    b.rect(6, 2, 8, 1, "#d8403a");
    b.rect(3, 5, 2, 28, "#f06a5c");
    b.rect(15, 5, 2, 28, "#a42c30");
    b.rect(5, 6, 10, 3, "#f6ecd8");
    b.rect(6, 7, 8, 1, "#3a2a30");
    b.rect(5, 10, 10, 18, "#a42c30");
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 3; col++) {
        b.rect(6 + col * 3, 11 + row * 3, 2, 2, (row + col) % 3 === 0 ? "#e6f4fa" : "#9cc6dc");
      }
    }
    b.rect(2, 32, 16, 2, "#7a2228");
  });
}

function lampBuf(): Buf {
  return outlined(13, 42, (b) => {
    b.rect(6, 10, 2, 28, "#2f3446");
    b.rect(6, 10, 1, 28, "#4c5470");
    b.rect(5, 35, 4, 4, "#2f3446");
    b.rect(4, 38, 6, 2, "#2f3446");
    b.rect(4, 4, 6, 6, "#2f3446");
    b.rect(5, 5, 4, 4, "#ffe08a");
    b.rect(5, 5, 1, 4, "#fff6c8");
    b.rect(3, 3, 8, 1, "#2f3446");
    b.rect(5, 2, 4, 1, "#2f3446");
  });
}

function gothicLamp(): Buf {
  return outlined(15, 46, (b) => {
    b.rect(7, 14, 2, 28, "#3a4258");
    b.rect(6, 40, 4, 4, "#2f3446");
    b.rect(4, 8, 8, 8, "#3a4258");
    b.rect(5, 9, 6, 6, "#ffe08a");
    b.rect(6, 10, 2, 3, "#fff6c8");
    b.poly([[3, 8], [7, 2], [12, 8]], "#3a4258");
    b.rect(7, 0, 2, 3, P.GOLD);
    b.rect(5, 16, 6, 1, "#56607a");
  });
}

function tubePoster(b: Buf, x: number, y: number, hue: string, hue2: string): void {
  b.rect(x, y, 24, 32, "#f4ecdc");
  b.box(x, y, 24, 32, "#6a5a48");
  b.rect(x + 1, y + 1, 22, 1, "#fffaf0");
  b.rect(x + 2, y + 3, 20, 13, hue);
  b.rect(x + 3, y + 5, 10, 2, "#fff6e0");
  b.rect(x + 3, y + 9, 16, 1, hue2);
  b.rect(x + 3, y + 12, 8, 2, "#f2e2b0");
  b.rect(x + 2, y + 18, 20, 2, "#1d4f91");
  b.rect(x + 2, y + 22, 14, 1, "#8a7a60");
  b.rect(x + 2, y + 25, 18, 1, "#8a7a60");
  b.rect(x + 2, y + 28, 11, 1, "#8a7a60");
}

function tubePillar(b: Buf, x: number, base: number): void {
  b.rect(x, base - 86, 14, 86, "#d2c2a4");
  b.rect(x + 1, base - 86, 3, 86, "#efe6d2");
  b.rect(x + 11, base - 86, 3, 86, "#a89878");
  for (let y = base - 80; y < base - 10; y += 7) {
    b.rect(x + 3, y, 8, 5, "#e8dcc4");
    b.rect(x + 3, y, 8, 1, "#f7f0e2");
  }
  b.rect(x - 4, base - 92, 22, 7, "#6a6258");
  b.rect(x - 4, base - 92, 22, 2, "#c8b898");
  b.rect(x - 3, base - 8, 20, 8, "#8a8070");
  b.rect(x - 3, base - 8, 20, 2, "#d8c8a8");
  b.rect(x + 2, base - 48, 10, 8, "#1d4f91");
  b.rect(x + 3, base - 47, 8, 6, "#f4efe4");
}

function tubeBench(b: Buf, x: number, base: number): void {
  b.rect(x, base - 14, 36, 3, "#8a5a38");
  b.rect(x, base - 14, 36, 1, "#c4924a");
  b.rect(x + 1, base - 20, 34, 5, "#6a4228");
  b.rect(x + 2, base - 19, 32, 1, "#a87448");
  for (let i = 4; i < 34; i += 6) b.rect(x + i, base - 19, 1, 4, "#5a3820");
  b.rect(x + 3, base - 11, 2, 11, "#2f3446");
  b.rect(x + 31, base - 11, 2, 11, "#2f3446");
  b.rect(x + 2, base - 2, 5, 2, "#2f3446");
  b.rect(x + 29, base - 2, 5, 2, "#2f3446");
}

function tubeArch(b: Buf, x: number, base: number): void {
  const wall = "#e6d8be";
  const dk = "#b8a888";
  b.rect(x, base - 78, 62, 78, wall);
  b.rect(x, base - 78, 62, 2, "#f4ecdc");
  b.rect(x + 58, base - 78, 4, 78, dk);
  b.rect(x + 8, base - 58, 46, 58, "#d2c2a4");
  b.ellipse(x + 31, base - 58, 23, 18, "#d2c2a4");
  b.rect(x + 12, base - 54, 38, 54, "#3a3040");
  b.ellipse(x + 31, base - 54, 19, 15, "#3a3040");
  b.rect(x + 16, base - 36, 12, 16, "#f2e2b0");
  b.rect(x + 34, base - 36, 12, 16, "#f2e2b0");
  b.rect(x + 18, base - 34, 4, 5, "#fff6d8");
  b.rect(x + 36, base - 34, 4, 5, "#fff6d8");
  b.rect(x + 14, base - 12, 34, 6, "#c8b898");
  b.rect(x + 14, base - 12, 34, 1, "#efe6d2");
  b.rect(x + 18, base - 8, 8, 8, "#d9483f");
  b.rect(x + 30, base - 8, 8, 8, "#d9483f");
  roundel(b, x + 31, base - 86, 7);
  for (let y = base - 72; y < base - 4; y += 6) {
    b.rect(x + 2, y, 5, 4, "#f0e6d2");
    b.rect(x + 55, y, 5, 4, "#f0e6d2");
  }
}

function stationClock(b: Buf, x: number, y: number): void {
  b.circle(x, y, 9, "#2f3446");
  b.circle(x, y, 7, "#f6f0e4");
  b.circle(x, y, 6, "#fffaf0");
  b.line(x, y, x, y - 4, P.INK);
  b.line(x, y, x + 3, y + 1, P.INK);
  b.set(x, y, "#d9483f");
}

function ticketMachine(b: Buf, x: number, base: number): void {
  b.rect(x, base - 28, 16, 28, "#3a4a68");
  b.rect(x + 1, base - 27, 14, 1, "#6a7a98");
  b.rect(x + 2, base - 24, 12, 8, "#bfe0ee");
  b.rect(x + 3, base - 23, 4, 2, "#e8f6fc");
  b.rect(x + 3, base - 14, 10, 2, "#f2d36b");
  b.rect(x + 4, base - 10, 8, 3, "#1d4f91");
  b.rect(x + 5, base - 5, 6, 2, "#2a2a34");
}

function tubeTrainBuf(): Buf {
  return outlined(116, 30, (b) => {
    const car = (cx: number) => {
      b.rect(cx, 4, 52, 20, "#d9483f");
      b.rect(cx, 4, 52, 2, "#f07a68");
      b.rect(cx, 20, 52, 4, "#8a2430");
      b.rect(cx + 2, 12, 48, 2, "#f2e2b0");
      b.rect(cx + 1, 6, 50, 1, "#f4a090");
      for (let i = 0; i < 3; i++) {
        b.rect(cx + 5 + i * 12, 7, 9, 8, "#9ec8dc");
        b.rect(cx + 6 + i * 12, 8, 3, 2, "#e8f6fc");
        b.rect(cx + 8 + i * 12, 10, 2, 4, "#3a4a68");
      }
      b.rect(cx + 40, 7, 8, 13, "#f2e2b0");
      b.rect(cx + 42, 9, 4, 7, "#bfe0ee");
      b.rect(cx + 4, 23, 7, 3, "#2a2a34");
      b.rect(cx + 40, 23, 7, 3, "#2a2a34");
      b.rect(cx + 5, 24, 5, 1, "#8a8a98");
      b.rect(cx + 41, 24, 5, 1, "#8a8a98");
    };
    car(2);
    car(58);
    b.rect(52, 10, 8, 10, "#3a3a48");
    b.rect(108, 9, 4, 5, "#ffe08a");
    b.rect(109, 10, 2, 2, "#fff6c8");
    b.rect(2, 14, 2, 3, "#f2e2b0");
    roundel(b, 28, 16, 4);
  });
}

function cabBuf(): Buf {
  return outlined(30, 16, (b) => {
    b.rect(2, 6, 26, 7, "#2c2c34");
    b.rect(3, 5, 24, 1, "#4a4a56");
    b.rect(7, 2, 14, 6, "#2c2c34");
    b.rect(8, 3, 5, 4, "#bfe0ee");
    b.rect(14, 3, 6, 4, "#9ec8dc");
    b.rect(3, 7, 4, 3, "#bfe0ee");
    b.rect(22, 8, 4, 2, "#ffe08a");
    b.rect(9, 1, 8, 2, "#f2d36b");
    b.rect(11, 1, 4, 1, "#fff6c8");
    b.rect(5, 12, 5, 3, "#1a1a20");
    b.rect(20, 12, 5, 3, "#1a1a20");
    b.rect(6, 13, 3, 1, "#8a8a98");
    b.rect(21, 13, 3, 1, "#8a8a98");
    b.rect(1, 9, 2, 2, "#d9483f");
  });
}

function buildTube(): Scene {
  const sky = bake(VIEW_W, VIEW_H, (b) => {
    b.rect(0, 0, VIEW_W, VIEW_H, "#d4c4a6");
    b.rect(0, 0, VIEW_W, 44, "#241e28");
    for (let x = -10; x < VIEW_W; x += 40) {
      b.poly([[x, 44], [x + 20, 8], [x + 40, 44]], "#3a3040");
      b.poly([[x + 4, 44], [x + 20, 14], [x + 36, 44]], "#4c3e4c");
      for (let k = 0; k < 4; k++) b.rect(x + 8 + k * 6, 18 + k * 5, 5, 1, "#5a4a58");
      b.rect(x + 18, 6, 4, 3, "#c8b898");
    }
    for (let x = 6; x < VIEW_W; x += 30) {
      b.rect(x, 3, 20, 4, "#fff8e0");
      b.rect(x + 2, 4, 16, 2, "#ffffff");
      b.rect(x + 5, 7, 10, 2, "#f2e2b0");
    }
    b.rect(0, 44, VIEW_W, 4, "#1a1620");
    b.rect(0, 48, VIEW_W, 3, "#8a7a68");
    b.rect(0, 51, VIEW_W, 1, "#c8b898");
    for (let x = 16; x < VIEW_W; x += 48) {
      b.rect(x, 56, 18, 8, "#1d4f91");
      b.rect(x + 1, 57, 16, 6, "#f4efe4");
      b.rect(x + 3, 59, 12, 2, "#d9483f");
    }
    for (let y = 68; y < 146; y += 7) {
      for (let x = (Math.floor(y / 7) % 2) * 5; x < VIEW_W; x += 10) {
        const n = hash2(x, y, 3);
        b.rect(x, y, 8, 5, n > 0.88 ? "#fffaf0" : n > 0.7 ? "#f4ecdc" : "#efe6d2");
        b.rect(x, y, 8, 1, "#fffdf6");
        if (n < 0.08) b.set(x + 3, y + 2, "#e0d2b8");
      }
    }
    b.rect(0, 148, VIEW_W, 11, "#1d4f91");
    b.rect(0, 151, VIEW_W, 3, "#d9483f");
    b.rect(0, 148, VIEW_W, 1, "#3a78c8");
    b.rect(0, 159, VIEW_W, 37, "#d0c0a2");
    for (let y = 163; y < 190; y += 7) {
      for (let x = (Math.floor(y / 7) % 2) * 5; x < VIEW_W; x += 10) {
        b.rect(x, y, 8, 5, hash2(x, y, 9) > 0.8 ? "#efe4cc" : "#e4d6bc");
      }
    }
    b.rect(0, 190, VIEW_W, 6, "#b8a888");
    b.rect(0, 196, VIEW_W, VIEW_H - 196, "#c8b898");
  });
  const W = 960;
  const far = new Buf(W, 128);
  far.rect(0, 112, W, 16, "#c4b494");
  for (let i = 0; i < 12; i++) {
    const arch = outlined(68, 112, (b) => tubeArch(b, 2, 108), "#4a3a40");
    wrapStamp(far, arch, i * 80, 8);
  }
  const mid = new Buf(W, 120);
  for (let i = 0; i < 8; i++) {
    const x = 18 + i * 120;
    tubePillar(mid, x, 118);
    tubePoster(mid, x + 24, 52, i % 2 ? "#c45a48" : "#3a6a98", i % 2 ? "#f2d36b" : "#f07a8a");
    if (i % 2 === 0) {
      mid.rect(x + 54, 36, 52, 14, "#1d4f91");
      mid.rect(x + 56, 38, 48, 10, "#f4efe4");
      bufText(mid, "OXFORD", x + 58, 39, "#1d4f91");
      stationClock(mid, x + 96, 28);
    } else {
      mid.rect(x + 54, 40, 22, 26, "#2f4a38");
      mid.box(x + 54, 40, 22, 26, "#1a2a20");
      mid.rect(x + 57, 44, 16, 10, "#7aaa6a");
      mid.rect(x + 58, 56, 14, 1, "#f2e2b0");
      mid.rect(x + 58, 59, 10, 1, "#f2e2b0");
    }
  }
  const near = new Buf(W, 48);
  for (let i = 0; i < 6; i++) {
    const x = 20 + i * 160;
    tubeBench(near, x, 46);
    near.rect(x + 48, 30, 10, 16, "#3a4258");
    near.rect(x + 49, 28, 8, 3, "#2f3446");
    near.rect(x + 51, 32, 4, 2, "#8a90a0");
    if (i % 2 === 0) ticketMachine(near, x + 70, 46);
  }
  return {
    sky,
    clouds: [],
    layers: [
      { img: far.canvas(), speed: 0.06, y: 68 },
      { img: mid.canvas(), speed: 0.16, y: 78 },
      { img: near.canvas(), speed: 0.32, y: 150 },
    ],
  };
}

function sohoTheatre(b: Buf, x: number, base: number): void {
  const wall = "#8e3a48";
  const trim = "#f2d8a0";
  b.rect(x, base - 62, 78, 62, wall);
  b.rect(x, base - 62, 3, 62, "#b85a62");
  b.rect(x + 75, base - 62, 3, 62, "#6a2836");
  b.rect(x - 2, base - 66, 82, 5, trim);
  b.poly([[x + 8, base - 66], [x + 39, base - 82], [x + 70, base - 66]], trim);
  b.poly([[x + 14, base - 66], [x + 39, base - 78], [x + 64, base - 66]], "#e8c888");
  b.rect(x + 36, base - 88, 6, 6, P.GOLD);
  for (const cx of [x + 8, x + 24, x + 48, x + 64]) {
    b.rect(cx, base - 58, 6, 28, trim);
    b.rect(cx, base - 58, 2, 28, "#fff4d4");
    b.rect(cx - 1, base - 60, 8, 3, trim);
  }
  b.rect(x + 6, base - 28, 66, 10, "#2a2030");
  for (let i = 8; i < 70; i += 5) b.rect(x + i, base - 26, 3, 3, i % 10 === 0 ? "#fff6c8" : "#f2d36b");
  b.rect(x + 10, base - 24, 58, 4, "#f07a8a");
  bufText(b, "PALACE", x + 22, base - 23, "#2a2030");
  b.rect(x + 28, base - 16, 22, 16, "#3a2430");
  b.rect(x + 30, base - 14, 8, 14, "#5a3040");
  b.rect(x + 40, base - 14, 8, 14, "#5a3040");
  b.rect(x + 8, base - 16, 14, 12, "#f2d36b");
  b.rect(x + 56, base - 16, 14, 12, "#f07a8a");
  b.rect(x + 10, base - 14, 10, 8, "#2a2030");
  b.rect(x + 58, base - 14, 10, 8, "#2a2030");
}

function sohoFront(b: Buf, x: number, base: number, w: number, h: number, wall: string, dk: string, seed: number, neon: string): void {
  const top = base - h;
  b.rect(x, top, w, h, wall);
  b.rect(x + w - 3, top, 3, h, dk);
  b.rect(x, top, 1, h, "#e8a088");
  b.rect(x - 1, top - 2, w + 2, 3, "#f2d8a0");
  b.poly([[x, top - 2], [x + 5, top - 11], [x + w - 5, top - 11], [x + w, top - 2]], "#3a3450");
  b.rect(x + w - 9, top - 16, 5, 6, dk);
  const floors = Math.max(2, Math.floor((h - 18) / 13));
  for (let f = 0; f < floors; f++) {
    const fy = top + 4 + f * 13;
    for (let wx = x + 4; wx < x + w - 8; wx += 10) {
      const lit = hash2(wx, fy, seed) > 0.35;
      b.rect(wx, fy, 7, 9, "#f2d8a0");
      b.rect(wx + 1, fy + 1, 5, 7, lit ? "#f2c45a" : "#3a4a68");
      if (lit) b.rect(wx + 1, fy + 1, 2, 2, "#fff0b0");
      b.rect(wx + 3, fy + 1, 1, 7, "#f2d8a0");
    }
  }
  b.rect(x + 2, base - 16, w - 4, 16, "#2a2030");
  b.rect(x + 4, base - 14, w - 8, 8, neon);
  b.rect(x + 6, base - 12, w - 12, 2, "#fff6c8");
  b.rect(x + 6, base - 6, 8, 6, "#4a3040");
  if (hash2(seed, 4) > 0.45) {
    b.rect(x + w - 8, top + 8, 2, h - 20, "#2f3446");
    for (let y = top + 10; y < base - 18; y += 8) {
      b.rect(x + w - 14, y, 12, 1, "#2f3446");
      b.rect(x + w - 14, y, 1, 8, "#2f3446");
    }
  }
}

function pubSign(b: Buf, x: number, base: number): void {
  b.rect(x + 10, base - 36, 2, 14, "#2f3446");
  b.rect(x + 4, base - 38, 16, 2, "#2f3446");
  b.rect(x, base - 34, 22, 16, "#3a2430");
  b.box(x, base - 34, 22, 16, "#f2d36b");
  b.rect(x + 3, base - 30, 16, 3, "#f07a8a");
  b.rect(x + 3, base - 25, 10, 2, "#f2d36b");
  b.rect(x + 8, base - 18, 6, 8, "#2f3446");
}

function neonBlade(b: Buf, x: number, base: number, color: string): void {
  b.rect(x, base - 54, 10, 46, "#2a2030");
  b.box(x, base - 54, 10, 46, color);
  for (let i = 0; i < 4; i++) {
    b.rect(x + 3, base - 50 + i * 10, 4, 6, color);
    b.rect(x + 4, base - 49 + i * 10, 2, 2, "#fff6e0");
  }
}

function cafeSet(b: Buf, x: number, base: number): void {
  b.rect(x + 8, base - 28, 2, 20, "#2f3446");
  b.poly([[x, base - 28], [x + 9, base - 38], [x + 18, base - 28]], "#d9483f");
  b.poly([[x, base - 28], [x + 9, base - 38], [x + 6, base - 28]], "#f07a68");
  b.rect(x + 2, base - 12, 16, 2, "#8a5a48");
  b.rect(x + 4, base - 10, 2, 10, "#5a4038");
  b.rect(x + 14, base - 10, 2, 10, "#5a4038");
  b.rect(x + 20, base - 10, 8, 2, "#6a4a38");
  b.rect(x + 21, base - 8, 2, 8, "#3a2a28");
  b.rect(x + 26, base - 8, 2, 8, "#3a2a28");
  b.rect(x - 6, base - 10, 8, 2, "#6a4a38");
  b.rect(x - 5, base - 8, 2, 8, "#3a2a28");
  b.rect(x, base - 8, 2, 8, "#3a2a28");
}

function buildSoho(): Scene {
  const sky = skyBuf([
    [0, "#1c1838"],
    [22, "#2c2450"],
    [42, "#4a2e62"],
    [62, "#7a3e62"],
    [82, "#b45658"],
    [104, "#d87858"],
    [126, "#eea068"],
    [148, "#f6c080"],
    [170, "#f8d098"],
  ]).canvas();
  const clouds = [cloud(34, "#f0c0b0", "#c87870"), cloud(26, "#e8b0a4", "#b87068")];
  const W = 960;
  const far = new Buf(W, 120);
  skyline(far, 120, "#3a2e4c", "#5a4668", 11);
  for (const [tx, th] of [[80, 36], [240, 48], [430, 32], [610, 44], [800, 38]] as const) {
    far.rect(tx, 120 - th, 28, th, "#2e2640");
    far.poly([[tx, 120 - th], [tx + 14, 120 - th - 12], [tx + 28, 120 - th]], "#3a3050");
    far.rect(tx + 10, 120 - th - 16, 2, 6, "#f2d36b");
  }
  const mid = new Buf(W, 130);
  wrapStamp(mid, outlined(84, 96, (b) => sohoTheatre(b, 3, 94), "#2a2030"), 18, 34);
  const fronts: [number, number, number, string, string, string][] = [
    [108, 36, 58, "#3a4a78", "#28345a", "#f2d36b"],
    [150, 40, 66, "#c46a38", "#8e4a28", "#f07a8a"],
    [198, 34, 52, "#6a3a68", "#4a2850", "#7ad0e8"],
    [250, 42, 70, "#a84840", "#783028", "#f2d36b"],
    [470, 38, 60, "#3a5a68", "#284048", "#f07a8a"],
    [516, 36, 54, "#8e3a48", "#6a2836", "#f2d36b"],
    [560, 44, 68, "#c46a38", "#8e4a28", "#7ad0e8"],
    [612, 34, 50, "#3a4a78", "#28345a", "#f07a8a"],
    [700, 40, 64, "#6a3a68", "#4a2850", "#f2d36b"],
    [748, 38, 56, "#a84840", "#783028", "#7ad0e8"],
    [860, 42, 62, "#3a5a68", "#284048", "#f2d36b"],
    [910, 36, 54, "#8e3a48", "#6a2836", "#f07a8a"],
  ];
  fronts.forEach(([x, w, h, wall, dk, neon], i) => {
    const hb = outlined(w + 6, h + 20, (b) => sohoFront(b, 3, h + 18, w, h, wall, dk, 30 + i, neon));
    wrapStamp(mid, hb, x, 130 - hb.h);
  });
  wrapStamp(mid, outlined(84, 96, (b) => sohoTheatre(b, 3, 94), "#2a2030"), 360, 34);
  wrapStamp(mid, outlined(16, 62, (b) => neonBlade(b, 3, 60, "#f07a8a"), "#2a2030"), 300, 68);
  wrapStamp(mid, outlined(16, 62, (b) => neonBlade(b, 3, 60, "#7ad0e8"), "#2a2030"), 800, 68);
  wrapStamp(mid, outlined(26, 42, (b) => pubSign(b, 2, 40), "#2a2030"), 188, 88);
  wrapStamp(mid, outlined(26, 42, (b) => pubSign(b, 2, 40), "#2a2030"), 640, 88);
  wrapStamp(mid, outlined(26, 42, (b) => pubSign(b, 2, 40), "#2a2030"), 900, 88);
  const near = new Buf(W, 78);
  for (let i = 0; i < 8; i++) {
    const x = 8 + i * 120;
    wrapStamp(near, lampBuf(), x, 36);
    wrapStamp(near, cafeSetBuf(), x + 28, 28);
    if (i % 2 === 0) wrapStamp(near, phoneBuf(), x + 78, 42);
    near.rect(x + 18, 40, 1, 1, "#f2d36b");
  }
  for (let x = 16; x < W; x += 10) {
    const y = 34 + Math.round(Math.sin(x * 0.08) * 3);
    near.set(x, y, x % 20 < 10 ? "#f2d36b" : "#f07a8a");
    near.set(x, y + 1, "#fff6c8");
  }
  return {
    sky,
    clouds,
    layers: [
      { img: far.canvas(), speed: 0.05, y: 78 },
      { img: mid.canvas(), speed: 0.16, y: 68 },
      { img: near.canvas(), speed: 0.32, y: 120 },
    ],
  };
}

function cafeSetBuf(): Buf {
  return outlined(40, 42, (b) => cafeSet(b, 10, 40), "#2a2030");
}

function bakerHouse(b: Buf, x: number, base: number, w: number, h: number, kind: "cream" | "brick" | "white", seed: number): void {
  const wall = kind === "brick" ? "#b85a48" : kind === "white" ? "#f4eee2" : "#efe4cc";
  const dk = kind === "brick" ? "#8e4034" : "#d2c4aa";
  const trim = kind === "brick" ? "#f2e6d0" : "#f7f1e4";
  const top = base - h;
  b.rect(x, top, w, h, wall);
  b.rect(x + w - 3, top, 3, h, dk);
  if (kind === "brick") {
    for (let y = top + 2; y < base - 2; y += 4) {
      for (let xx = x + 1; xx < x + w - 3; xx += 8) b.rect(xx + ((y / 4) % 2) * 4, y, 6, 1, "#a04a3c");
    }
  }
  b.rect(x - 1, top - 2, w + 2, 3, trim);
  b.poly([[x, top - 2], [x + 4, top - 12], [x + w - 4, top - 12], [x + w, top - 2]], "#4a546c");
  b.rect(x + 4, top - 12, w - 8, 1, "#6a7490");
  b.rect(x + w - 10, top - 18, 5, 7, kind === "brick" ? "#8e4034" : "#c8b89a");
  b.rect(x + w - 11, top - 19, 7, 2, trim);
  b.rect(x + 6, top - 16, 4, 5, "#6a6258");
  const floors = Math.max(2, Math.floor((h - 16) / 14));
  for (let f = 0; f < floors; f++) {
    const fy = top + 5 + f * 14;
    if (f > 0) b.rect(x, fy - 3, w, 1, trim);
    for (let wx = x + 5; wx < x + w - 9; wx += 12) {
      b.rect(wx, fy, 8, 10, trim);
      b.rect(wx + 1, fy + 1, 6, 8, hash2(wx, fy, seed) > 0.4 ? "#8ab4cc" : "#6a8aa4");
      b.rect(wx + 1, fy + 1, 2, 2, "#d6eaf4");
      b.rect(wx + 4, fy + 1, 1, 8, trim);
      b.rect(wx + 1, fy + 5, 6, 1, trim);
    }
  }
  if (hash2(seed, 2) > 0.5) {
    b.rect(x + 8, base - 28, 16, 16, wall);
    b.rect(x + 8, base - 28, 16, 2, trim);
    b.rect(x + 10, base - 24, 12, 10, "#8ab4cc");
    b.rect(x + 15, base - 24, 1, 10, trim);
  }
  const door = hash2(seed, 8) > 0.5 ? "#2a2430" : "#3a5a48";
  b.rect(x + Math.floor(w / 2) - 5, base - 16, 10, 16, door);
  b.rect(x + Math.floor(w / 2) - 4, base - 18, 8, 3, trim);
  b.set(x + Math.floor(w / 2) + 2, base - 8, P.GOLD);
  b.rect(x + 2, base - 8, w - 4, 8, "#3a4258");
  for (let i = x + 3; i < x + w - 3; i += 3) b.rect(i, base - 8, 1, 7, "#56607a");
}

function house221(b: Buf, x: number, base: number): void {
  bakerHouse(b, x, base, 48, 72, "brick", 3);
  b.rect(x + 16, base - 22, 16, 22, "#1c1820");
  b.rect(x + 18, base - 20, 12, 18, "#2a2430");
  b.rect(x + 17, base - 26, 14, 5, "#f2e6d0");
  b.ellipse(x + 24, base - 26, 7, 4, "#f2e6d0");
  b.rect(x + 22, base - 28, 4, 3, "#8ab4cc");
  bufText(b, "221B", x + 14, base - 34, "#f2d36b");
  b.rect(x + 27, base - 12, 2, 2, P.GOLD);
  b.rect(x + 14, base - 2, 20, 2, "#c8b898");
}

function bakerStation(b: Buf, x: number, base: number): void {
  b.rect(x, base - 48, 86, 48, "#efe6d4");
  b.rect(x, base - 48, 86, 2, "#f7f1e4");
  b.rect(x + 82, base - 48, 4, 48, "#d2c4aa");
  b.rect(x - 2, base - 52, 90, 5, "#5a647c");
  b.rect(x + 8, base - 40, 70, 12, "#1d4f91");
  b.rect(x + 10, base - 38, 66, 8, "#f4efe4");
  bufText(b, "BAKER ST", x + 18, base - 37, "#1d4f91");
  roundel(b, x + 43, base - 58, 10);
  b.rect(x + 10, base - 24, 18, 24, "#3a4258");
  b.rect(x + 34, base - 24, 18, 24, "#3a4258");
  b.rect(x + 58, base - 24, 18, 24, "#3a4258");
  b.rect(x + 12, base - 22, 14, 16, "#bfe0ee");
  b.rect(x + 36, base - 22, 14, 16, "#bfe0ee");
  b.rect(x + 60, base - 22, 14, 16, "#bfe0ee");
  b.rect(x + 4, base - 6, 78, 6, "#c8b898");
}

function buildBaker(): Scene {
  const sky = skyBuf([
    [0, "#6e7e94"],
    [28, "#8290a4"],
    [54, "#96a2b2"],
    [82, "#aab4c0"],
    [110, "#c0c6ce"],
    [140, "#d4d4d2"],
    [168, "#e4e0d8"],
  ]).canvas();
  const clouds = [cloud(50, "#ececee", "#c8ccd2"), cloud(36, "#f2f2f4", "#d0d4da"), cloud(58, "#e6e8ec", "#c4c8d0")];
  const W = 960;
  const far = new Buf(W, 108);
  skyline(far, 108, "#9aa4b0", "#b8c0c8", 14);
  for (let x = 20; x < W; x += 46) {
    const h = 18 + Math.floor(hash2(x, 2, 4) * 16);
    far.rect(x, 108 - h, 16, h, "#8a94a0");
    far.rect(x + 4, 108 - h - 6, 4, 6, "#7a8490");
    far.rect(x + 10, 108 - h - 4, 3, 4, "#7a8490");
  }
  const mid = new Buf(W, 128);
  const terrace: { x: number; kind: "cream" | "brick" | "white" | "door" | "station"; w: number; h: number }[] = [
    { x: 0, kind: "cream", w: 46, h: 68 },
    { x: 48, kind: "brick", w: 50, h: 74 },
    { x: 100, kind: "door", w: 48, h: 72 },
    { x: 150, kind: "white", w: 46, h: 66 },
    { x: 198, kind: "brick", w: 48, h: 70 },
    { x: 248, kind: "cream", w: 50, h: 76 },
    { x: 300, kind: "station", w: 86, h: 48 },
    { x: 390, kind: "white", w: 46, h: 64 },
    { x: 438, kind: "brick", w: 50, h: 72 },
    { x: 490, kind: "cream", w: 48, h: 68 },
    { x: 540, kind: "door", w: 48, h: 72 },
    { x: 590, kind: "brick", w: 46, h: 74 },
    { x: 638, kind: "white", w: 50, h: 66 },
    { x: 690, kind: "station", w: 86, h: 48 },
    { x: 780, kind: "cream", w: 48, h: 70 },
    { x: 830, kind: "brick", w: 50, h: 76 },
    { x: 882, kind: "white", w: 46, h: 64 },
    { x: 930, kind: "cream", w: 46, h: 68 },
  ];
  terrace.forEach((plot, i) => {
    if (plot.kind === "door") {
      wrapStamp(mid, outlined(54, 96, (b) => house221(b, 3, 94), "#3a2a30"), plot.x, 128 - 96);
      return;
    }
    if (plot.kind === "station") {
      wrapStamp(mid, outlined(92, 78, (b) => bakerStation(b, 3, 76), "#3a3a48"), plot.x, 128 - 78);
      return;
    }
    const kind = plot.kind;
    if (kind !== "cream" && kind !== "brick" && kind !== "white") return;
    const hb = outlined(plot.w + 6, plot.h + 24, (b) => bakerHouse(b, 3, plot.h + 22, plot.w, plot.h, kind, 40 + i));
    wrapStamp(mid, hb, plot.x, 128 - hb.h);
  });
  const near = new Buf(W, 78);
  for (const [i, tx] of [36, 168, 430, 620, 860].entries()) {
    const t = treeBuf(50 + i, i % 2 ? "oak" : "round", 0.82);
    wrapStamp(near, t, tx, 78 - t.h);
  }
  for (let i = 0; i < 6; i++) {
    wrapStamp(near, lampBuf(), 90 + i * 150, 36);
    if (i % 2 === 1) wrapStamp(near, phoneBuf(), 128 + i * 150, 42);
  }
  near.rect(0, 70, W, 8, "#3a4258");
  for (let x = 0; x < W; x += 4) near.rect(x, 64, 1, 8, "#56607a");
  return {
    sky,
    clouds,
    layers: [
      { img: far.canvas(), speed: 0.05, y: 90 },
      { img: mid.canvas(), speed: 0.15, y: 70 },
      { img: near.canvas(), speed: 0.3, y: 120 },
    ],
  };
}

function parliament(b: Buf, x: number, base: number): void {
  const stone = "#d9b47a";
  const lt = "#efd29c";
  const dk = "#a8824e";
  const roof = "#3a4258";
  b.rect(x, base - 42, 150, 42, stone);
  b.rect(x, base - 42, 150, 2, lt);
  b.rect(x, base - 46, 150, 4, roof);
  for (let i = 4; i < 146; i += 8) {
    b.rect(i + x, base - 54, 2, 8, stone);
    b.set(i + x, base - 55, dk);
    b.rect(i + x + 2, base - 36, 3, 10, dk);
    b.rect(i + x + 2, base - 22, 3, 10, "#f2c45a");
    b.rect(i + x + 2, base - 22, 3, 1, "#fff0b0");
  }
  b.rect(x, base - 28, 150, 1, lt);
  b.rect(x + 8, base - 70, 16, 70, stone);
  b.rect(x + 8, base - 70, 3, 70, lt);
  b.rect(x + 6, base - 74, 20, 4, roof);
  b.poly([[x + 8, base - 74], [x + 16, base - 88], [x + 24, base - 74]], roof);
  b.rect(x + 15, base - 94, 2, 6, P.GOLD);
  b.rect(x + 126, base - 64, 14, 64, stone);
  b.rect(x + 124, base - 68, 18, 4, roof);
  b.poly([[x + 126, base - 68], [x + 133, base - 80], [x + 140, base - 68]], roof);
  for (const yy of [base - 58, base - 44, base - 30]) {
    b.rect(x + 12, yy, 8, 8, "#f2c45a");
    b.rect(x + 129, yy + 4, 8, 8, "#f2c45a");
  }
}

function abbey(b: Buf, x: number, base: number): void {
  const c = "#c8c0b0";
  const lt = "#e4dcc8";
  const dk = "#9a9080";
  b.rect(x + 16, base - 40, 52, 40, c);
  b.rect(x + 16, base - 40, 52, 2, lt);
  b.poly([[x + 16, base - 40], [x + 42, base - 54], [x + 68, base - 40]], lt);
  b.circle(x + 42, base - 28, 8, dk);
  b.circle(x + 42, base - 28, 6, "#f2c45a");
  b.circle(x + 42, base - 28, 3, "#fff0b0");
  for (const tx of [x, x + 68]) {
    b.rect(tx, base - 72, 18, 72, c);
    b.rect(tx, base - 72, 3, 72, lt);
    b.rect(tx + 15, base - 72, 3, 72, dk);
    b.rect(tx - 1, base - 76, 20, 4, "#5a647c");
    b.poly([[tx + 1, base - 76], [tx + 9, base - 90], [tx + 17, base - 76]], "#5a647c");
    b.rect(tx + 8, base - 96, 2, 6, P.GOLD);
    for (const yy of [base - 64, base - 48, base - 32]) {
      b.rect(tx + 5, yy, 8, 12, "#3a4258");
      b.poly([[tx + 5, yy], [tx + 9, yy - 4], [tx + 13, yy]], "#3a4258");
      b.rect(tx + 7, yy + 2, 4, 7, "#f2c45a");
    }
    b.rect(tx + 2, base - 20, 3, 16, dk);
    b.rect(tx + 13, base - 20, 3, 16, dk);
  }
  b.rect(x + 34, base - 16, 16, 16, "#3a3228");
  b.rect(x + 36, base - 14, 12, 14, "#5a4a40");
}

function westminsterBridge(b: Buf, x: number, base: number): void {
  const stone = "#d2c2a4";
  const lt = "#efe3d1";
  const dk = "#a89478";
  b.rect(x, base - 22, 168, 8, stone);
  b.rect(x, base - 22, 168, 2, lt);
  b.rect(x, base - 14, 168, 14, dk);
  for (let i = 0; i < 5; i++) {
    const ax = x + 10 + i * 32;
    b.rect(ax, base - 12, 24, 12, "#4e89a7");
    b.ellipse(ax + 12, base - 12, 12, 10, "#4e89a7");
    b.rect(ax - 3, base - 14, 5, 14, stone);
    b.rect(ax - 3, base - 14, 5, 2, lt);
  }
  b.rect(x + 160, base - 14, 5, 14, stone);
  for (let i = 8; i < 160; i += 16) {
    b.rect(x + i, base - 32, 2, 10, "#3a4258");
    b.rect(x + i - 2, base - 36, 6, 5, "#3a4258");
    b.rect(x + i - 1, base - 35, 4, 3, "#ffe08a");
  }
  b.rect(x, base - 24, 168, 2, "#3a4258");
  b.rect(x + 4, base - 20, 160, 1, lt);
}

function buildWestminster(): Scene {
  const sky = skyBuf([
    [0, "#3e5e90"],
    [22, "#5a72a4"],
    [42, "#8a7498"],
    [62, "#c07e74"],
    [84, "#e09868"],
    [108, "#f0b470"],
    [132, "#f6cc8c"],
    [156, "#fbe0b0"],
    [176, "#fce8c0"],
  ]).canvas();
  const clouds = [cloud(44, "#ffe8d0", "#e8b898"), cloud(32, "#fff0dc", "#ecc0a0"), cloud(50, "#ffe4cc", "#e0b090")];
  const W = 960;
  const far = new Buf(W, 120);
  skyline(far, 120, "#c4a8a0", "#d8c0b4", 17);
  wrapStamp(far, outlined(90, 100, (b) => abbey(b, 2, 98), "#8a8078"), 40, 20);
  wrapStamp(far, outlined(90, 100, (b) => abbey(b, 2, 98), "#8a8078"), 520, 20);
  const mid = new Buf(W, 150);
  wrapStamp(mid, outlined(156, 100, (b) => parliament(b, 3, 98), "#4a3a40"), 8, 50);
  wrapStamp(mid, outlined(140, 130, (b) => bigBen(b, 62, 129), "#4a3a40"), 150, 20);
  wrapStamp(mid, outlined(90, 100, (b) => abbey(b, 2, 98), "#5a5048"), 300, 50);
  wrapStamp(mid, outlined(156, 100, (b) => parliament(b, 3, 98), "#4a3a40"), 540, 50);
  wrapStamp(mid, outlined(140, 130, (b) => bigBen(b, 62, 129), "#4a3a40"), 690, 20);
  wrapStamp(mid, outlined(90, 100, (b) => abbey(b, 2, 98), "#5a5048"), 840, 50);
  const near = new Buf(W, 96);
  wrapStamp(near, outlined(174, 42, (b) => westminsterBridge(b, 3, 40), "#4a3a40"), 40, 48);
  wrapStamp(near, outlined(174, 42, (b) => westminsterBridge(b, 3, 40), "#4a3a40"), 520, 48);
  near.rect(0, 84, W, 12, "#c8b898");
  near.rect(0, 84, W, 2, "#efe3d1");
  for (let x = 0; x < W; x += 16) near.rect(x, 88, 14, 1, "#b8a888");
  for (let i = 0; i < 8; i++) {
    wrapStamp(near, gothicLamp(), 18 + i * 118, 40);
    if (i % 2 === 0) {
      const t = treeBuf(70 + i, "round", 0.78);
      wrapStamp(near, t, 52 + i * 118, 96 - t.h);
    }
    if (i % 3 === 1) wrapStamp(near, phoneBuf(), 90 + i * 118, 60);
  }
  return {
    sky,
    clouds,
    layers: [
      { img: far.canvas(), speed: 0.05, y: 78 },
      { img: mid.canvas(), speed: 0.12, y: 48 },
      { img: near.canvas(), speed: 0.28, y: 104 },
    ],
  };
}

const scenes = new Map<number, Scene>();
function scene(id: LevelId): Scene {
  let s = scenes.get(id);
  if (!s) {
    s = id === 1 ? buildThames() : id === 2 ? buildHyde() : id === 3 ? buildTube() : id === 4 ? buildSoho() : id === 5 ? buildBaker() : buildWestminster();
    scenes.set(id, s);
  }
  return s;
}

function drawLayer(ctx: Ctx, l: Layer, cam: number): void {
  const w = l.img.width;
  const off = Math.floor(((cam * l.speed) % w + w) % w);
  ctx.drawImage(l.img, -off, l.y);
  if (w - off < VIEW_W) ctx.drawImage(l.img, w - off, l.y);
}

const waterCache = new Map<number, HTMLCanvasElement>();
function riverBand(id: LevelId): HTMLCanvasElement {
  let img = waterCache.get(id);
  if (!img) {
    img = bake(VIEW_W, 40, (b) => {
      if (id === 3) {
        b.rect(0, 0, VIEW_W, 40, "#c8b898");
        for (let y = 6; y < 28; y += 6) {
          for (let x = (y % 12); x < VIEW_W; x += 10) b.rect(x, y, 8, 4, "#d8c8a8");
        }
        b.rect(0, 0, VIEW_W, 3, "#efe6d2");
        b.rect(0, 3, VIEW_W, 2, "#e0c04a");
        b.rect(0, 5, VIEW_W, 1, "#c8a030");
        for (let x = 2; x < VIEW_W; x += 6) b.rect(x, 8, 3, 2, "#f2d36b");
        b.rect(0, 28, VIEW_W, 12, "#b8a888");
        return;
      }
      if (id === 4) {
        b.rect(0, 0, VIEW_W, 40, "#5a4a46");
        b.rect(0, 0, VIEW_W, 3, "#8a7068");
        for (let y = 5; y < 36; y += 4) {
          for (let x = y % 8; x < VIEW_W; x += 8) {
            b.rect(x, y, 6, 2, hash2(x, y, 4) > 0.5 ? "#6a5852" : "#4e403c");
            if (hash2(x, y, 7) > 0.82) b.rect(x + 1, y, 3, 1, "#8a7870");
          }
        }
        return;
      }
      if (id === 5) {
        b.rect(0, 0, VIEW_W, 40, "#c8b8a0");
        b.rect(0, 0, VIEW_W, 3, "#e4d2b4");
        b.rect(0, 3, VIEW_W, 1, "#a89070");
        for (let y = 6; y < 36; y += 8) {
          for (let x = (y % 16); x < VIEW_W; x += 18) {
            b.rect(x, y, 16, 6, hash2(x, y, 5) > 0.5 ? "#d2c2a8" : "#c0b094");
            b.rect(x, y, 16, 1, "#e0d0b4");
          }
        }
        return;
      }
      const thames = id === 1 || id === 6;
      const top = thames ? "#6aa2c0" : "#6ab0d0";
      const mid = thames ? "#4e89a7" : "#4f9cc0";
      b.rect(0, 0, VIEW_W, 3, thames ? "#d8c4a8" : "#7ab05a");
      b.rect(0, 3, VIEW_W, 1, thames ? "#a89480" : "#4f8a48");
      b.rect(0, 4, VIEW_W, 36, mid);
      b.rect(0, 4, VIEW_W, 4, top);
      b.blend(0, 8, VIEW_W, 4, top, mid);
    });
    waterCache.set(id, img);
  }
  return img;
}

let trainImg: HTMLCanvasElement | null = null;
let cabImg: HTMLCanvasElement | null = null;
function tubeTrainSprite(): HTMLCanvasElement {
  trainImg ??= tubeTrainBuf().canvas();
  return trainImg;
}
function cabSprite(): HTMLCanvasElement {
  cabImg ??= cabBuf().canvas();
  return cabImg;
}

export function drawBackdrop(ctx: Ctx, id: LevelId, cam: number, t: number): void {
  const s = scene(id);
  const props = getProps();
  ctx.drawImage(s.sky, 0, 0);
  if (id === 2) {
    const sx = 400 - Math.round((cam * 0.02) % 40);
    rect(ctx, sx - 6, 30, 12, 12, "#fff3b0");
    rect(ctx, sx - 8, 32, 16, 8, "#fff3b0");
    rect(ctx, sx - 4, 28, 8, 16, "#fff3b0");
    rect(ctx, sx - 4, 32, 8, 8, "#fffbe0");
  }
  if (id === 4) {
    rect(ctx, 392, 28, 10, 10, "#f6e8c8");
    rect(ctx, 394, 26, 6, 14, "#f6e8c8");
    rect(ctx, 390, 30, 14, 6, "#f6e8c8");
    rect(ctx, 396, 30, 4, 4, "#fff8e8");
    for (let i = 0; i < 22; i++) {
      const x = (i * 47 + 13) % VIEW_W;
      const y = 18 + ((i * 19) % 52);
      if (Math.floor(t * 2 + i) % 7 !== 0) rect(ctx, x, y, 1, 1, i % 3 ? "#f6e8c8" : "#fff6e0");
    }
  }
  if (id === 6) {
    const sx = 86 - Math.round((cam * 0.015) % 24);
    rect(ctx, sx - 8, 78, 16, 16, "#ffe08a");
    rect(ctx, sx - 10, 82, 20, 8, "#ffe08a");
    rect(ctx, sx - 6, 76, 12, 20, "#ffe08a");
    rect(ctx, sx - 5, 81, 10, 10, "#fff3b0");
  }
  if (id !== 3) {
    for (let i = 0; i < 3; i++) {
      const bx = Math.round(((((i * 170 + t * 10 - cam * 0.05) % 600) + 600) % 600) - 60);
      const by = 58 + i * 17 + Math.round(Math.sin(t * 2 + i) * 2);
      const up = Math.floor(t * 4 + i) % 2;
      const c = id === 1 || id === 6 ? "#6a5a6a" : id === 4 ? "#3a2a40" : "#4a5a70";
      rect(ctx, bx, by, 1, 1, c);
      rect(ctx, bx - 1, by - up, 1, 1, c);
      rect(ctx, bx + 1, by - up, 1, 1, c);
      rect(ctx, bx - 2, by - 1 + up, 1, 1, c);
      rect(ctx, bx + 2, by - 1 + up, 1, 1, c);
    }
  }
  if (s.clouds.length) {
    for (let i = 0; i < 7; i++) {
      const img = s.clouds[i % s.clouds.length]!;
      const span = VIEW_W + 120;
      const x = ((((i * 97 - cam * 0.04 + t * (2 + (i % 3))) % span) + span) % span) - 60;
      const y = id === 4 ? 22 + ((i * 29) % 48) : 30 + ((i * 37) % 70);
      blit(ctx, img, x, y);
    }
  }
  drawLayer(ctx, s.layers[0]!, cam);
  drawLayer(ctx, s.layers[1]!, cam);
  drawLayer(ctx, s.layers[2]!, cam);
  ctx.drawImage(riverBand(id), 0, 196);
  if (id === 1) {
    const busX = ((((t * 14 - cam * 0.3) % 900) + 900) % 900) - 60;
    blit(ctx, props.bus, busX, 180);
  } else if (id === 2) {
    const swanX = ((((160 + t * 5 - cam * 0.35) % 640) + 640) % 640) - 40;
    blit(ctx, props.swan, swanX, 201);
    const sailX = ((((420 - t * 4 - cam * 0.35) % 700) + 700) % 700) - 40;
    blit(ctx, props.sail, sailX, 192, true);
  } else if (id === 3) {
    const trainX = ((((t * 28 - cam * 0.45) % 1100) + 1100) % 1100) - 120;
    blit(ctx, tubeTrainSprite(), trainX, 164);
  } else if (id === 4 || id === 5) {
    const cabX = ((((t * 16 - cam * 0.28) % 860) + 860) % 860) - 50;
    blit(ctx, cabSprite(), cabX, 182);
  } else if (id === 6) {
    const busX = ((((t * 12 - cam * 0.3) % 900) + 900) % 900) - 60;
    blit(ctx, props.bus, busX, 180);
    const boatX = ((((200 + t * 6 - cam * 0.35) % 720) + 720) % 720) - 40;
    blit(ctx, props.sail, boatX, 192);
  }
  if (id === 1 || id === 2 || id === 6) {
    for (let i = 0; i < 18; i++) {
      const x = ((((i * 53 - cam * 0.4 + Math.floor(t * 2) * 3) % VIEW_W) + VIEW_W) % VIEW_W);
      const y = 203 + ((i * 7) % 14);
      rect(ctx, x, y, 4 + (i % 3) * 2, 1, id === 2 ? "#b4e0f0" : "#9cc8dc");
    }
  }
}
