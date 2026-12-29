import type { CharacterId, NpcId } from "../types";
import * as P from "./palette";
import { Buf } from "./pix";

interface Look {
  hood: string;
  hoodLt: string;
  hoodDk: string;
  beanie: string;
  beanieLt: string;
  beanieDk: string;
  shoe: string;
  shoeDk: string;
  pants: string;
  pantsDk: string;
  pony: boolean;
}

const LOOKS: Record<CharacterId, Look> = {
  ollie: {
    hood: "#2fa39a",
    hoodLt: "#5cc8b8",
    hoodDk: "#1f7474",
    beanie: "#d9a23a",
    beanieLt: "#f0c45e",
    beanieDk: "#a8772a",
    shoe: "#ec7a2e",
    shoeDk: "#b4521f",
    pants: "#363a4e",
    pantsDk: "#262838",
    pony: false,
  },
  maya: {
    hood: "#ef6f6a",
    hoodLt: "#ff9c8e",
    hoodDk: "#b84a52",
    beanie: "#e8b83e",
    beanieLt: "#ffdc72",
    beanieDk: "#b3862a",
    shoe: "#2fb3a8",
    shoeDk: "#1d7f7c",
    pants: "#2f3144",
    pantsDk: "#22232f",
    pony: true,
  },
};

export const CHAR_W = 20;
export const CHAR_H = 28;

interface Pose {
  bob: number;
  legL: number;
  legR: number;
  liftL: number;
  liftR: number;
  arm: number;
  pony: number;
  jump?: boolean;
}

function courier(look: Look, pose: Pose): Buf {
  const b = new Buf(CHAR_W, CHAR_H);
  const ox = 3;
  const oy = 1 + pose.bob;
  const r = (x: number, y: number, w: number, h: number, c: string) => b.rect(ox + x, oy + y, w, h, c);
  const s = (x: number, y: number, c: string) => b.set(ox + x, oy + y, c);

  // ponytail behind
  if (look.pony) {
    const p = pose.pony;
    r(-1, 5 + p, 3, 3, P.HAIR);
    r(-2, 6 + p, 2, 3, P.HAIR);
    r(-3, 8 + p, 2, 2, P.HAIR_DK);
    s(-1, 5 + p, P.HAIR_LT);
    s(0, 6 + p, P.HAIR_LT);
    s(1, 5, "#f2d36b");
  }

  // back arm
  r(1 - (pose.arm > 0 ? 1 : 0), 13 + (pose.jump ? -2 : 0), 2, 4, look.hoodDk);
  s(1 - (pose.arm > 0 ? 1 : 0), 17 + (pose.jump ? -2 : 0), P.SKIN_DK);

  // legs
  const legTop = 19;
  const leg = (x: number, dx: number, lift: number, back: boolean) => {
    const col = back ? look.pantsDk : look.pants;
    const lx = x + dx;
    const footY = 23 - lift - pose.bob;
    const len = Math.max(1, footY - legTop);
    r(x, legTop, 3, 2, col);
    r(lx, legTop + 2, 3, Math.max(0, len - 2), col);
    r(lx, footY, 4, 2, back ? look.shoeDk : look.shoe);
    r(lx, footY + 1, 4, 1, back ? "#cfc6b8" : P.WHITE);
    s(lx + 1, footY, back ? look.shoe : P.WHITE);
  };
  leg(3, pose.legL, pose.liftL, true);
  leg(7, pose.legR, pose.liftR, false);

  // torso
  r(2, 12, 9, 7, look.hood);
  r(2, 12, 1, 7, look.hoodDk);
  r(3, 13, 1, 4, look.hoodLt);
  r(2, 18, 9, 1, look.hoodDk);
  r(5, 16, 4, 1, look.hoodDk);
  s(6, 14, P.CREAM);
  s(8, 14, P.CREAM);

  // strap and bag
  for (let i = 0; i < 6; i++) s(9 - i, 12 + i, "#5a3420");
  r(0, 15, 5, 4, "#9a6236");
  r(0, 15, 5, 1, "#c08450");
  r(0, 17, 5, 1, "#6e4024");
  s(2, 17, P.GOLD);

  // front arm
  if (pose.jump) {
    r(10, 10, 2, 4, look.hood);
    s(11, 10, look.hoodLt);
    r(10, 9, 2, 1, P.SKIN);
  } else {
    const ax = 10 + pose.arm;
    r(ax, 13, 2, 4, look.hood);
    s(ax + 1, 13, look.hoodLt);
    r(ax, 17, 2, 1, P.SKIN);
  }

  // head
  r(2, 5, 9, 7, P.SKIN);
  r(2, 5, 2, 6, P.HAIR);
  r(3, 5, 7, 1, P.HAIR);
  s(4, 6, P.HAIR);
  s(9, 6, P.HAIR);
  if (look.pony) {
    r(2, 6, 2, 6, P.HAIR);
    s(3, 11, P.HAIR_DK);
  }
  r(4, 11, 6, 1, P.SKIN_DK);
  // eyes
  r(6, 7, 1, 2, P.INK);
  r(9, 7, 1, 2, P.INK);
  s(5, 9, "#f09a86");
  s(10, 9, "#f09a86");
  s(8, 10, "#b5604e");

  // headphones around neck
  r(3, 12, 7, 1, "#e9e4dc");
  r(3, 12, 2, 2, "#4a4f66");
  r(8, 12, 2, 2, "#4a4f66");
  s(3, 12, "#8a90a8");
  s(8, 12, "#8a90a8");

  // beanie
  r(3, 1, 7, 1, look.beanie);
  r(2, 2, 9, 3, look.beanie);
  r(3, 1, 3, 1, look.beanieLt);
  r(3, 2, 2, 1, look.beanieLt);
  r(1, 4, 11, 2, look.beanieDk);
  for (let i = 1; i < 12; i += 2) s(i, 4, look.beanie);
  r(5, 0, 3, 1, look.beanieLt);

  return b.outline(P.INK);
}

export interface CharSprites {
  idle: HTMLCanvasElement[];
  run: HTMLCanvasElement[];
  jump: HTMLCanvasElement;
  fall: HTMLCanvasElement;
}

function build(id: CharacterId): CharSprites {
  const L = LOOKS[id];
  const base: Pose = { bob: 0, legL: 0, legR: 0, liftL: 0, liftR: 0, arm: 0, pony: 0 };
  const mk = (p: Partial<Pose>) => courier(L, { ...base, ...p }).canvas();
  return {
    idle: [mk({}), mk({ bob: 1, pony: 1 })],
    run: [
      mk({ legL: -2, legR: 2, arm: 1, pony: -1 }),
      mk({ bob: -1, legL: 0, legR: 0, liftL: 1, arm: 0, pony: 0 }),
      mk({ legL: 2, legR: -2, arm: -1, pony: 1 }),
      mk({ bob: -1, legL: 0, legR: 0, liftR: 1, arm: 0, pony: 0 }),
    ],
    jump: mk({ legL: -1, legR: 1, liftR: 2, liftL: 1, jump: true, pony: 1 }),
    fall: mk({ legL: -1, legR: 1, liftL: 1, jump: true, pony: -1 }),
  };
}

const chars = new Map<CharacterId, CharSprites>();
export function courierSprites(id: CharacterId): CharSprites {
  let c = chars.get(id);
  if (!c) {
    c = build(id);
    chars.set(id, c);
  }
  return c;
}

interface NpcLook {
  coat: string;
  coatLt: string;
  coatDk: string;
  pants: string;
  hair: string;
  hairLt: string;
  hat: "cap" | "straw" | "porter" | "beret" | "bun" | "guide";
  item: "book" | "bouquet" | "ticket" | "cake" | "teapot" | "camera";
}

const NPCS: Record<NpcId, NpcLook> = {
  arthur: { coat: "#6b4a3a", coatLt: "#8a6450", coatDk: "#4c3329", pants: "#3a3640", hair: "#d8d4cc", hairLt: "#e8e4dc", hat: "cap", item: "book" },
  rose: { coat: "#5f8f4e", coatLt: "#86b56a", coatDk: "#3f6a3a", pants: "#5a4a6a", hair: "#b8b0b8", hairLt: "#cfc8cf", hat: "straw", item: "bouquet" },
  porter: { coat: "#2f4a78", coatLt: "#4a6aa0", coatDk: "#1e3258", pants: "#243044", hair: "#3a2a24", hairLt: "#5a4034", hat: "porter", item: "ticket" },
  nina: { coat: "#c45a6a", coatLt: "#e08090", coatDk: "#8e3a4a", pants: "#3a3048", hair: "#4a2a28", hairLt: "#6a4038", hat: "beret", item: "cake" },
  bell: { coat: "#6a4a78", coatLt: "#8a68a0", coatDk: "#4a3258", pants: "#3a3040", hair: "#c8b8a8", hairLt: "#e0d4c4", hat: "bun", item: "teapot" },
  clara: { coat: "#3a6a78", coatLt: "#5a8a98", coatDk: "#284850", pants: "#2f3446", hair: "#6a4030", hairLt: "#8a5840", hat: "guide", item: "camera" },
};

/** District recipients waiting at each finish. */
function npc(kind: NpcId, wave: number): Buf {
  const b = new Buf(24, 29);
  const ox = 4;
  const oy = 2;
  const r = (x: number, y: number, w: number, h: number, c: string) => b.rect(ox + x, oy + y, w, h, c);
  const s = (x: number, y: number, c: string) => b.set(ox + x, oy + y, c);
  const look = NPCS[kind];
  const arthur = kind === "arthur";
  const coat = look.coat;
  const coatLt = look.coatLt;
  const coatDk = look.coatDk;

  // legs
  r(3, 20, 3, 4, look.pants);
  r(8, 20, 3, 4, look.pants);
  r(2, 24, 4, 2, "#3a2a24");
  r(8, 24, 4, 2, "#3a2a24");
  // body
  r(2, 12, 10, 9, coat);
  r(2, 12, 1, 9, coatDk);
  r(10, 13, 1, 6, coatLt);
  if (arthur) {
    r(6, 12, 2, 8, "#e8dcc4");
    r(6, 13, 2, 1, "#a8322e");
    s(5, 15, P.GOLD);
    s(5, 18, P.GOLD);
  } else if (kind === "rose" || kind === "nina" || kind === "bell") {
    r(4, 15, 6, 6, "#e9d6a8");
    r(4, 15, 6, 1, "#fff0c8");
    r(6, 17, 2, 2, kind === "nina" ? "#f2d36b" : "#d0708a");
    r(5, 12, 1, 3, "#e9d6a8");
    r(8, 12, 1, 3, "#e9d6a8");
  } else if (kind === "porter") {
    r(5, 13, 4, 2, P.GOLD);
    s(6, 16, P.GOLD);
    s(6, 18, P.GOLD);
  } else {
    r(6, 12, 2, 8, "#e8e0d0");
    s(6, 14, "#d9483f");
  }
  // head
  r(3, 4, 8, 8, P.SKIN);
  r(4, 11, 6, 1, P.SKIN_DK);
  r(2, 4, 2, 6, look.hair);
  r(10, 4, 2, 6, look.hair);
  r(3, 4, 8, 2, look.hairLt);
  if (arthur) {
    r(4, 7, 2, 2, P.INK);
    r(8, 7, 2, 2, P.INK);
    s(4, 7, "#cfe6f2");
    s(8, 7, "#cfe6f2");
    r(6, 7, 2, 1, P.INK);
    r(5, 10, 4, 1, look.hairLt);
  } else {
    r(5, 7, 1, 2, P.INK);
    r(8, 7, 1, 2, P.INK);
    s(4, 9, "#f09a86");
    s(9, 9, "#f09a86");
    r(6, 10, 2, 1, "#b5604e");
  }
  if (look.hat === "cap") {
    r(2, 1, 10, 3, "#5a6a48");
    r(3, 0, 8, 1, "#6f8258");
    r(1, 4, 12, 1, "#3f4a34");
  } else if (look.hat === "straw") {
    r(0, 3, 14, 2, "#e2c27a");
    r(0, 4, 14, 1, "#c4a05a");
    r(3, 0, 8, 3, "#ecd08a");
    r(3, 2, 8, 1, "#d0506a");
    s(9, 1, "#f07a8a");
  } else if (look.hat === "porter") {
    r(2, 1, 10, 3, "#1e3258");
    r(3, 0, 8, 1, "#2f4a78");
    r(1, 4, 12, 1, "#14243c");
    r(5, 2, 4, 1, P.GOLD);
  } else if (look.hat === "beret") {
    r(2, 1, 10, 3, "#8e2f48");
    r(4, 0, 6, 1, "#b84860");
    r(1, 3, 12, 1, "#6a2236");
  } else if (look.hat === "bun") {
    r(4, 0, 6, 3, look.hairLt);
    r(5, 0, 4, 1, look.hair);
  } else {
    r(1, 2, 12, 2, "#e8c84a");
    r(3, 0, 8, 2, "#f2d36b");
    r(0, 4, 14, 1, "#c8a030");
  }
  // resting arm
  r(1, 13, 2, 5, coatDk);
  s(1, 18, P.SKIN_DK);
  // waving arm
  const up = wave ? 2 : 0;
  r(11, 11 - up, 2, 4, coat);
  r(12, 9 - up, 2, 2, P.SKIN);
  if (look.item === "book") {
    r(12, 4 - up, 5, 6, "#a8322e");
    r(12, 4 - up, 1, 6, "#7a2224");
    r(13, 5 - up, 3, 1, P.GOLD);
    r(13, 9 - up, 4, 1, P.CREAM);
  } else if (look.item === "bouquet") {
    r(13, 6 - up, 1, 4, "#3f7a3a");
    r(12, 2 - up, 2, 2, "#f07a8a");
    r(14, 1 - up, 2, 2, "#ffd35a");
    r(15, 3 - up, 2, 2, "#c07ae0");
    r(13, 4 - up, 2, 2, "#ff9a5a");
    r(12, 6 - up, 4, 2, "#f2ead8");
  } else if (look.item === "ticket") {
    r(12, 5 - up, 6, 4, "#f2e2b0");
    r(12, 5 - up, 6, 1, "#2f4a78");
    r(14, 7 - up, 2, 1, "#2f4a78");
  } else if (look.item === "cake") {
    r(12, 6 - up, 6, 3, "#f2d0a0");
    r(12, 5 - up, 6, 1, "#f07a8a");
    s(14, 4 - up, "#e0453f");
  } else if (look.item === "teapot") {
    r(12, 5 - up, 5, 4, "#e8e0d0");
    r(13, 4 - up, 3, 1, "#c8b8a0");
    r(17, 6 - up, 2, 2, "#e8e0d0");
    s(13, 6 - up, "#d9483f");
  } else {
    r(12, 5 - up, 6, 4, "#2f3446");
    r(14, 6 - up, 2, 2, "#8ab4cc");
    s(13, 5 - up, P.GOLD);
  }
  return b.outline(P.INK);
}

const npcs = new Map<NpcId, HTMLCanvasElement[]>();
export function npcSprites(kind: NpcId): HTMLCanvasElement[] {
  let frames = npcs.get(kind);
  if (!frames) {
    frames = [npc(kind, 0).canvas(), npc(kind, 1).canvas()];
    npcs.set(kind, frames);
  }
  return frames;
}
