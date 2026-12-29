let ctx: AudioContext | null = null;
let enabled = true;

function ac(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

export function unlockAudio(): void {
  ac();
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType,
  gain = 0.08,
  slide = 0,
): void {
  const audio = ac();
  if (!audio) return;
  const osc = audio.createOscillator();
  const g = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), audio.currentTime + dur);
  g.gain.setValueAtTime(gain, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
  osc.connect(g);
  g.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + dur + 0.02);
}

export const sfx = {
  jump: () => tone(420, 0.09, "square", 0.05, 180),
  land: () => tone(140, 0.06, "triangle", 0.04),
  coin: () => {
    tone(880, 0.07, "square", 0.05);
    tone(1320, 0.1, "square", 0.04);
  },
  correct: () => {
    tone(523, 0.08, "square", 0.06);
    tone(659, 0.1, "square", 0.05);
    tone(784, 0.14, "square", 0.05);
  },
  wrong: () => tone(180, 0.16, "sawtooth", 0.05, -60),
  spring: () => tone(260, 0.12, "square", 0.06, 220),
  stomp: () => tone(200, 0.1, "square", 0.06, 140),
  checkpoint: () => {
    tone(392, 0.1, "triangle", 0.05);
    tone(523, 0.16, "triangle", 0.05);
  },
  finish: () => {
    tone(523, 0.12, "square", 0.05);
    tone(659, 0.12, "square", 0.05);
    tone(784, 0.2, "square", 0.05);
  },
  click: () => tone(640, 0.05, "square", 0.04),
  bridge: () => tone(300, 0.05, "triangle", 0.04, 40),
  hurt: () => tone(110, 0.2, "sawtooth", 0.06, -40),
  ui: () => tone(500, 0.04, "square", 0.035),
};
