import { VIEW_H, VIEW_W } from "../constants";
import type { LevelId } from "../types";
import * as P from "./palette";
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

function buildTube(): Scene {
  const sky = bake(VIEW_W, VIEW_H, (b) => {
    b.rect(0, 0, VIEW_W, VIEW_H, "#3a4258");
    b.rect(0, 0, VIEW_W, 28, "#2a3144");
    for (let x = 0; x < VIEW_W; x += 16) {
      b.rect(x, 4, 12, 3, "#efe6d2");
      b.rect(x + 2, 5, 8, 1, "#fff6e0");
    }
    b.rect(0, 28, VIEW_W, 2, "#1e2433");
    b.rect(0, 30, VIEW_W, 70, "#d8c8a8");
    for (let y = 34; y < 96; y += 8) {
      for (let x = (y % 16); x < VIEW_W; x += 10) b.rect(x, y, 8, 6, "#efe6d2");
    }
    b.rect(0, 96, VIEW_W, 8, "#2f4a78");
    b.rect(0, 98, VIEW_W, 2, "#d9483f");
    b.rect(0, 104, VIEW_W, 92, "#c8b898");
    b.rect(0, 196, VIEW_W, 28, "#b8a888");
  });
  const W = 960;
  const far = new Buf(W, 90);
  for (let x = 0; x < W; x += 48) {
    far.rect(x + 8, 20, 28, 50, "#efe6d2");
    far.box(x + 8, 20, 28, 50, "#8a7a60");
    far.rect(x + 12, 28, 20, 8, "#2f4a78");
    far.rect(x + 14, 30, 16, 4, "#f2e2b0");
  }
  const mid = new Buf(W, 100);
  for (let x = 20; x < W; x += 70) {
    mid.rect(x, 18, 8, 82, "#8a8070");
    mid.rect(x + 1, 18, 2, 82, "#b0a898");
    mid.rect(x - 4, 14, 16, 6, "#6a6258");
    mid.rect(x + 16, 40, 36, 22, "#2f4a78");
    mid.rect(x + 18, 44, 32, 6, "#f2e2b0");
    mid.rect(x + 18, 52, 20, 2, "#d9483f");
  }
  const near = new Buf(W, 70);
  for (let x = 0; x < W; x += 90) {
    near.rect(x + 10, 36, 40, 8, "#6a5a48");
    near.rect(x + 12, 28, 36, 8, "#8a6a48");
    near.rect(x + 14, 44, 4, 18, "#3a3228");
    near.rect(x + 42, 44, 4, 18, "#3a3228");
    near.rect(x + 60, 20, 6, 42, "#2f3446");
    near.rect(x + 58, 16, 10, 6, "#f2e2b0");
  }
  return {
    sky,
    clouds: [],
    layers: [
      { img: far.canvas(), speed: 0.08, y: 108 },
      { img: mid.canvas(), speed: 0.18, y: 100 },
      { img: near.canvas(), speed: 0.34, y: 154 },
    ],
  };
}

function buildSoho(): Scene {
  const sky = skyBuf([
    [0, "#2a2448"],
    [28, "#3a2e58"],
    [52, "#5a3a68"],
    [74, "#8a4a62"],
    [96, "#c46a58"],
    [118, "#e09068"],
    [142, "#f0b078"],
    [168, "#f6c890"],
  ]).canvas();
  const clouds = [cloud(36, "#f0c8b0", "#c88878"), cloud(28, "#e8b8a8", "#c08070")];
  const W = 960;
  const far = new Buf(W, 110);
  skyline(far, 110, "#4a3a58", "#6a5470", 11);
  const mid = new Buf(W, 120);
  const fronts: [number, number, string, string][] = [
    [8, 54, "#8e3a48", "#6a2836"],
    [70, 62, "#3a4a78", "#28345a"],
    [140, 48, "#c46a38", "#8e4a28"],
    [210, 58, "#6a3a68", "#4a2850"],
    [290, 50, "#a84840", "#783028"],
    [370, 64, "#3a5a68", "#284048"],
    [460, 52, "#8e3a48", "#6a2836"],
    [540, 60, "#c46a38", "#8e4a28"],
    [630, 48, "#3a4a78", "#28345a"],
    [710, 56, "#6a3a68", "#4a2850"],
    [800, 62, "#a84840", "#783028"],
    [880, 50, "#3a5a68", "#284048"],
  ];
  fronts.forEach(([x, h, wall, dk], i) => {
    const hb = outlined(46, h + 8, (b) => {
      townhouse(b, 3, h + 7, 40, h, wall, dk, 30 + i, false, "#f2d8a0");
      b.rect(6, h - 18, 28, 8, i % 2 ? "#f2d36b" : "#f07a8a");
      b.rect(8, h - 16, 24, 4, "#2a2030");
    });
    wrapStamp(mid, hb, x, 120 - hb.h);
  });
  const near = new Buf(W, 90);
  for (let x = 0; x < W; x += 80) {
    near.rect(x + 10, 50, 4, 40, "#2f3446");
    near.rect(x + 6, 42, 12, 10, "#f2d36b");
    near.rect(x + 30, 62, 36, 10, "#5a4038");
    near.rect(x + 32, 58, 32, 6, "#8a5a48");
  }
  return {
    sky,
    clouds,
    layers: [
      { img: far.canvas(), speed: 0.05, y: 86 },
      { img: mid.canvas(), speed: 0.16, y: 78 },
      { img: near.canvas(), speed: 0.32, y: 134 },
    ],
  };
}

function buildBaker(): Scene {
  const sky = skyBuf([
    [0, "#7a8aa0"],
    [30, "#8a98ac"],
    [56, "#9aa8b8"],
    [84, "#aeb8c4"],
    [112, "#c2c8d0"],
    [142, "#d4d6d8"],
    [170, "#e4e2dc"],
  ]).canvas();
  const clouds = [cloud(48, "#e8e8ea", "#c8ccd2"), cloud(34, "#f0f0f2", "#d0d4da"), cloud(56, "#e4e6ea", "#c4c8d0")];
  const W = 960;
  const far = new Buf(W, 100);
  skyline(far, 100, "#9aa4b0", "#b8c0c8", 14);
  const mid = new Buf(W, 120);
  for (let i = 0; i < 10; i++) {
    const hb = outlined(58, 78, (b) => townhouse(b, 3, 77, 52, 64, i % 2 ? "#f2ead8" : "#e8dcc4", i % 2 ? "#d2c6ae" : "#c8b89a", 40 + i, false, "#f6f0e4"));
    wrapStamp(mid, hb, 8 + i * 96, 120 - hb.h);
  }
  const near = new Buf(W, 100);
  for (let i = 0; i < 8; i++) {
    const t = treeBuf(50 + i, i % 2 ? "round" : "oak", 0.9);
    wrapStamp(near, t, 20 + i * 120, 100 - t.h);
  }
  for (let x = 70; x < W; x += 120) {
    near.rect(x, 78, 3, 22, "#2f3446");
    near.rect(x - 3, 72, 9, 8, "#f2e2b0");
  }
  return {
    sky,
    clouds,
    layers: [
      { img: far.canvas(), speed: 0.05, y: 96 },
      { img: mid.canvas(), speed: 0.16, y: 78 },
      { img: near.canvas(), speed: 0.3, y: 124 },
    ],
  };
}

function buildWestminster(): Scene {
  const sky = skyBuf([
    [0, "#4a6a98"],
    [24, "#6a7aaa"],
    [46, "#9a7a98"],
    [68, "#c88878"],
    [90, "#e0a070"],
    [114, "#f0b878"],
    [140, "#f6cc90"],
    [168, "#fbe0b0"],
  ]).canvas();
  const clouds = [cloud(42, "#ffe8d0", "#e8b898"), cloud(30, "#fff0dc", "#ecc0a0")];
  const W = 960;
  const far = new Buf(W, 120);
  skyline(far, 120, "#c4a8a0", "#d8c0b4", 17);
  const mid = new Buf(W, 140);
  wrapStamp(mid, outlined(140, 130, (b) => bigBen(b, 62, 129), "#4a3a40"), 40, 10);
  wrapStamp(mid, outlined(140, 130, (b) => bigBen(b, 62, 129), "#4a3a40"), 520, 10);
  wrapStamp(mid, outlined(170, 90, (b) => towerBridge(b, 39, 89), "#4a3a40"), 280, 50);
  const near = new Buf(W, 90);
  for (let i = 0; i < 6; i++) {
    const hb = outlined(70, 50, (b) => townhouse(b, 3, 49, 64, 40, "#d8c8a8", "#b8a888", 60 + i, false));
    wrapStamp(near, hb, 20 + i * 160, 90 - hb.h);
  }
  return {
    sky,
    clouds,
    layers: [
      { img: far.canvas(), speed: 0.05, y: 84 },
      { img: mid.canvas(), speed: 0.12, y: 58 },
      { img: near.canvas(), speed: 0.28, y: 134 },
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
        b.rect(0, 0, VIEW_W, 3, "#efe6d2");
        b.rect(0, 3, VIEW_W, 2, "#c8a84a");
        for (let x = 0; x < VIEW_W; x += 8) b.rect(x, 8, 6, 1, "#b0a080");
        return;
      }
      if (id === 4) {
        b.rect(0, 0, VIEW_W, 40, "#6a5850");
        b.rect(0, 0, VIEW_W, 3, "#8a7068");
        for (let y = 6; y < 36; y += 4) {
          for (let x = (y % 8); x < VIEW_W; x += 8) b.rect(x, y, 6, 2, "#5a4a44");
        }
        return;
      }
      if (id === 5) {
        b.rect(0, 0, VIEW_W, 40, "#c8b8a0");
        b.rect(0, 0, VIEW_W, 3, "#e4d2b4");
        b.rect(0, 3, VIEW_W, 1, "#a89070");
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

export function drawBackdrop(ctx: Ctx, id: LevelId, cam: number, t: number): void {
  const s = scene(id);
  const props = getProps();
  ctx.drawImage(s.sky, 0, 0);
  if (id === 2) {
    // morning sun
    const sx = 400 - Math.round((cam * 0.02) % 40);
    rect(ctx, sx - 6, 30, 12, 12, "#fff3b0");
    rect(ctx, sx - 8, 32, 16, 8, "#fff3b0");
    rect(ctx, sx - 4, 28, 8, 16, "#fff3b0");
    rect(ctx, sx - 4, 32, 8, 8, "#fffbe0");
  }
  // distant birds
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
      const y = 30 + ((i * 37) % 70);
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
    const trainX = ((((t * 28 - cam * 0.45) % 1100) + 1100) % 1100) - 80;
    rect(ctx, trainX, 168, 70, 22, "#d9483f");
    rect(ctx, trainX, 168, 70, 3, "#f07a68");
    rect(ctx, trainX + 6, 173, 12, 8, "#bfe0ee");
    rect(ctx, trainX + 24, 173, 12, 8, "#bfe0ee");
    rect(ctx, trainX + 42, 173, 12, 8, "#bfe0ee");
    rect(ctx, trainX, 186, 70, 4, "#3a3a48");
  } else if (id === 6) {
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
