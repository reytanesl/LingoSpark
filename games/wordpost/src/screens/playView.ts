import { GROUND_Y, VIEW_W } from "../constants";
import type { InputState } from "../engine/input";
import { bridgeBlocks, THEMES } from "../game/levels";
import type { PlaySession } from "../game/play";
import { drawBackdrop } from "../render/backgrounds";
import { courierSprites, npcSprites } from "../render/characters";
import { blit, rect, type Ctx } from "../render/pix";
import { getIcons, getProps, sizedProp, type SizedKind } from "../render/sprites";
import type { ShopKind, SpringKind } from "../types";
import { drawBirdLabel, drawBridgeBlock, drawFlagpole, drawGround, drawRailing, drawWater, drawWordSign } from "../render/tiles";
import { drawWavingFlag } from "../render/unionJack";
import { bubble } from "../render/widgets";
import { drawHud } from "./hud";

export function drawPlay(ctx: Ctx, s: PlaySession, input: InputState): void {
  const L = s.level;
  const theme = L.theme.id;
  const look = THEMES[theme];
  const cam = Math.round(s.cam);
  const props = getProps();
  const ic = getIcons();
  const vis = (x: number, w: number) => x + w > cam - 10 && x < cam + VIEW_W + 10;
  const stand = (img: HTMLCanvasElement, x: number, ground = GROUND_Y, flip = false) => blit(ctx, img, x - cam, ground - img.height + 1, flip);
  const shopImg = (kind: ShopKind) => (kind === "books" ? props.books : kind === "flowers" ? props.florist : kind === "tickets" ? props.tickets : kind === "cafe" ? props.cafe : kind === "tea" ? props.tea : props.post);
  const ledgeKind = (n: 1 | 2 | 3): SizedKind => (n === 1 ? "ledge1" : n === 2 ? "ledge2" : "ledge3");
  const springKind = (kind: SpringKind, down: boolean): SizedKind => {
    if (kind === "lily") return down ? "lilyDown" : "lily";
    if (kind === "trolley") return down ? "trolleyDown" : "trolley";
    if (kind === "cushion") return down ? "cushionDown" : "cushion";
    return down ? "awningDown" : "awning";
  };

  drawBackdrop(ctx, theme, cam, s.time);
  drawWater(ctx, theme, cam, s.time);

  for (const p of L.platforms) if (p.kind === "solid" && vis(p.x, p.w)) drawRailing(ctx, theme, p.x, p.w, cam);

  // finish shop
  const fx = L.finishX;
  if (vis(fx - 20, 260)) {
    stand(shopImg(look.shopKind), fx + 120);
    stand(theme === 2 ? props.cherry[0]! : props.lamp, fx + 212);
    stand(theme === 2 ? props.flowers : props.planter, fx + 92);
  }

  for (const d of L.decors) {
    if (!vis(d.x, 50)) continue;
    switch (d.kind) {
      case "phone": stand(props.phone, d.x); break;
      case "lamp": stand(props.lamp, d.x); break;
      case "planter": stand(props.planter, d.x); break;
      case "flowers": stand(props.flowers, d.x); break;
      case "hedge": stand(props.hedge, d.x); break;
      case "bench": stand(props.bench, d.x); break;
      case "pergola": stand(props.pergola, d.x); break;
      case "rowboat": blit(ctx, props.rowboat, d.x - cam, d.y + Math.round(Math.sin(s.time * 2) * 1)); break;
    }
  }
  for (const cp of L.checkpoints) {
    if (vis(cp, 22)) stand(props.checkpoint[s.checkpointX >= cp ? 1 : 0], cp - 6);
  }

  for (const p of L.platforms) if (p.kind === "solid" && vis(p.x, p.w)) drawGround(ctx, theme, p.x, p.w, cam);

  for (const ch of L.challenges) {
    if (ch.kind !== "bridge" || !vis(ch.gapX, ch.gapW)) continue;
    const n = bridgeBlocks(ch);
    for (let i = 0; i < n; i++) {
      const built = ch.solved && i < Math.floor(ch.bridgeBuilt);
      const pop = built ? Math.max(0, 1 - (ch.bridgeBuilt - i) / 2) : 0;
      drawBridgeBlock(ctx, ch.gapX + i * 8 - cam, GROUND_Y, theme, built, ch.bridgeBuilt >= n ? 0 : pop);
    }
  }

  for (const p of L.platforms) {
    if (!vis(p.x, p.w)) continue;
    if (p.kind === "oneway") blit(ctx, sizedProp(ledgeKind(look.ledge), p.w), p.x - cam - 1, p.y - 1);
    if (p.kind === "spring") {
      const down = (p.squash ?? 0) > 0;
      if (look.spring === "lily") {
        rect(ctx, p.x - cam - 5, GROUND_Y - 2, p.w + 10, 6, "#2d212b");
        rect(ctx, p.x - cam - 4, GROUND_Y - 1, p.w + 8, 4, "#4f9cc0");
        rect(ctx, p.x - cam - 2, GROUND_Y + 1, 5, 1, "#a9d3e6");
        blit(ctx, sizedProp(springKind(look.spring, down), p.w), p.x - cam - 1, p.y - 7);
      } else {
        blit(ctx, sizedProp(springKind(look.spring, down), p.w), p.x - cam - 1, p.y - 1);
      }
    }
  }

  const cf = Math.floor(s.time * 8);
  for (const c of L.coins) {
    if (c.taken || !vis(c.x, 8)) continue;
    blit(ctx, ic.coin[(cf + Math.floor(c.x / 7)) % 4]!, c.x - cam, c.y);
  }

  for (const ch of L.challenges) {
    if (!vis(ch.triggerX - 10, ch.endX - ch.triggerX + 20)) continue;
    for (const sg of ch.signs) {
      const state = sg.grey ? "grey" : ch.solved && sg.correct ? "ok" : ch.kind === "bridge" ? "blueprint" : "idle";
      const bob = ch.kind === "bridge" && !ch.solved ? Math.round(Math.sin(s.time * 3 + sg.x) * 1) : 0;
      const bump = sg.bump > 0 ? -Math.round(Math.sin((sg.bump / 0.2) * Math.PI) * 3) : 0;
      drawWordSign(ctx, sg.x - cam, sg.y + bob + bump, sg.w, sg.label, state, sg.glow, s.time);
    }
    for (const bd of ch.birds) {
      const frames = bd.kind === "mallard" ? props.mallard : props.pigeon;
      const img = frames[Math.floor(s.time * 6 + bd.minX) % 2]!;
      if (bd.stomped) {
        if (bd.fly < 1.2) blit(ctx, img, bd.x - cam - 2 + bd.fly * 40, bd.y - bd.fly * 90, false);
        continue;
      }
      blit(ctx, img, bd.x - cam - 2, GROUND_Y - img.height + 1, bd.dir < 0);
      if (!ch.solved) drawBirdLabel(ctx, bd.x + bd.w / 2 - cam, bd.y - 18, bd.label, bd.grey);
    }
  }

  // flag and NPC
  if (vis(fx - 20, 260)) {
    drawFlagpole(ctx, fx - cam, GROUND_Y);
    drawWavingFlag(ctx, fx - cam + 3, GROUND_Y - 77, 28, 14, s.time);
    const npc = npcSprites(look.npc);
    const wave = s.finished ? Math.floor(s.finishT * 5) % 2 : Math.floor(s.time * 1.5) % 2;
    const nx = fx + 30;
    blit(ctx, npc[wave]!, nx - cam, GROUND_Y - 29, true);
    if (s.finished) bubble(ctx, Math.min(VIEW_W - 82, nx - cam + 12), GROUND_Y - 50, L.theme.npcLine);
  }

  // courier
  const b = s.body;
  const cs = courierSprites(s.character);
  let frame = cs.idle[Math.floor(s.anim * 2) % 2]!;
  if (!b.onGround) frame = b.vy < 0 ? cs.jump : cs.fall;
  else if (Math.abs(b.vx) > 8) frame = cs.run[Math.floor(s.anim * 10) % 4]!;
  if (s.invuln <= 0 || Math.floor(s.invuln * 12) % 2 === 0) {
    blit(ctx, frame, b.x - cam - 5, b.y + b.h - 27, b.facing < 0);
  }

  if (theme === 2) {
    for (let i = 0; i < 10; i++) {
      const x = ((((i * 97 - cam * 0.9 + s.time * 12) % 520) + 520) % 520) - 20;
      const y = 40 + ((i * 53 + s.time * 10) % 180);
      rect(ctx, x + Math.sin(s.time * 2 + i) * 4, y, 2, 1, i % 2 ? "#ffc4da" : "#f2a8c0");
    }
  }

  for (const p of s.particles) {
    const x = Math.round(p.x - cam);
    const y = Math.round(p.y);
    if (p.star) {
      rect(ctx, x - 1, y, 3, 1, p.color);
      rect(ctx, x, y - 1, 1, 3, p.color);
    } else rect(ctx, x, y, p.size, p.size, p.color);
  }

  drawHud(ctx, s, input);
}
