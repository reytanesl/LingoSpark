/** Invisible DOM inputs laid over canvas fields so typing, IME and paste work natively. */
export class Field {
  readonly el: HTMLInputElement | HTMLTextAreaElement;
  onEnter: (() => void) | null = null;
  onEscape: (() => void) | null = null;

  constructor(host: HTMLElement, multiline = false, label = "") {
    const el = multiline ? document.createElement("textarea") : document.createElement("input");
    if (el instanceof HTMLInputElement) {
      el.type = "text";
      el.maxLength = 28;
      el.autocomplete = "off";
    }
    el.spellcheck = false;
    el.className = "pix-field";
    el.setAttribute("aria-label", label);
    el.addEventListener("keydown", (e) => {
      const k = (e as KeyboardEvent).key;
      if (k === "Enter" && !multiline) {
        e.preventDefault();
        this.onEnter?.();
      } else if (k === "Escape") {
        e.preventDefault();
        el.blur();
        this.onEscape?.();
      }
    });
    this.el = el;
    host.append(el);
  }

  get value(): string {
    return this.el.value;
  }

  set value(v: string) {
    this.el.value = v;
  }

  get focused(): boolean {
    return document.activeElement === this.el;
  }

  place(x: number, y: number, w: number, h: number): void {
    const st = this.el.style;
    st.left = `${(x / 480) * 100}%`;
    st.top = `${(y / 270) * 100}%`;
    st.width = `${(w / 480) * 100}%`;
    st.height = `${(h / 270) * 100}%`;
  }

  show(on: boolean): void {
    this.el.hidden = !on;
    if (!on && this.focused) this.el.blur();
  }

  focus(): void {
    this.el.focus({ preventScroll: true });
  }
}

export function pickFile(accept: string, done: (text: string, name: string) => void): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = accept;
  input.className = "pix-file";
  input.style.display = "none";
  document.body.append(input);
  input.addEventListener("change", () => {
    const f = input.files?.[0];
    if (!f) {
      input.remove();
      return;
    }
    void f.text().then((t) => {
      done(t, f.name);
      input.remove();
    });
  });
  input.addEventListener("cancel", () => input.remove());
  input.click();
}
