import { setVirtual } from "../engine/input";

/** Builds on-screen controls for touch devices and returns a visibility toggle. */
export function setupTouch(host: HTMLElement): (on: boolean) => void {
  const touchy = window.matchMedia("(pointer: coarse)").matches;
  host.hidden = true;
  if (!touchy) return () => undefined;
  const mk = (label: string, name: "left" | "right" | "jump"): HTMLButtonElement => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "touch-btn";
    b.textContent = label;
    const down = (e: Event) => {
      e.preventDefault();
      setVirtual(name, true);
    };
    const up = (e: Event) => {
      e.preventDefault();
      setVirtual(name, false);
    };
    b.addEventListener("pointerdown", down);
    b.addEventListener("pointerup", up);
    b.addEventListener("pointerleave", up);
    b.addEventListener("pointercancel", up);
    return b;
  };
  const left = document.createElement("div");
  left.className = "touch-group";
  left.append(mk("◀", "left"), mk("▶", "right"));
  host.replaceChildren(left, mk("▲", "jump"));
  return (on) => {
    host.hidden = !on;
  };
}
