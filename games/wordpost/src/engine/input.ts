export interface InputState {
  left: boolean;
  right: boolean;
  jump: boolean;
  jumpPressed: boolean;
  jumpReleased: boolean;
  confirm: boolean;
  back: boolean;
  replay: boolean;
  leftPressed: boolean;
  rightPressed: boolean;
  mouseX: number;
  mouseY: number;
  click: boolean;
  clickX: number;
  clickY: number;
  wheel: number;
  upPressed: boolean;
  downPressed: boolean;
}

const keys = new Set<string>();
const pressed = new Set<string>();
const released = new Set<string>();

let mouseX = 0;
let mouseY = 0;
let click = false;
let clickX = 0;
let clickY = 0;
let wheel = 0;

function typing(e: KeyboardEvent): boolean {
  const t = e.target;
  return t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;
}
let canvas: HTMLCanvasElement | null = null;

function norm(code: string): string {
  return code;
}

export function bindInput(target: HTMLCanvasElement): void {
  canvas = target;
  window.addEventListener("keydown", (e) => {
    if (typing(e)) return;
    const k = norm(e.code);
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener("keyup", (e) => {
    const k = norm(e.code);
    keys.delete(k);
    released.add(k);
  });
  const toLocal = (clientX: number, clientY: number): { x: number; y: number } => {
    if (!canvas) return { x: 0, y: 0 };
    const r = canvas.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * canvas.width;
    const y = ((clientY - r.top) / r.height) * canvas.height;
    return { x, y };
  };
  target.addEventListener("pointermove", (e) => {
    const p = toLocal(e.clientX, e.clientY);
    mouseX = p.x;
    mouseY = p.y;
  });
  target.addEventListener("pointerdown", (e) => {
    const p = toLocal(e.clientX, e.clientY);
    mouseX = p.x;
    mouseY = p.y;
    click = true;
    clickX = p.x;
    clickY = p.y;
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
  });
  target.addEventListener("wheel", (e) => {
    e.preventDefault();
    wheel += Math.sign(e.deltaY);
  }, { passive: false });
  window.addEventListener("blur", () => keys.clear());
}

export function setVirtual(name: "left" | "right" | "jump", down: boolean): void {
  const map = { left: "ArrowLeft", right: "ArrowRight", jump: "Space" } as const;
  const k = map[name];
  if (down) {
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  } else {
    keys.delete(k);
    released.add(k);
  }
}

function any(...codes: string[]): boolean {
  return codes.some((c) => keys.has(c));
}

function anyPressed(...codes: string[]): boolean {
  return codes.some((c) => pressed.has(c));
}

function anyReleased(...codes: string[]): boolean {
  return codes.some((c) => released.has(c));
}

export function readInput(): InputState {
  const state: InputState = {
    left: any("KeyA", "ArrowLeft"),
    right: any("KeyD", "ArrowRight"),
    jump: any("Space", "KeyW", "ArrowUp"),
    jumpPressed: anyPressed("Space", "KeyW", "ArrowUp"),
    jumpReleased: anyReleased("Space", "KeyW", "ArrowUp"),
    confirm: anyPressed("Enter", "Space"),
    back: anyPressed("Escape"),
    replay: anyPressed("KeyR"),
    leftPressed: anyPressed("KeyA", "ArrowLeft"),
    rightPressed: anyPressed("KeyD", "ArrowRight"),
    mouseX,
    mouseY,
    click,
    clickX,
    clickY,
    wheel,
    upPressed: anyPressed("ArrowUp", "KeyW"),
    downPressed: anyPressed("ArrowDown", "KeyS"),
  };
  wheel = 0;
  pressed.clear();
  released.clear();
  click = false;
  return state;
}

export function hit(x: number, y: number, rx: number, ry: number, rw: number, rh: number): boolean {
  return x >= rx && y >= ry && x < rx + rw && y < ry + rh;
}
