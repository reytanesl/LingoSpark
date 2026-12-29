import { speakEnglish } from "../audio/speech";
import { VIEW_W } from "../constants";
import { THEMES } from "../game/levels";
import { drawBackdrop } from "../render/backgrounds";
import { courierSprites } from "../render/characters";
import { drawCentered, drawText, fitText } from "../render/font";
import * as P from "../render/palette";
import { blit, blitScaled, rect } from "../render/pix";
import { getIcons } from "../render/sprites";
import { drawGround, drawRailing, drawWater } from "../render/tiles";
import { heading, inset, panel, plaque, TONES, woodBoard } from "../render/widgets";
import type { CharacterId, SummaryData, WordPair } from "../types";
import type { Gui } from "../ui/gui";

export type SummaryAction = "none" | "review" | "next" | "again" | "map" | "words";

export class Summary {
  scroll = [0, 0];
  t = 0;

  draw(g: Gui, d: SummaryData, who: CharacterId, time: number, dt: number): SummaryAction {
    this.t += dt;
    const ctx = g.ctx;
    const ic = getIcons();
    const theme = d.levelId;
    const cam = Math.round(time * 8);
    drawBackdrop(ctx, theme, cam, time);
    drawWater(ctx, theme, cam, time);
    drawRailing(ctx, theme, cam, VIEW_W, cam);
    drawGround(ctx, theme, cam - 10, VIEW_W + 20, cam);

    drawCentered(ctx, "DOSTAWA UDANA!", VIEW_W / 2, 9, P.GOLD, { scale: 2, bold: true, outline: P.INK, shadow: "#7a4a1e" });
    plaque(ctx, VIEW_W / 2, 29, THEMES[theme].district.toUpperCase());

    woodBoard(ctx, 14, 47, 452, 190);

    // stats strip
    inset(ctx, 22, 55, 436, 40);
    const cs = courierSprites(who);
    blit(ctx, Math.floor(time * 3) % 2 ? cs.jump : cs.idle[0]!, 28, 62);
    for (let i = 0; i < 3; i++) {
      const shown = this.t > 0.25 + i * 0.25;
      const img = i < d.stars && shown ? ic.star : ic.starEmpty;
      blitScaled(ctx, img, 54 + i * 25, 64, 2);
    }
    const st = d.stats;
    const acc = st.attempts === 0 ? 0 : Math.round((st.correct / st.attempts) * 100);
    const stats: [string, string][] = [["PUNKTY", String(st.score)], ["CELNOŚĆ", `${acc}%`], ["SERIA", `x${st.bestStreak}`], ["MONETY", String(st.coins)]];
    stats.forEach(([k, v], i) => {
      const x = 140 + i * 79;
      panel(ctx, x, 61, 74, 28, P.NAVY_DK, P.NAVY);
      drawCentered(ctx, k, x + 37, 65, P.MUTED);
      drawCentered(ctx, v, x + 37, 77, P.GOLD, { bold: true, shadow: "#1a1e2c" });
    });

    this.column(g, 0, 22, "OPANOWANE", st.mastered, P.GREEN, "Brak opanowanych słówek");
    this.column(g, 1, 242, "DO POWTÓRKI", st.missed, P.RED_LT, "Nic do powtórki. Brawo!");

    const y = 244;
    let a: SummaryAction = "none";
    const hasMissed = st.missed.length > 0;
    if (g.btn(8, y, 96, 18, "POWTÓRZ TRUDNE", hasMissed ? TONES.gold : TONES.grey, { disabled: !hasMissed })) a = "review";
    if (g.btn(108, y, 118, 18, "NASTĘPNA DZIELNICA", TONES.green)) a = "next";
    if (g.btn(230, y, 100, 18, "ZAGRAJ PONOWNIE", TONES.wood)) a = "again";
    if (g.btn(334, y, 82, 18, "MAPA METRA", TONES.navy, { icon: ic.map })) a = "map";
    if (g.btn(420, y, 52, 18, "SŁÓWKA", TONES.wood)) a = "words";
    if (g.input.back) a = "map";
    return a;
  }

  private column(g: Gui, idx: number, x: number, title: string, words: WordPair[], color: string, empty: string): void {
    const ctx = g.ctx;
    const ic = getIcons();
    inset(ctx, x, 101, 216, 128);
    heading(ctx, `${title} (${words.length})`, x + 6, 108);
    rect(ctx, x + 6, 119, 204, 1, color);
    if (!words.length) {
      drawCentered(ctx, empty, x + 108, 160, P.MUTED);
      return;
    }
    const rows = 6;
    const max = Math.max(0, words.length - rows);
    if (g.hover(x, 101, 216, 128) && g.input.wheel) this.scroll[idx] = (this.scroll[idx] ?? 0) + g.input.wheel;
    const sc = Math.max(0, Math.min(max, this.scroll[idx] ?? 0));
    this.scroll[idx] = sc;
    for (let i = 0; i < rows; i++) {
      const w = words[sc + i];
      if (!w) break;
      const y = 124 + i * 17;
      panel(ctx, x + 6, y, 204, 15, "#7a4a2e", "#8f5a38", "#5f3822", P.WOOD_DEEP);
      drawText(ctx, fitText(`${w.en.toUpperCase()} — ${w.pl.toUpperCase()}`, 178), x + 11, y + 4, P.WHITE, { shadow: P.WOOD_DEEP });
      if (g.btn(x + 194, y + 2, 12, 11, "", TONES.wood, { icon: ic.speaker })) speakEnglish(w.en);
    }
    if (max > 0) drawText(ctx, sc < max ? "▼" : "▲", x + 202, 108, P.GOLD);
  }
}
