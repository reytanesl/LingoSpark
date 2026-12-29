import { VIEW_H, VIEW_W } from "../constants";
import { THEMES } from "../game/levels";
import { courierSprites } from "../render/characters";
import { drawCentered, drawText, fitText, textWidth } from "../render/font";
import * as P from "../render/palette";
import { bake, blit, Buf, hash2, rect } from "../render/pix";
import { getIcons } from "../render/sprites";
import { tag, TONES, woodFill } from "../render/widgets";
import { bestStars } from "../storage";
import type { DeliveryRecord, LevelId, SaveData } from "../types";
import type { Gui } from "../ui/gui";

interface Station {
  name: string;
  x: number;
  y: number;
  color: string;
  level: LevelId;
  setLabel: string;
}

export const STATIONS: Station[] = [
  { name: "TAMIZA", x: 74, y: 140, color: "#d8403a", level: 1, setLabel: "TAMIZA" },
  { name: "HYDE PARK", x: 148, y: 92, color: "#3aa05a", level: 2, setLabel: "HYDE" },
  { name: "THE TUBE", x: 230, y: 128, color: "#2f62c0", level: 3, setLabel: "METRO" },
  { name: "SOHO", x: 306, y: 84, color: "#e8a83a", level: 4, setLabel: "SOHO" },
  { name: "BAKER ST", x: 370, y: 112, color: "#8a5ab0", level: 5, setLabel: "BAKER" },
  { name: "BIG BEN", x: 428, y: 146, color: "#c45a3a", level: 6, setLabel: "BEN" },
];

/** Octilinear routes between consecutive stations. */
const ROUTES: [number, number][][] = [
  [[74, 140], [110, 140], [148, 102], [148, 92]],
  [[148, 92], [194, 92], [230, 128]],
  [[230, 128], [250, 128], [274, 104], [274, 96], [286, 84], [306, 84]],
  [[306, 84], [342, 84], [370, 112]],
  [[370, 112], [394, 112], [428, 146]],
];

export interface MapState {
  index: number;
  cx: number;
  cy: number;
  path: [number, number][];
  facing: 1 | -1;
  flash: number;
}

export function makeMapState(index = 0): MapState {
  const s = STATIONS[index]!;
  return { index, cx: s.x, cy: s.y, path: [], facing: 1, flash: 0 };
}

function select(m: MapState, i: number): void {
  if (i === m.index || !STATIONS[i]) return;
  const path: [number, number][] = [];
  if (i > m.index) {
    for (let k = m.index; k < i; k++) path.push(...ROUTES[k]!.slice(1));
  } else {
    for (let k = m.index - 1; k >= i; k--) path.push(...ROUTES[k]!.slice(0, -1).reverse());
  }
  m.path = path;
  m.index = i;
}

let bg: HTMLCanvasElement | null = null;

function riverY(x: number): number {
  return 176 + Math.sin(x / 80 + 0.4) * 8 + Math.sin(x / 23) * 1.2;
}

function thick(b: Buf, pts: [number, number][], c: string, t: number): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i]!;
    const [x1, y1] = pts[i + 1]!;
    b.line(x0, y0, x1, y1, c, t);
  }
}

function mini(fn: (b: Buf) => void, w: number, h: number): Buf {
  const b = new Buf(w + 2, h + 2);
  const inner = new Buf(w, h);
  fn(inner);
  b.stamp(inner, 1, 1);
  return b.outline(P.INK);
}

function background(): HTMLCanvasElement {
  if (bg) return bg;
  bg = bake(VIEW_W, VIEW_H, (b) => {
    b.rect(0, 0, VIEW_W, VIEW_H, P.PAPER);
    for (let x = 0; x < VIEW_W; x += 20) b.rect(x, 0, 1, VIEW_H, P.PAPER_LINE);
    for (let y = 0; y < VIEW_H; y += 20) b.rect(0, y, VIEW_W, 1, P.PAPER_LINE);
    // faint city blocks
    const blocks: [number, number, number, number][] = [[52, 40, 30, 16], [206, 54, 34, 18], [396, 56, 56, 22], [410, 92, 40, 16], [24, 96, 30, 20], [250, 40, 0, 0], [180, 40, 20, 10], [300, 140, 30, 10]];
    for (const [x, y, w, h] of blocks) {
      if (!w) continue;
      b.rect(x, y, w, h, P.PAPER_DK);
      b.box(x, y, w, h, "#cbb994");
    }
    // parks
    const park = (x: number, y: number, w: number, h: number) => {
      b.rect(x, y, w, h, "#c4d89a");
      b.rect(x + 4, y - 3, w - 8, 3, "#c4d89a");
      b.rect(x - 3, y + 5, 3, h - 10, "#c4d89a");
      b.rect(x + w, y + 6, 3, h - 12, "#c4d89a");
      for (let i = 0; i < (w * h) / 30; i++) b.set(x + hash2(i, x, 3) * w, y + hash2(i, y, 4) * h, "#b0c888");
    };
    park(98, 48, 100, 64);
    park(268, 44, 74, 26);
    park(356, 62, 44, 26);
    // Serpentine
    b.ellipse(132, 64, 12, 3, "#8ab8d0");

    // Thames
    for (let x = 0; x < VIEW_W; x++) {
      const y = Math.round(riverY(x));
      b.rect(x, y - 1, 1, 28, "#b8a888");
      b.rect(x, y, 1, 26, "#4e89a7");
      b.rect(x, y, 1, 3, "#6aa2c0");
      b.rect(x, y + 22, 1, 4, "#3f7896");
      if (hash2(x >> 3, 1, 9) > 0.6 && x % 8 < 5) b.set(x, y + 10 + ((x >> 3) % 3) * 5, "#8ec0d6");
    }

    // compass
    const cx = 30;
    const cy = 44;
    b.rect(cx, cy - 12, 1, 25, P.INK);
    b.rect(cx - 12, cy, 25, 1, P.INK);
    b.poly([[cx, cy - 10], [cx + 3, cy], [cx, cy + 10], [cx - 3, cy]], "#f4ecd8");
    b.poly([[cx - 10, cy], [cx, cy - 3], [cx + 10, cy], [cx, cy + 3]], "#e0d4b8");
    b.poly([[cx, cy - 10], [cx + 2, cy], [cx - 2, cy]], "#d8403a");
    b.circle(cx + 0.5, cy + 0.5, 2.5, P.GOLD);

    // routes
    ROUTES.forEach((r, i) => {
      const c = STATIONS[i]!.color;
      thick(b, r, P.INK, 7);
      thick(b, r, c, 5);
      thick(b, r.map(([x, y]) => [x - 1, y - 1] as [number, number]), "#f4ecd8", 1);
    });

    // landmarks
    b.stamp(mini((m) => {
      m.rect(0, 0, 16, 14, "#2f6a4a");
      m.rect(0, 0, 16, 3, P.GOLD);
      m.rect(2, 5, 7, 6, "#f6dca0");
      m.rect(11, 5, 3, 9, "#5a3420");
    }, 16, 14), 40, 122);
    b.stamp(mini((m) => {
      m.rect(0, 0, 4, 12, "#d8403a");
      m.rect(1, 2, 2, 2, P.WHITE);
      m.rect(1, 6, 2, 4, "#9cc6dc");
    }, 4, 12), 59, 126);
    const tree = (c: string, l: string) => mini((m) => {
      m.rect(4, 7, 2, 5, "#7a4e32");
      m.circle(5, 5, 5, c);
      m.circle(4, 4, 2, l);
    }, 10, 12);
    b.stamp(tree("#f2a8c0", "#ffd0de"), 112, 66);
    b.stamp(tree(P.LEAF, P.LEAF_LT), 166, 70);
    b.stamp(tree(P.LEAF_DK, P.LEAF), 104, 92);
    b.stamp(tree(P.LEAF, P.LEAF_LT), 176, 52);
    b.stamp(mini((m) => {
      m.rect(0, 0, 20, 10, "#d8403a");
      m.rect(0, 0, 20, 2, "#f07a68");
      for (let i = 2; i < 18; i += 5) m.rect(i, 3, 3, 3, "#bfe0ee");
      m.rect(0, 8, 20, 2, "#3a3a48");
    }, 20, 10), 236, 96);
    b.stamp(mini((m) => {
      for (let i = 0; i < 20; i++) m.rect(i, 0, 1, 5, Math.floor(i / 4) % 2 ? P.WHITE : "#d8403a");
      m.rect(0, 5, 20, 4, "#8a5634");
    }, 20, 9), 294, 58);
    b.stamp(mini((m) => {
      m.rect(0, 3, 22, 11, "#4a546c");
      m.rect(16, 0, 3, 4, "#c25a45");
      m.rect(3, 6, 4, 4, "#ffd35a");
      m.rect(12, 6, 4, 4, "#ffd35a");
    }, 22, 14), 356, 82);
    b.stamp(mini((m) => {
      m.rect(1, 12, 8, 30, "#d9b47a");
      m.rect(1, 12, 2, 30, "#efd29c");
      m.circle(5, 17, 3, P.WHITE);
      m.poly([[0, 12], [5, 2], [10, 12]], "#3a4258");
      m.rect(4, 0, 2, 3, P.GOLD);
    }, 10, 42), 446, 96);

    // top bar
    b.rect(0, 0, VIEW_W, 24, P.NAVY_DK);
    b.rect(0, 0, VIEW_W, 1, P.NAVY);
    b.rect(0, 22, VIEW_W, 1, "#232838");
    b.rect(0, 23, VIEW_W, 1, P.INK);
    // dock
    woodFill(b, 0, 214, VIEW_W, VIEW_H - 214);
    b.rect(0, 213, VIEW_W, 1, P.INK);
    b.rect(0, 214, VIEW_W, 1, P.WOOD_HI);
    b.rect(0, 215, VIEW_W, 1, P.WOOD_LT);
  });
  return bg;
}

const nodeCache = new Map<string, HTMLCanvasElement>();
function node(color: string, locked: boolean, active: boolean): HTMLCanvasElement {
  const key = `${color}${locked}${active}`;
  let img = nodeCache.get(key);
  if (!img) {
    img = bake(24, 24, (b) => {
      if (active) b.circle(12, 12, 12, P.GOLD);
      b.circle(12, 12, 10.5, P.INK);
      b.circle(12, 12, 9.5, locked ? "#4a5068" : color);
      b.circle(12, 12, 6.5, locked ? "#5e6480" : P.WHITE);
      if (!locked) b.ring(12, 12, 9.5, 1, "#ffffff");
      if (!locked) b.circle(12, 12, 8.5, color);
      if (!locked) b.circle(12, 12, 6.5, P.WHITE);
    });
    nodeCache.set(key, img);
  }
  return img;
}

export type MapAction = { type: "none" } | { type: "menu" } | { type: "start"; level: LevelId } | { type: "load"; level: LevelId };

export function drawMap(g: Gui, m: MapState, save: SaveData, t: number, dt: number): MapAction {
  const ctx = g.ctx;
  const ic = getIcons();
  let action: MapAction = { type: "none" };
  m.flash = Math.max(0, m.flash - dt);

  if (g.input.rightPressed) select(m, m.index + 1);
  if (g.input.leftPressed) select(m, m.index - 1);
  if (g.input.back) action = { type: "menu" };

  // courier movement along the route
  let step = 110 * dt;
  while (m.path.length && step > 0) {
    const [tx, ty] = m.path[0]!;
    const dx = tx - m.cx;
    const dy = ty - m.cy;
    const d = Math.hypot(dx, dy);
    if (Math.abs(dx) > 0.1) m.facing = dx > 0 ? 1 : -1;
    if (d <= step) {
      m.cx = tx;
      m.cy = ty;
      m.path.shift();
      step -= d;
    } else {
      m.cx += (dx / d) * step;
      m.cy += (dy / d) * step;
      step = 0;
    }
  }

  ctx.drawImage(background(), 0, 0);
  // animated river glints
  for (let i = 0; i < 8; i++) {
    const x = Math.floor((i * 61 + t * 8) % VIEW_W);
    rect(ctx, x, Math.round(riverY(x)) + 6 + (i % 4) * 4, 5, 1, "#a9d3e6");
  }

  blit(ctx, ic.roundel, 8, 6);
  drawText(ctx, "MAPA LONDYNU — TRASA KURIERA", 24, 8, P.GOLD, { bold: true, shadow: "#1a1e2c" });
  const hint = "KLIKNIJ STACJĘ LUB ←/→";
  const hw = textWidth(hint) + 10;
  rect(ctx, 410 - hw, 5, hw, 13, P.INK);
  rect(ctx, 411 - hw, 6, hw - 2, 11, "#3a2a34");
  drawText(ctx, hint, 415 - hw, 8, P.CREAM);
  if (g.btn(416, 4, 58, 15, "← SŁÓWKA", TONES.navy)) action = { type: "menu" };

  STATIONS.forEach((s, i) => {
    const active = i === m.index;
    blit(ctx, node(s.color, false, active), s.x - 12, s.y - 12);
    drawCentered(ctx, String(i + 1), s.x + 1, s.y - 3, P.INK, { bold: true });
    tag(ctx, s.x, s.y + 13, s.name, active ? P.NAVY_DK : P.WOOD_DK);
    const stars = bestStars(save.deliveries, s.level);
    for (let k = 0; k < 3; k++) {
      const sx = s.x - 10 + k * 8;
      rect(ctx, sx, s.y + 26, 5, 5, P.INK);
      rect(ctx, sx + 1, s.y + 27, 3, 3, k < stars ? P.GOLD : "#8a7e74");
    }
    if (g.clicked(s.x - 14, s.y - 14, 28, 40)) {
      if (active && m.path.length === 0) action = { type: "start", level: s.level };
      else select(m, i);
    }
  });

  const cs = courierSprites(save.settings.character);
  const moving = m.path.length > 0;
  const img = moving ? cs.run[Math.floor(t * 10) % 4]! : cs.idle[Math.floor(t * 2) % 2]!;
  blit(ctx, img, m.cx - 10, m.cy - 36, m.facing < 0);
  if (!moving) {
    const by = m.cy - 46 + Math.round(Math.sin(t * 5) * 1.5);
    drawCentered(ctx, "▼", m.cx, by, P.GOLD, { outline: P.INK });
  }

  // dock
  const st = STATIONS[m.index]!;
  const lvl = st.level;
  const th = THEMES[lvl];
  const head = `STACJA ${m.index + 1} · ${th.timeOfDay}`;
  const hwid = textWidth(head) + 10;
  rect(ctx, 8, 220, hwid, 12, P.INK);
  rect(ctx, 9, 221, hwid - 2, 10, P.GREEN_DK);
  rect(ctx, 9, 221, hwid - 2, 1, P.GREEN);
  drawText(ctx, head, 13, 223, P.WHITE);
  const best = bestDelivery(save.deliveries, lvl);
  if (best) drawText(ctx, `✓ ${"★".repeat(best.stars)} ${Math.round(best.accuracy * 100)}%`, 14 + hwid, 223, P.GOLD, { shadow: P.WOOD_DEEP });
  else drawText(ctx, "NOWE ZLECENIE", 14 + hwid, 223, P.MUTED, { shadow: P.WOOD_DEEP });

  drawText(ctx, th.district.toUpperCase(), 8, 237, P.WHITE, { bold: true, shadow: P.WOOD_DEEP });
  drawText(ctx, fitText(`Odbiorca: ${th.npcName} (${th.npcRole})`, 244), 8, 248, P.CREAM, { shadow: P.WOOD_DEEP });
  blit(ctx, ic.parcel, 8, 259);
  drawText(ctx, fitText(th.parcel, 232), 20, 259, P.MUTED, { shadow: P.WOOD_DEEP });

  STATIONS.forEach((_s, i) => {
    const x = 258 + i * 36;
    if (g.btn(x, 219, 34, 14, `${i + 1}`, i === m.index ? TONES.green : TONES.wood)) select(m, i);
  });
  const loaded = save.settings.activeSetId === th.setId;
  if (g.btn(258, 246, 90, 16, m.flash > 0 ? "✓ WCZYTANO" : `SŁÓWKA: ${st.setLabel}`, loaded ? TONES.green : TONES.wood)) {
    action = { type: "load", level: lvl };
    m.flash = 1.5;
  }
  if (g.btn(352, 240, 122, 23, `▶ DOSTAWA POZIOM ${lvl}`, TONES.green)) action = { type: "start", level: lvl };
  if (g.input.confirm && action.type === "none") action = { type: "start", level: lvl };
  return action;
}

function bestDelivery(list: DeliveryRecord[], level: number): DeliveryRecord | null {
  let best: DeliveryRecord | null = null;
  for (const d of list) if (d.levelId === level && (!best || d.stars > best.stars || (d.stars === best.stars && d.accuracy > best.accuracy))) best = d;
  return best;
}
