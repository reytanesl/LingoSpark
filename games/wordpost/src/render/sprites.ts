import { bufText } from "./font";
import * as P from "./palette";
import { bake, Buf, fromGrid, hash2 } from "./pix";

type Img = HTMLCanvasElement;

function icon(rows: readonly string[], pal: Record<string, string>, outline = true): Img {
  const g = fromGrid(rows, pal);
  if (!outline) return g.canvas();
  const b = new Buf(g.w + 2, g.h + 2);
  b.stamp(g, 1, 1);
  return b.outline(P.INK).canvas();
}

const heartRows = [".rr.rr.", "rlrrrrr", "rrrrrrr", ".rrrrd.", "..rrd..", "...d..."];
const coinRows = [
  [".yyy.", "ylyyy", "ylydy", "ylydy", "ylydy", "yyydy", ".ddd."],
  [".yy.", "ylyy", "lydy", "lydy", "lydy", "yydy", ".dd."],
  ["yy", "ly", "ly", "ly", "ly", "yd", "dd"],
];

export interface Icons {
  heart: Img;
  heartEmpty: Img;
  coin: Img[];
  speaker: Img;
  speakerOff: Img;
  parcel: Img;
  padlock: Img;
  map: Img;
  star: Img;
  starEmpty: Img;
  play: Img;
  cross: Img;
  folder: Img;
  clip: Img;
  roundel: Img;
  sparkle: Img;
}

let icons: Icons | null = null;
export function getIcons(): Icons {
  if (icons) return icons;
  const coinPal = { y: "#f2b544", l: "#ffe58a", d: "#b9802c" };
  const coins = coinRows.map((rows) => {
    const g = fromGrid(rows, coinPal);
    const b = new Buf(7, 9);
    b.stamp(g, 1 + Math.floor((5 - g.w) / 2), 1);
    return b.outline(P.INK).canvas();
  });
  icons = {
    heart: icon(heartRows, { r: "#e0453f", l: "#ff9a8a", d: "#a52c33" }),
    heartEmpty: icon(heartRows, { r: "#5a4a56", l: "#6e5e6a", d: "#463a44" }),
    coin: [coins[0]!, coins[1]!, coins[2]!, coins[1]!],
    speaker: icon(["...w...", "..ww.w.", "wwww..w", "wwww..w", "wwww..w", "..ww.w.", "...w..."], { w: P.WHITE }, false),
    speakerOff: icon(["...w...", "..ww...", "wwww.r.", "wwwwr.r", "wwww.r.", "..ww...", "...w..."], { w: P.WHITE, r: "#ffd0c8" }, false),
    parcel: icon(["bbbbbbb", "bbbtbbb", "ttttttt", "bbbtbbb", "bbbtbbd", "ddddtdd"], { b: "#d39a5a", t: "#f2dca8", d: "#9a6236" }),
    padlock: icon([".sss.", "s...s", "s...s", "ggggg", "ggdgg", "ggdgg", "ggggg"], { s: "#c8ccd8", g: "#e8e0cc", d: P.INK }, false),
    map: icon(["aabbaa", "aabbaa", "arbbaa", "aabrba", "aabbaa"], { a: "#f2e6c8", b: "#d8c49c", r: "#d9483f" }),
    star: icon(["....y....", "....y....", "...yly...", "yyyylyyyy", ".yyyyyyy.", "..yyyyy..", "..yydyy..", ".yy...yy.", ".y.....y."], { y: "#f2b544", l: "#ffe58a", d: "#c88a2c" }),
    starEmpty: icon(["....y....", "....y....", "...yyy...", "yyyyyyyyy", ".yyyyyyy.", "..yyyyy..", "..yyyyy..", ".yy...yy.", ".y.....y."], { y: "#5a4a56" }),
    play: icon(["w...", "ww..", "www.", "wwww", "www.", "ww..", "w..."], { w: P.WHITE }, false),
    cross: icon(["w...w", ".w.w.", "..w..", ".w.w.", "w...w"], { w: P.WHITE }, false),
    folder: icon(["yy....", "yyyyyy", "llllll", "yyyyyy", "yyyyyy"], { y: "#f2b544", l: "#ffe58a" }),
    clip: icon([".cc.", "wwww", "wddw", "wwww", "wddw", "wwww"], { c: "#8a90a8", w: P.WHITE, d: "#8a90a8" }),
    roundel: bake(11, 11, (b) => {
      b.circle(5.5, 5.5, 5.5, P.INK);
      b.circle(5.5, 5.5, 4.6, "#d9483f");
      b.circle(5.5, 5.5, 2.4, P.WHITE);
      b.rect(0, 4, 11, 3, P.INK);
      b.rect(1, 5, 9, 1, "#2f5aa8");
    }),
    sparkle: icon(["..w..", "..w..", "wwwww", "..w..", "..w.."], { w: "#fff6c0" }, false),
  };
  return icons;
}

/* ---------- scenery props ---------- */

export function treeBuf(seed: number, kind: "oak" | "cherry" | "round" = "round", scale = 1): Buf {
  const w = Math.round(26 * scale);
  const h = Math.round(32 * scale);
  const b = new Buf(w, h);
  const cx = w / 2;
  const trunkW = Math.max(2, Math.round(3 * scale));
  b.rect(cx - trunkW / 2, h * 0.55, trunkW, h * 0.45 - 1, "#7a4e32");
  b.rect(cx - trunkW / 2, h * 0.55, 1, h * 0.45 - 1, "#5a3624");
  const pal =
    kind === "cherry"
      ? ["#f2a8c0", "#ffd0de", "#d07a9a", "#b05a80"]
      : kind === "oak"
        ? ["#4f8a48", "#7cb25a", "#386a3c", "#2c5432"]
        : [P.LEAF, P.LEAF_LT, P.LEAF_DK, "#335f3a"];
  const [mid, lt, dk, deep] = pal as [string, string, string, string];
  const blobs: [number, number, number][] = [
    [0, 0.36, 0.36],
    [-0.22, 0.46, 0.26],
    [0.22, 0.46, 0.26],
    [-0.1, 0.24, 0.24],
    [0.14, 0.26, 0.22],
  ];
  for (const [bx, by, br] of blobs) {
    const j = (hash2(seed, bx * 100, 3) - 0.5) * 2;
    b.circle(cx + bx * w + j, by * h, br * w, dk);
  }
  for (const [bx, by, br] of blobs) {
    const j = (hash2(seed, bx * 100, 3) - 0.5) * 2;
    b.circle(cx + bx * w + j - 1, by * h - 1, br * w * 0.82, mid);
  }
  for (const [bx, by, br] of blobs.slice(0, 4)) {
    b.circle(cx + bx * w - br * w * 0.3, by * h - br * w * 0.35, br * w * 0.38, lt);
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = b.get(x, y);
      if (!v || y > h * 0.75) continue;
      const n = hash2(x, y, seed);
      if (n < 0.07) b.set(x, y, kind === "cherry" ? "#fff0f4" : lt);
      else if (n > 0.93 && y > h * 0.35) b.set(x, y, deep);
    }
  }
  return b.outline(P.INK);
}

export function phoneBox(): Img {
  return bake(18, 34, (b) => {
    b.rect(2, 4, 14, 28, "#d8403a");
    b.rect(3, 2, 12, 2, "#d8403a");
    b.rect(5, 1, 8, 1, "#d8403a");
    b.rect(2, 4, 2, 28, "#f06a5c");
    b.rect(14, 4, 2, 28, "#a42c30");
    b.rect(4, 5, 10, 3, "#f6ecd8");
    b.rect(5, 6, 8, 1, "#3a2a30");
    b.rect(4, 9, 10, 19, "#a42c30");
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 3; col++) {
        b.rect(5 + col * 3, 10 + row * 3, 2, 2, (row + col) % 3 === 0 ? "#e6f4fa" : "#9cc6dc");
      }
    }
    b.rect(4, 29, 10, 1, "#a42c30");
    b.rect(1, 31, 16, 2, "#7a2228");
    b.outline(P.INK);
  });
}

export function lampPost(): Img {
  return bake(11, 40, (b) => {
    const iron = "#2f3446";
    const hi = "#4c5470";
    b.rect(5, 9, 2, 28, iron);
    b.rect(5, 9, 1, 28, hi);
    b.rect(4, 34, 4, 4, iron);
    b.rect(3, 37, 6, 2, iron);
    b.rect(4, 14, 4, 1, iron);
    b.rect(3, 3, 6, 6, iron);
    b.rect(4, 4, 4, 4, "#ffe08a");
    b.rect(4, 4, 1, 4, "#fff6c8");
    b.rect(6, 4, 1, 4, "#f2b544");
    b.rect(2, 2, 8, 1, iron);
    b.rect(4, 1, 4, 1, iron);
    b.rect(4, 9, 4, 1, iron);
    b.outline(P.INK);
  });
}

export function planter(w = 22, flowers = false): Img {
  return bake(w + 2, 14, (b) => {
    b.rect(1, 6, w, 7, P.BRICK);
    for (let x = 1; x < w; x += 6) b.rect(x + 2, 9, 1, 4, P.BRICK_DK);
    b.rect(1, 10, w, 1, P.BRICK_DK);
    b.rect(1, 5, w, 2, P.STONE_LT);
    b.rect(1, 7, w, 1, P.STONE_DK);
    for (let x = 2; x < w; x += 3) {
      const n = hash2(x, w, 5);
      b.rect(x, 3 + Math.floor(n * 2), 3, 3, n > 0.5 ? P.LEAF : P.LEAF_DK);
      b.set(x + 1, 3, P.LEAF_LT);
      if (flowers) b.set(x + 1, 2 + (x % 2), ["#f07a8a", "#ffd35a", "#c08ae0", "#ffffff"][x % 4]!);
      if (n > 0.7) b.rect(x + 1, 7, 1, 3, P.LEAF_DK);
    }
    b.outline(P.INK);
  });
}

export function ledge(w: number, theme: 1 | 2 | 3): Img {
  return bake(w + 2, 20, (b) => {
    const base = theme === 1 ? P.BRICK : theme === 3 ? "#d8c8a8" : "#9a8f80";
    const dk = theme === 1 ? P.BRICK_DK : theme === 3 ? "#b8a888" : "#766c62";
    b.rect(1, 3, w, 8, base);
    for (let y = 5; y < 11; y += 3) {
      b.rect(1, y + 2, w, 1, dk);
      for (let x = 1 + ((y / 3) % 2) * 4; x < w; x += 8) b.rect(x, y, 1, 2, dk);
    }
    const cap = theme === 2 ? P.GRASS : theme === 3 ? "#efe6d2" : P.STONE_LT;
    b.rect(1, 1, w, 3, cap);
    b.rect(1, 3, w, 1, theme === 2 ? P.GRASS_DK : theme === 3 ? "#c8a84a" : P.STONE_DK);
    if (theme === 2) b.rect(1, 1, w, 1, P.GRASS_LT);
    for (let x = 3; x < w - 2; x += 7 + Math.floor(hash2(x, w, 9) * 6)) {
      const len = 4 + Math.floor(hash2(x, 2, w) * 10);
      for (let i = 0; i < len; i++) {
        const vx = x + (i % 4 === 2 ? 1 : 0);
        b.set(vx, 2 + i, P.LEAF_DK);
        if (i % 3 === 0) b.rect(vx - 1, 2 + i, 3, 2, i % 2 ? P.LEAF : P.LEAF_LT);
      }
      if (theme === 2) b.set(x, 1, "#f07a8a");
    }
    b.outline(P.INK);
  });
}

export function awning(w: number, squash: boolean): Img {
  return bake(w + 2, 22, (b) => {
    const top = squash ? 4 : 1;
    // poles down to the promenade
    for (const px of [3, w - 3]) {
      b.rect(px, top + 6, 2, 21 - top - 6, "#5a3624");
      b.rect(px, top + 6, 1, 21 - top - 6, "#8a5634");
    }
    // little café table beneath
    const mid = Math.round(w / 2) + 1;
    b.rect(mid - 5, 14, 10, 2, "#f4f0e4");
    b.rect(mid - 1, 16, 2, 5, "#3a3f54");
    b.rect(mid - 3, 20, 6, 1, "#3a3f54");
    b.rect(mid - 2, 12, 2, 2, "#c25a45");
    for (let x = 0; x < w; x++) {
      const red = Math.floor(x / 4) % 2 === 0;
      const c = red ? "#d9483f" : "#fbf0dc";
      const d = red ? "#a42c30" : "#d8c8b0";
      b.rect(1 + x, top, 1, 7, c);
      b.rect(1 + x, top + 5, 1, 2, d);
      const sc = x % 4;
      if (sc === 1 || sc === 2) b.rect(1 + x, top + 7, 1, 2, d);
      else b.set(1 + x, top + 7, d);
    }
    b.rect(1, top, w, 1, "#ffe0d0");
    b.outline(P.INK);
  });
}

export function lilyPad(w: number, squash: boolean): Img {
  return bake(w + 2, 14, (b) => {
    const y = squash ? 8 : 7;
    b.ellipse(w / 2 + 1, y + 2, w / 2, 3.5, "#3f8a48");
    b.ellipse(w / 2, y + 1, w / 2 - 2, 2.2, "#62b05a");
    b.line(w / 2, y + 2, w - 3, y + 1, "#3f8a48");
    b.line(w / 2, y + 2, 4, y + 3, "#3f8a48");
    const fx = Math.round(w * 0.62);
    b.rect(fx - 3, y - 2, 7, 3, "#f2a0c0");
    b.rect(fx - 2, y - 4, 5, 3, "#ffc4da");
    b.rect(fx, y - 5, 1, 2, "#fff0f6");
    b.set(fx, y - 2, "#ffd35a");
    b.outline(P.INK);
  });
}

export function trolley(w: number, squash: boolean): Img {
  return bake(w + 2, 18, (b) => {
    const y = squash ? 6 : 3;
    b.rect(2, y, w - 2, 7, "#c8a060");
    b.rect(2, y, w - 2, 2, "#e8c888");
    b.rect(3, y + 3, w - 4, 1, "#8a6a38");
    b.rect(1, y + 7, w, 2, "#5a4a38");
    b.rect(w - 1, y - 4, 2, 6, "#6a5a48");
    b.rect(w - 3, y - 5, 5, 2, "#8a7a60");
    b.circle(6, y + 12, 3, "#2f3446");
    b.circle(w - 4, y + 12, 3, "#2f3446");
    b.circle(6, y + 12, 1, "#c8c0b0");
    b.circle(w - 4, y + 12, 1, "#c8c0b0");
    b.outline(P.INK);
  });
}

export function cushion(w: number, squash: boolean): Img {
  return bake(w + 2, 14, (b) => {
    const y = squash ? 5 : 3;
    b.rect(2, y, w - 2, 7, "#c45a6a");
    b.rect(3, y + 1, w - 4, 2, "#e08090");
    b.rect(2, y + 6, w - 2, 2, "#8e3a4a");
    b.rect(4, y + 8, 3, 3, "#5a3420");
    b.rect(w - 5, y + 8, 3, 3, "#5a3420");
    b.set(Math.round(w / 2), y + 3, "#f2d36b");
    b.outline(P.INK);
  });
}

export function checkpoint(active: boolean): Img {
  return bake(22, 40, (b) => {
    b.rect(10, 14, 2, 24, "#2f3446");
    b.rect(10, 14, 1, 24, "#4c5470");
    b.rect(8, 36, 6, 3, "#2f3446");
    b.circle(11, 9, 8, active ? "#e0453f" : "#8a6a6a");
    b.circle(11, 9, 4.5, P.WHITE);
    b.rect(1, 7, 20, 5, active ? "#2f5aa8" : "#5a6078");
    b.rect(3, 9, 16, 1, P.WHITE);
    b.outline(P.INK);
  });
}

export function bench(): Img {
  return bake(26, 14, (b) => {
    b.rect(2, 2, 22, 2, "#b07a48");
    b.rect(2, 5, 22, 2, "#9a6236");
    b.rect(1, 8, 24, 2, "#c08a54");
    b.rect(1, 9, 24, 1, "#8a5634");
    b.rect(3, 2, 1, 11, "#2f3446");
    b.rect(22, 2, 1, 11, "#2f3446");
    b.outline(P.INK);
  });
}

export function hedge(w: number): Img {
  return bake(w + 2, 16, (b) => {
    b.rect(1, 4, w, 11, P.LEAF_DK);
    for (let x = 3; x < w; x += 5) b.circle(x, 5, 3.5, P.LEAF);
    b.rect(2, 5, w - 2, 6, P.LEAF);
    for (let y = 2; y < 15; y++) {
      for (let x = 1; x <= w; x++) {
        if (!b.get(x, y)) continue;
        const n = hash2(x, y, 21);
        if (n < 0.08) b.set(x, y, P.LEAF_LT);
        else if (n > 0.95) b.set(x, y, ["#f07a8a", "#ffd35a", "#ffffff", "#c08ae0"][(x + y) % 4]!);
      }
    }
    b.outline(P.INK);
  });
}

export function pergola(): Img {
  return bake(44, 46, (b) => {
    const wood = "#a8704a";
    const dk = "#7a4a2e";
    b.rect(4, 8, 3, 37, wood);
    b.rect(4, 8, 1, 37, dk);
    b.rect(37, 8, 3, 37, wood);
    b.rect(37, 8, 1, 37, dk);
    b.rect(1, 6, 42, 3, wood);
    b.rect(1, 8, 42, 1, dk);
    for (let x = 3; x < 42; x += 5) b.rect(x, 3, 2, 4, "#c08a54");
    for (let i = 0; i < 40; i++) {
      const x = 2 + Math.floor(hash2(i, 1, 4) * 40);
      const y = 2 + Math.floor(hash2(i, 2, 4) * 9);
      b.rect(x, y, 2, 2, i % 3 ? P.LEAF : P.LEAF_DK);
      if (i % 4 === 0) b.rect(x, y, 2, 2, i % 8 ? "#e8506a" : "#ff9ab0");
    }
    for (let y = 10; y < 40; y += 3) {
      b.rect(3 + (y % 2), y, 2, 2, P.LEAF);
      b.rect(38 + (y % 2), y + 1, 2, 2, P.LEAF_DK);
      if (y % 9 === 1) b.rect(4, y, 2, 2, "#e8506a");
      if (y % 9 === 4) b.rect(37, y, 2, 2, "#ff9ab0");
    }
    b.outline(P.INK);
  });
}

export function rowboat(): Img {
  return bake(34, 12, (b) => {
    b.poly([[1, 3], [33, 3], [28, 10], [6, 10]], "#a8704a");
    b.rect(1, 3, 32, 1, "#d6a06c");
    b.rect(4, 6, 26, 1, "#7a4a2e");
    b.rect(10, 2, 4, 1, "#7a4a2e");
    b.rect(20, 2, 4, 1, "#7a4a2e");
    b.line(8, 1, 22, 8, "#e0c090");
    b.outline(P.INK);
  });
}

export function swan(): Img {
  return bake(16, 12, (b) => {
    b.ellipse(7, 8, 6, 3, P.WHITE);
    b.rect(3, 9, 8, 1, "#d8dce4");
    b.rect(10, 2, 2, 6, P.WHITE);
    b.rect(10, 1, 3, 2, P.WHITE);
    b.rect(13, 2, 2, 1, "#f08a2e");
    b.set(12, 1, P.INK);
    b.rect(4, 6, 5, 1, "#e6eaf0");
    b.outline(P.INK);
  });
}

export function sailboat(): Img {
  return bake(20, 20, (b) => {
    b.rect(9, 1, 1, 14, "#5a3624");
    b.poly([[10, 2], [10, 13], [18, 13]], P.WHITE);
    b.poly([[8, 4], [8, 13], [3, 13]], "#f2e6c8");
    b.poly([[2, 15], [18, 15], [15, 19], [5, 19]], "#c25a45");
    b.rect(2, 15, 16, 1, P.WHITE);
    b.outline(P.INK);
  });
}

export function bus(): Img {
  return bake(34, 18, (b) => {
    b.rect(1, 2, 32, 13, "#d8403a");
    b.rect(2, 1, 30, 1, "#d8403a");
    b.rect(1, 2, 32, 1, "#f06a5c");
    for (let x = 3; x < 30; x += 5) {
      b.rect(x, 4, 4, 3, "#bfe0ee");
      b.rect(x, 9, 4, 3, "#bfe0ee");
      b.set(x, 4, P.WHITE);
    }
    b.rect(1, 8, 32, 1, "#f2d6a0");
    b.rect(1, 13, 32, 2, "#a42c30");
    b.rect(5, 14, 4, 3, "#2f3446");
    b.rect(25, 14, 4, 3, "#2f3446");
    b.rect(31, 9, 2, 3, "#ffe08a");
    b.outline(P.INK);
  });
}

export function cloud(w: number, tint: string, shade: string): Img {
  const h = Math.round(w * 0.36) + 2;
  return bake(w, h, (b) => {
    const base = h - 2;
    b.rect(2, base - 3, w - 4, 3, tint);
    b.ellipse(w * 0.3, base - 3, w * 0.18, h * 0.32, tint);
    b.ellipse(w * 0.52, base - 4, w * 0.22, h * 0.48, tint);
    b.ellipse(w * 0.74, base - 3, w * 0.16, h * 0.28, tint);
    b.shade(0, base - 2, w, 2, shade);
    b.clear(0, base, w, 2);
  });
}

/* ---------- birds ---------- */

function pigeon(step: number): Img {
  return bake(16, 13, (b) => {
    b.ellipse(7, 7, 5.5, 3.6, "#8e94a8");
    b.rect(1, 6, 3, 2, "#5e6478");
    b.ellipse(6, 7, 3.5, 2, "#a8aec0");
    b.rect(4, 8, 4, 1, "#4a4f62");
    b.circle(11, 4, 2.6, "#7a8094");
    b.rect(9, 5, 3, 2, "#5aa08a");
    b.set(10, 6, "#9a6ab0");
    b.set(12, 3, P.INK);
    b.rect(13, 4, 2, 1, "#f0b040");
    b.rect(6, 10, 1, 2 - (step ? 1 : 0), "#e07a5a");
    b.rect(8, 10, 1, 1 + (step ? 1 : 0), "#e07a5a");
    b.outline(P.INK);
  });
}

function mallard(step: number): Img {
  return bake(18, 14, (b) => {
    b.ellipse(8, 8, 6.5, 3.8, "#a8988a");
    b.rect(2, 6, 3, 2, "#3a3640");
    b.ellipse(7, 8, 4, 2, "#7a6a5e");
    b.rect(6, 8, 3, 1, "#3a5ab0");
    b.ellipse(12, 8, 2.5, 3, "#8a4a32");
    b.rect(11, 5, 3, 1, P.WHITE);
    b.circle(12.5, 3.5, 2.8, "#2f8a4a");
    b.set(12, 2, "#5ab06a");
    b.set(13, 3, P.INK);
    b.rect(15, 4, 2, 1, "#f2c040");
    b.rect(7, 11, 1, 2 - (step ? 1 : 0), "#f08a2e");
    b.rect(9, 11, 1, 1 + (step ? 1 : 0), "#f08a2e");
    b.outline(P.INK);
  });
}

/* ---------- shops ---------- */

export function shop(kind: "books" | "flowers" | "tickets" | "cafe" | "tea" | "post"): Img {
  const W = 84;
  const H = 76;
  return bake(W, H, (b) => {
    if (kind === "books") {
      b.rect(2, 14, W - 4, H - 15, "#2f6a4a");
      b.rect(2, 14, 3, H - 15, "#24523a");
      b.rect(W - 5, 14, 3, H - 15, "#24523a");
      // upper storey
      b.rect(4, 2, W - 8, 13, "#c8a888");
      for (let x = 10; x < W - 12; x += 18) {
        b.rect(x, 4, 10, 8, P.CREAM);
        b.rect(x + 1, 5, 8, 6, "#7aa8c4");
        b.rect(x + 5, 5, 1, 6, P.CREAM);
      }
      b.rect(1, 14, W - 2, 3, "#1e4430");
      b.rect(6, 19, W - 12, 13, "#1e4430");
      b.box(6, 19, W - 12, 13, P.GOLD);
      bufText(b, "BOOKS", Math.round(W / 2 - 17), 22, P.GOLD_LT, true);
      // windows
      for (const wx of [7, 50]) {
        b.rect(wx, 36, 27, 28, P.GOLD_DK);
        b.rect(wx + 1, 37, 25, 26, "#f6dca0");
        for (let shelf = 0; shelf < 3; shelf++) {
          const sy = 39 + shelf * 8;
          for (let i = 0; i < 11; i++) {
            const c = ["#c25a45", "#3a6aa8", "#e0a83a", "#4a8a5a", "#8a5aa8", "#e07a4a"][(i + shelf + wx) % 6]!;
            const hh = 4 + ((i * 7 + shelf) % 3);
            b.rect(wx + 2 + i * 2, sy + 6 - hh, 2, hh, c);
          }
          b.rect(wx + 1, sy + 6, 25, 1, "#7a4a2e");
        }
      }
      b.rect(36, 38, 12, H - 39, "#5a3420");
      b.rect(38, 41, 8, 12, "#f6dca0");
      b.rect(42, 41, 1, 12, "#5a3420");
      b.set(45, 58, P.GOLD);
      b.rect(2, H - 4, W - 4, 3, "#1e4430");
    } else if (kind === "flowers") {
      // greenhouse
      b.rect(2, 26, W - 4, H - 27, "#f4f0e4");
      b.poly([[2, 27], [W / 2, 6], [W - 2, 27]], "#f4f0e4");
      b.poly([[6, 26], [W / 2, 10], [W - 6, 26]], "#bfe4ee");
      for (let x = 12; x < W - 8; x += 10) b.line(x, 26, W / 2 + (x - W / 2) * 0.3, 14, "#f4f0e4");
      b.rect(W / 2 - 1, 2, 2, 6, "#f4f0e4");
      b.rect(W / 2 - 2, 1, 4, 2, P.GOLD);
      b.rect(4, 28, W - 8, 13, "#3f7a4a");
      b.box(4, 28, W - 8, 13, P.GOLD);
      bufText(b, "FLOWERS", Math.round(W / 2 - 24), 31, P.GOLD_LT, true);
      for (const wx of [6, 52]) {
        b.rect(wx, 44, 26, 24, "#bfe4ee");
        b.rect(wx + 12, 44, 2, 24, "#f4f0e4");
        for (let i = 0; i < 6; i++) {
          const fx = wx + 2 + i * 4;
          b.rect(fx, 58, 1, 6, "#3f7a3a");
          b.rect(fx - 1, 55 + (i % 2) * 2, 3, 3, ["#f07a8a", "#ffd35a", "#c08ae0", "#ff9a5a"][i % 4]!);
        }
        b.rect(wx, 64, 26, 4, "#a8704a");
      }
      b.rect(36, 44, 12, H - 45, "#3f7a4a");
      b.rect(38, 47, 8, 12, "#bfe4ee");
      b.set(45, 62, P.GOLD);
      b.rect(2, H - 4, W - 4, 3, "#c8bca8");
    } else {
      const wall = kind === "tickets" ? "#2f4a78" : kind === "cafe" ? "#8e3a48" : kind === "tea" ? "#6a4a78" : "#c45a3a";
      const wallDk = kind === "tickets" ? "#1e3258" : kind === "cafe" ? "#6a2836" : kind === "tea" ? "#4a3258" : "#8e3a28";
      const sign = kind === "tickets" ? "TICKETS" : kind === "cafe" ? "CAFE" : kind === "tea" ? "TEA" : "POST";
      const signX = kind === "tickets" ? 14 : kind === "cafe" ? 24 : kind === "tea" ? 26 : 22;
      b.rect(2, 16, W - 4, H - 17, wall);
      b.rect(2, 16, 3, H - 17, wallDk);
      b.rect(W - 5, 16, 3, H - 17, wallDk);
      b.rect(4, 2, W - 8, 14, kind === "post" ? "#e8d0b0" : "#d8c8b0");
      for (let x = 10; x < W - 12; x += 18) {
        b.rect(x, 4, 10, 8, P.CREAM);
        b.rect(x + 1, 5, 8, 6, kind === "cafe" ? "#f2c878" : "#7aa8c4");
        b.rect(x + 5, 5, 1, 6, P.CREAM);
      }
      b.rect(1, 16, W - 2, 3, wallDk);
      b.rect(6, 21, W - 12, 13, wallDk);
      b.box(6, 21, W - 12, 13, P.GOLD);
      bufText(b, sign, signX, 24, P.GOLD_LT, true);
      for (const wx of [7, 50]) {
        b.rect(wx, 38, 27, 26, P.GOLD_DK);
        b.rect(wx + 1, 39, 25, 24, kind === "cafe" ? "#f6d090" : "#f6e8c8");
        if (kind === "tickets") {
          b.rect(wx + 4, 44, 18, 8, "#f2e2b0");
          b.rect(wx + 4, 44, 18, 2, "#2f4a78");
        } else if (kind === "cafe") {
          b.rect(wx + 8, 48, 10, 8, "#f4f0e4");
          b.rect(wx + 10, 46, 6, 2, "#c45a6a");
        } else if (kind === "tea") {
          b.rect(wx + 7, 48, 12, 8, "#e8e0d0");
          b.rect(wx + 9, 46, 8, 2, "#c8b8a0");
        } else {
          b.rect(wx + 6, 46, 14, 10, "#f2e2b0");
          b.rect(wx + 6, 46, 14, 2, "#c45a3a");
        }
      }
      b.rect(36, 40, 12, H - 41, wallDk);
      b.rect(38, 43, 8, 12, "#f6e8c8");
      b.set(45, 58, P.GOLD);
      b.rect(2, H - 4, W - 4, 3, wallDk);
    }
    b.outline(P.INK);
  });
}

/* ---------- cached prop bank ---------- */

export interface Props {
  phone: Img;
  lamp: Img;
  planter: Img;
  flowers: Img;
  checkpoint: [Img, Img];
  bench: Img;
  hedge: Img;
  pergola: Img;
  rowboat: Img;
  swan: Img;
  sail: Img;
  bus: Img;
  pigeon: [Img, Img];
  mallard: [Img, Img];
  books: Img;
  florist: Img;
  tickets: Img;
  cafe: Img;
  tea: Img;
  post: Img;
  trees: Img[];
  cherry: Img[];
  oak: Img[];
}

let props: Props | null = null;
export function getProps(): Props {
  props ??= {
    phone: phoneBox(),
    lamp: lampPost(),
    planter: planter(22),
    flowers: planter(22, true),
    checkpoint: [checkpoint(false), checkpoint(true)],
    bench: bench(),
    hedge: hedge(28),
    pergola: pergola(),
    rowboat: rowboat(),
    swan: swan(),
    sail: sailboat(),
    bus: bus(),
    pigeon: [pigeon(0), pigeon(1)],
    mallard: [mallard(0), mallard(1)],
    books: shop("books"),
    florist: shop("flowers"),
    tickets: shop("tickets"),
    cafe: shop("cafe"),
    tea: shop("tea"),
    post: shop("post"),
    trees: [1, 2, 3].map((s) => treeBuf(s, "round").canvas()),
    cherry: [4, 5, 6].map((s) => treeBuf(s, "cherry", 1.2).canvas()),
    oak: [7, 8, 9].map((s) => treeBuf(s, "oak", 1.35).canvas()),
  };
  return props;
}

const sized = new Map<string, Img>();
export type SizedKind = "ledge1" | "ledge2" | "ledge3" | "awning" | "awningDown" | "lily" | "lilyDown" | "trolley" | "trolleyDown" | "cushion" | "cushionDown";

export function sizedProp(kind: SizedKind, w: number): Img {
  const key = `${kind}${w}`;
  let img = sized.get(key);
  if (!img) {
    img =
      kind === "ledge1" ? ledge(w, 1)
      : kind === "ledge2" ? ledge(w, 2)
      : kind === "ledge3" ? ledge(w, 3)
      : kind === "awning" ? awning(w, false)
      : kind === "awningDown" ? awning(w, true)
      : kind === "lily" ? lilyPad(w, false)
      : kind === "lilyDown" ? lilyPad(w, true)
      : kind === "trolley" ? trolley(w, false)
      : kind === "trolleyDown" ? trolley(w, true)
      : kind === "cushion" ? cushion(w, false)
      : cushion(w, true);
    sized.set(key, img);
  }
  return img;
}
