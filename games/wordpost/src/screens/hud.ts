import { VIEW_H, VIEW_W } from "../constants";
import { hit, type InputState } from "../engine/input";
import { MAP_BUTTON, type PlaySession } from "../game/play";
import { drawCentered, drawText, fitText, textWidth } from "../render/font";
import * as P from "../render/palette";
import { blit, rect, type Ctx } from "../render/pix";
import { getIcons } from "../render/sprites";
import { unionJack } from "../render/unionJack";
import { button, panel, TONES } from "../render/widgets";

export function drawHud(ctx: Ctx, s: PlaySession, input: InputState): void {
  const ic = getIcons();
  for (let i = 0; i < 3; i++) blit(ctx, i < s.stats.hearts ? ic.heart : ic.heartEmpty, 8 + i * 12, 10);
  blit(ctx, ic.coin[0]!, 48, 10);
  drawText(ctx, String(s.stats.coins), 59, 11, P.WHITE, { bold: true, outline: P.INK });

  // prompt bar
  const label = s.prompt ? `SZUKAJ: ${s.prompt}` : s.finished ? "DOSTAWA GOTOWA!" : "BIEGNIJ W PRAWO →";
  const text = fitText(label, 168, { bold: true });
  const tw = textWidth(text, { bold: true });
  const w = tw + 26;
  const x = Math.round(Math.min(VIEW_W / 2 - w / 2, 300 - w));
  panel(ctx, x, 6, w, 18, P.NAVY, P.NAVY_LT, "#262e40");
  rect(ctx, x + 1, 24, w - 2, 1, "#262e40");
  blit(ctx, ic.speaker, x + 6, 11);
  if (s.prompt) {
    drawText(ctx, "SZUKAJ: ", x + 18, 11, P.GOLD, { bold: true, shadow: "#1e2433" });
    drawText(ctx, text.slice(8), x + 18 + textWidth("SZUKAJ: ", { bold: true }) + 1, 11, P.WHITE, { bold: true, shadow: "#1e2433" });
  } else {
    drawText(ctx, text, x + 18, 11, P.WHITE, { bold: true, shadow: "#1e2433" });
  }
  s.speakerRect = { x, y: 6, w, h: 18 };

  // progress
  const mb = MAP_BUTTON;
  const flagX = mb.x - 26;
  blit(ctx, unionJack(20, 10), flagX, 9);
  const prog = `${s.stats.progress}/${s.stats.total}`;
  const px = flagX - 6 - textWidth(prog, { bold: true });
  drawText(ctx, prog, px, 11, P.WHITE, { bold: true, outline: P.INK });
  const bw = 40;
  const bx = px - bw - 6;
  rect(ctx, bx, 11, bw, 8, P.INK);
  rect(ctx, bx + 1, 12, bw - 2, 6, P.NAVY_DK);
  const fill = Math.round(((bw - 2) * s.stats.progress) / Math.max(1, s.stats.total));
  rect(ctx, bx + 1, 12, fill, 6, P.GREEN);
  rect(ctx, bx + 1, 12, fill, 1, P.GREEN_LT);
  button(ctx, mb.x, mb.y, mb.w, mb.h, "MAPA", TONES.navy, { icon: ic.map, hover: hit(input.mouseX, input.mouseY, mb.x, mb.y, mb.w, mb.h) });

  // streak
  if (s.streakT > 0 && s.stats.streak > 1) {
    const t = `SERIA x${s.stats.streak}`;
    const pop = s.streakT > 1.2 ? -2 : 0;
    drawCentered(ctx, t, x + w / 2, 30 + pop, P.GOLD, { bold: true, outline: P.INK });
  }

  // job banner
  if (s.banner > 0) {
    const th = s.level.theme;
    const job = th.job.toUpperCase();
    const bw2 = Math.max(textWidth(job), 90) + 30;
    const slide = s.banner < 0.3 ? Math.round((0.3 - s.banner) * 120) : s.banner > 2.7 ? Math.round((s.banner - 2.7) * 120) : 0;
    const bx2 = Math.round(VIEW_W / 2 - bw2 / 2);
    const by = 44 - slide;
    panel(ctx, bx2, by, bw2, 28, P.WOOD, P.WOOD_LT, P.WOOD_DK);
    rect(ctx, bx2 + 2, by + 2, bw2 - 4, 1, P.WOOD_MD);
    blit(ctx, ic.parcel, bx2 + 7, by + 10);
    drawText(ctx, "ZLECENIE", bx2 + 22, by + 5, P.GOLD, { bold: true, shadow: P.WOOD_DEEP });
    drawText(ctx, job, bx2 + 22, by + 16, P.WHITE, { shadow: P.WOOD_DEEP });
  }

  if (s.toast) {
    const t = fitText(s.toast.text, 260);
    const tw2 = textWidth(t) + 12;
    const ty = VIEW_H - 20;
    panel(ctx, 6, ty, tw2, 14, P.GREEN_DK, P.GREEN, "#184e2a");
    drawText(ctx, t, 12, ty + 4, P.WHITE);
  }
}
