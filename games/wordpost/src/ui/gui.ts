import { sfx } from "../audio/sfx";
import { hit, type InputState } from "../engine/input";
import type { TextOpts } from "../render/font";
import type { Ctx } from "../render/pix";
import { button, type Tone } from "../render/widgets";

/** Immediate-mode buttons: drawn and hit-tested in the same frame. */
export class Gui {
  ctx: Ctx;
  input: InputState;
  consumed = false;

  constructor(ctx: Ctx, input: InputState) {
    this.ctx = ctx;
    this.input = input;
  }

  hover(x: number, y: number, w: number, h: number): boolean {
    return hit(this.input.mouseX, this.input.mouseY, x, y, w, h);
  }

  clicked(x: number, y: number, w: number, h: number): boolean {
    if (this.consumed || !this.input.click) return false;
    if (!hit(this.input.clickX, this.input.clickY, x, y, w, h)) return false;
    this.consumed = true;
    sfx.ui();
    return true;
  }

  btn(x: number, y: number, w: number, h: number, label: string, tone: Tone, o: { bold?: boolean; icon?: HTMLCanvasElement; text?: TextOpts; disabled?: boolean } = {}): boolean {
    const hover = !o.disabled && this.hover(x, y, w, h);
    const opts: { hover?: boolean; bold?: boolean; icon?: HTMLCanvasElement; text?: TextOpts } = { hover };
    if (o.bold !== undefined) opts.bold = o.bold;
    if (o.icon) opts.icon = o.icon;
    if (o.text) opts.text = o.text;
    button(this.ctx, x, y, w, h, label, tone, opts);
    return !o.disabled && this.clicked(x, y, w, h);
  }
}
