import { speakEnglish } from "../audio/speech";
import { GAME_SUBTITLE, GAME_TITLE, VIEW_W } from "../constants";
import { drawBackdrop } from "../render/backgrounds";
import { courierSprites } from "../render/characters";
import { drawCentered, drawText, fitText, textWidth } from "../render/font";
import * as P from "../render/palette";
import { blitScaled, frame, rect, type Ctx } from "../render/pix";
import { getIcons } from "../render/sprites";
import { drawGround, drawRailing, drawWater } from "../render/tiles";
import { heading, inset, panel, plaque, TONES, woodBoard } from "../render/widgets";
import { makePair } from "../storage";
import type { CharacterId, LearnMode, LevelId, SaveData, WordPair } from "../types";
import { Field, pickFile } from "../ui/fields";
import type { Gui } from "../ui/gui";
import { parseWordList } from "../vocab/parse";
import { pairsFromSet, STARTER_SETS } from "../vocab/sets";

export type MenuAction = { type: "none" } | { type: "map" } | { type: "quick" } | { type: "sound" } | { type: "changed" };

const SET_LABEL: Record<string, string> = { thames: "TAMIZA", hyde: "HYDE", tube: "METRO", soho: "SOHO", baker: "BAKER", ben: "BEN", verbs: "CZAS.", daily: "CODZ." };

const EN_R = { x: 178, y: 170, w: 104, h: 15 };
const PL_R = { x: 286, y: 170, w: 104, h: 15 };
const AREA_R = { x: 178, y: 76, w: 270, h: 92 };

export class Menu {
  scroll = 0;
  pasteOpen = false;
  pasteTitle = "WKLEJ LISTĘ SŁÓWEK";
  flash = "";
  flashT = 0;
  readonly en: Field;
  readonly pl: Field;
  readonly area: Field;
  private pendingAdd = false;

  constructor(host: HTMLElement) {
    this.en = new Field(host, false, "Słówko angielskie");
    this.pl = new Field(host, false, "Słówko polskie");
    this.area = new Field(host, true, "Lista słówek");
    this.en.place(EN_R.x, EN_R.y, EN_R.w, EN_R.h);
    this.pl.place(PL_R.x, PL_R.y, PL_R.w, PL_R.h);
    this.area.place(AREA_R.x, AREA_R.y, AREA_R.w, AREA_R.h);
    this.en.onEnter = () => this.pl.focus();
    this.pl.onEnter = () => (this.pendingAdd = true);
    this.area.onEscape = () => (this.pasteOpen = false);
  }

  setVisible(on: boolean): void {
    this.en.show(on && !this.pasteOpen);
    this.pl.show(on && !this.pasteOpen);
    this.area.show(on && this.pasteOpen);
  }

  openPaste(text = "", title = "WKLEJ LISTĘ SŁÓWEK"): void {
    this.pasteOpen = true;
    this.pasteTitle = title;
    this.area.value = text;
    this.setVisible(true);
    this.area.focus();
  }

  private notify(msg: string): void {
    this.flash = msg;
    this.flashT = 2.2;
  }

  draw(g: Gui, save: SaveData, t: number, dt: number, nextLevel: LevelId): MenuAction {
    const ctx = g.ctx;
    const ic = getIcons();
    let action: MenuAction = { type: "none" };
    this.flashT = Math.max(0, this.flashT - dt);
    this.setVisible(true);

    const cam = Math.round(t * 12);
    drawBackdrop(ctx, 2, cam, t);
    drawWater(ctx, 2, cam, t);
    drawRailing(ctx, 2, cam, VIEW_W, cam);
    drawGround(ctx, 2, cam - 10, VIEW_W + 20, cam);

    drawCentered(ctx, GAME_TITLE.toUpperCase(), VIEW_W / 2, 9, P.GOLD, { scale: 2, bold: true, outline: P.INK, shadow: "#7a4a1e" });
    plaque(ctx, VIEW_W / 2, 29, `${GAME_SUBTITLE.toUpperCase()} · LONDYN`);

    woodBoard(ctx, 14, 47, 452, 174);
    inset(ctx, 22, 55, 144, 158);
    inset(ctx, 172, 55, 286, 158);

    // ---- left: courier
    heading(ctx, "TWÓJ KURIER", 28, 61);
    const cards: [CharacterId, string, string][] = [["ollie", "OLLIE", "Biegacz"], ["maya", "MAYA", "Biegaczka"]];
    cards.forEach(([id, name, role], i) => {
      const x = 28 + i * 68;
      const y = 72;
      const sel = save.settings.character === id;
      rect(ctx, x - 1, y - 1, 66, 82, sel ? P.GOLD : P.INK);
      rect(ctx, x + 1, y + 1, 62, 78, sel ? "#2f7a46" : P.NAVY_DK);
      rect(ctx, x + 1, y + 1, 62, 1, sel ? P.GREEN : P.NAVY);
      rect(ctx, x + 14, y + 57, 36, 2, sel ? "#226e3b" : "#232838");
      if (!sel && g.hover(x, y, 64, 80)) frame(ctx, x - 1, y - 1, 66, 82, P.GOLD_LT);
      const cs = courierSprites(id);
      const img = sel ? cs.run[Math.floor(t * 8) % 4]! : cs.idle[Math.floor(t * 2 + i) % 2]!;
      blitScaled(ctx, img, x + 12, y + 3, 2);
      drawCentered(ctx, name, x + 32, y + 61, P.WHITE, { bold: true, shadow: P.INK });
      drawCentered(ctx, role, x + 32, y + 70, sel ? "#d8f0d0" : P.MUTED);
      if (g.clicked(x, y, 64, 80)) {
        save.settings.character = id;
        action = { type: "changed" };
      }
    });

    heading(ctx, "KIERUNEK NAUKI", 28, 159);
    const modes: [LearnMode, string, number][] = [["pl-en", "PL→EN", 44], ["en-pl", "EN→PL", 44], ["audio", "AUDIO", 38]];
    let mx = 28;
    for (const [m, label, w] of modes) {
      if (g.btn(mx, 170, w, 15, label, save.settings.mode === m ? TONES.green : TONES.wood)) {
        save.settings.mode = m;
        action = { type: "changed" };
      }
      mx += w + 3;
    }
    const on = save.settings.sound;
    if (g.btn(28, 191, 132, 16, on ? "DŹWIĘK+LEKTOR: WŁ." : "DŹWIĘK+LEKTOR: WYŁ.", on ? TONES.green : TONES.grey, { icon: on ? ic.speaker : ic.speakerOff })) {
      action = { type: "sound" };
    }

    // ---- right: word bag
    if (this.pasteOpen) {
      const r = this.drawPaste(g, save, t);
      if (r) action = { type: "changed" };
    } else {
      const r = this.drawBag(g, save, t);
      if (r) action = { type: "changed" };
    }

    // ---- bottom actions
    if (g.btn(70, 228, 210, 19, "MAPA TRASY KURIERA (POZIOMY)", TONES.green, { icon: ic.map })) action = { type: "map" };
    if (g.btn(288, 228, 122, 19, `▶ START: POZIOM ${nextLevel}`, TONES.gold, { bold: false })) action = { type: "quick" };
    if (!this.pasteOpen && g.input.confirm && !g.input.jumpPressed) action = { type: "quick" };

    const help = "←/→ lub A/D — bieg · Spacja/↑/W — skok · R — powtórz wymowę";
    const hw = textWidth(help) + 12;
    panel(ctx, Math.round(VIEW_W / 2 - hw / 2), 253, hw, 13, P.NAVY_DK, P.NAVY);
    drawCentered(ctx, help, VIEW_W / 2, 256, P.CREAM);
    return action;
  }

  private drawBag(g: Gui, save: SaveData, t: number): boolean {
    const ctx = g.ctx;
    const ic = getIcons();
    let changed = false;
    heading(ctx, "WOREK SŁÓWEK", 178, 62);
    drawText(ctx, `(${save.words.length})`, 178, 74, P.GOLD, { shadow: P.WOOD_DEEP });

    // set buttons, two rows
    let sx = 272;
    let sy = 60;
    for (const set of STARTER_SETS) {
      const label = SET_LABEL[set.id] ?? set.name.toUpperCase();
      const w = textWidth(label) + 10;
      if (sx + w > 452) {
        sx = 272;
        sy += 15;
      }
      const active = save.settings.activeSetId === set.id;
      if (g.btn(sx, sy, w, 13, label, active ? TONES.green : TONES.wood)) {
        save.words = pairsFromSet(set.id);
        save.settings.activeSetId = set.id;
        this.scroll = 0;
        this.notify(`WCZYTANO: ${set.name.toUpperCase()}`);
        changed = true;
      }
      sx += w + 3;
    }

    // list
    const lx = 178;
    const ly = 104;
    const lw = 266;
    const rowH = 16;
    const rows = 3;
    const maxScroll = Math.max(0, save.words.length - rows);
    if (g.hover(lx, ly, lw + 8, rows * rowH) && g.input.wheel) this.scroll += g.input.wheel;
    if (g.input.downPressed) this.scroll += 1;
    if (g.input.upPressed) this.scroll -= 1;
    this.scroll = Math.max(0, Math.min(maxScroll, this.scroll));

    if (save.words.length === 0) {
      drawCentered(ctx, "Worek jest pusty. Dodaj słówka!", lx + lw / 2, ly + 30, P.MUTED);
    }
    for (let i = 0; i < rows; i++) {
      const idx = this.scroll + i;
      const w = save.words[idx];
      if (!w) break;
      const y = ly + i * rowH;
      panel(ctx, lx, y, lw, 16, "#7a4a2e", "#8f5a38", "#5f3822", P.WOOD_DEEP);
      const en = fitText(w.en.toUpperCase(), 110);
      drawText(ctx, en, lx + 5, y + 5, P.GOLD, { shadow: P.WOOD_DEEP });
      const px = lx + 5 + textWidth(en) + 4;
      drawText(ctx, fitText(`— ${w.pl.toUpperCase()}`, lx + lw - 36 - px), px, y + 5, P.WHITE, { shadow: P.WOOD_DEEP });
      if (g.btn(lx + lw - 30, y + 2, 12, 12, "", TONES.wood, { icon: ic.speaker })) speakEnglish(w.en);
      if (g.btn(lx + lw - 15, y + 2, 12, 12, "", TONES.wood, { icon: ic.cross })) {
        save.words = save.words.filter((o) => o !== w);
        save.settings.activeSetId = "custom";
        changed = true;
      }
    }
    // scrollbar
    const sbx = lx + lw + 3;
    rect(ctx, sbx, ly, 3, rows * rowH - 2, P.WOOD_DEEP);
    if (maxScroll > 0) {
      const track = rows * rowH - 2;
      const th = Math.max(8, Math.round((track * rows) / save.words.length));
      const ty = ly + Math.round(((track - th) * this.scroll) / maxScroll);
      rect(ctx, sbx, ty, 3, th, P.WOOD_LT);
      if (g.clicked(sbx - 2, ly, 7, track)) {
        this.scroll = Math.round(((g.input.clickY - ly) / track) * maxScroll);
      }
    }

    this.drawInput(ctx, this.en, EN_R, "EN (np. bridge)", t);
    this.drawInput(ctx, this.pl, PL_R, "PL (np. most)", t);
    const add = g.btn(394, 170, 58, 15, "+ DODAJ", TONES.wood);
    if (add || this.pendingAdd) {
      this.pendingAdd = false;
      const en = this.en.value.trim();
      const pl = this.pl.value.trim();
      if (en && pl) {
        save.words = [makePair(en, pl), ...save.words];
        save.settings.activeSetId = "custom";
        this.en.value = "";
        this.pl.value = "";
        this.scroll = 0;
        this.en.focus();
        this.notify(`DODANO: ${en.toUpperCase()}`);
        changed = true;
      } else {
        this.notify("WPISZ OBA SŁÓWKA");
        (en ? this.pl : this.en).focus();
      }
    }

    if (g.btn(178, 191, 134, 16, "WKLEJ LISTĘ SŁÓWEK", TONES.wood, { icon: ic.clip })) this.openPaste();
    if (g.btn(316, 191, 136, 16, "WGRAJ CSV / TXT", TONES.wood, { icon: ic.folder })) {
      pickFile(".csv,.txt,text/csv,text/plain", (text, name) => this.openPaste(text, `IMPORT: ${fitText(name.toUpperCase(), 150, { bold: true })}`));
    }

    if (this.flashT > 0) {
      const msg = fitText(this.flash, 250);
      const w = textWidth(msg) + 10;
      panel(ctx, Math.round(315 - w / 2), 152, w, 13, P.GREEN_DK, P.GREEN);
      drawCentered(ctx, msg, 315, 155, P.WHITE);
    }
    return changed;
  }

  private drawInput(ctx: Ctx, f: Field, r: { x: number; y: number; w: number; h: number }, ph: string, t: number): void {
    rect(ctx, r.x, r.y, r.w, r.h, f.focused ? P.GOLD : P.INK);
    rect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, P.CREAM);
    rect(ctx, r.x + 1, r.y + 1, r.w - 2, 1, "#e6d8bc");
    const maxChars = Math.floor((r.w - 8) / 6);
    const v = f.value;
    if (!v) {
      drawText(ctx, fitText(ph, r.w - 8), r.x + 4, r.y + 4, "#9a8a78");
    } else {
      const chars = [...v];
      const shown = chars.slice(Math.max(0, chars.length - maxChars)).join("");
      drawText(ctx, shown, r.x + 4, r.y + 4, P.INK);
    }
    if (f.focused && Math.floor(t * 2) % 2 === 0) {
      const n = Math.min([...v].length, maxChars);
      rect(ctx, r.x + 4 + n * 6, r.y + 3, 1, 9, P.INK);
    }
  }

  private drawPaste(g: Gui, save: SaveData, t: number): boolean {
    const ctx = g.ctx;
    heading(ctx, this.pasteTitle, 178, 62);
    const r = AREA_R;
    rect(ctx, r.x, r.y, r.w, r.h, this.area.focused ? P.GOLD : P.INK);
    rect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, P.CREAM);
    const text = this.area.value;
    if (!text) {
      const hint = ["Wklej tutaj listę (Ctrl+V), np.:", "bridge - most", "river = rzeka", "boat; łódź", "tower, wieża", "", "Separatory: - — = ; , Tab"];
      hint.forEach((h, i) => drawText(ctx, h, r.x + 5, r.y + 6 + i * 11, "#9a8a78"));
    } else {
      const lines = text.split(/\r?\n/);
      const visible = 8;
      const start = Math.max(0, lines.length - visible);
      lines.slice(start).forEach((ln, i) => {
        drawText(ctx, fitText(ln.replace(/\t/g, " | "), r.w - 10), r.x + 5, r.y + 5 + i * 11, P.INK);
      });
      if (this.area.focused && Math.floor(t * 2) % 2 === 0) {
        const last = lines[lines.length - 1] ?? "";
        const cx = Math.min(r.x + r.w - 4, r.x + 5 + [...last].length * 6);
        rect(ctx, cx, r.y + 4 + (lines.length - 1 - start) * 11, 1, 9, P.INK);
      }
    }
    const pairs = parseWordList(text);
    drawText(ctx, `ROZPOZNANO PAR: ${pairs.length}`, 178, 174, P.GOLD, { bold: true, shadow: P.WOOD_DEEP });
    let changed = false;
    const none = pairs.length === 0;
    if (g.btn(178, 190, 104, 16, "DODAJ DO LISTY", none ? TONES.grey : TONES.green, { disabled: none })) {
      const have = new Set(save.words.map((w) => `${w.en.toLowerCase()}|${w.pl.toLowerCase()}`));
      const fresh = pairs.filter((p) => !have.has(`${p.en.toLowerCase()}|${p.pl.toLowerCase()}`));
      this.apply(save, [...fresh, ...save.words], `DODANO PAR: ${fresh.length}`);
      changed = true;
    }
    if (g.btn(286, 190, 96, 16, "ZASTĄP LISTĘ", none ? TONES.grey : TONES.gold, { disabled: none })) {
      this.apply(save, pairs, `NOWA LISTA: ${pairs.length}`);
      changed = true;
    }
    if (g.btn(386, 190, 62, 16, "ANULUJ", TONES.wood) || g.input.back) {
      this.pasteOpen = false;
      this.setVisible(true);
    }
    return changed;
  }

  private apply(save: SaveData, words: WordPair[], msg: string): void {
    save.words = words;
    save.settings.activeSetId = "custom";
    this.scroll = 0;
    this.pasteOpen = false;
    this.setVisible(true);
    this.notify(msg);
  }
}
