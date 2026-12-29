import type { LearnMode, WordPair } from "../types";
import { FALLBACK_DICT } from "./sets";

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = a[i];
    const other = a[j];
    if (tmp === undefined || other === undefined) continue;
    a[i] = other;
    a[j] = tmp;
  }
  return a;
}

function labelOf(pair: WordPair, mode: LearnMode): string {
  if (mode === "en-pl") return pair.pl;
  return pair.en;
}

export function promptOf(pair: WordPair, mode: LearnMode): string {
  if (mode === "pl-en") return pair.pl.toUpperCase();
  if (mode === "en-pl") return pair.en.toUpperCase();
  return "POSŁUCHAJ (R)";
}

export function optionLabel(pair: WordPair, mode: LearnMode): string {
  return labelOf(pair, mode).toUpperCase();
}

export function pickDistractors(
  target: WordPair,
  pool: WordPair[],
  mode: LearnMode,
  rng: () => number = Math.random,
): WordPair[] {
  const targetLabel = labelOf(target, mode).toLowerCase();
  const targetLen = targetLabel.length;
  const candidates = pool.filter(
    (p) => p.id !== target.id && labelOf(p, mode).toLowerCase() !== targetLabel,
  );
  const scored = candidates.map((c) => ({ c, s: Math.abs(labelOf(c, mode).length - targetLen) + rng() * 2.5 }));
  scored.sort((a, b) => a.s - b.s);
  candidates.splice(0, candidates.length, ...scored.map((e) => e.c));
  const picked: WordPair[] = [];
  const used = new Set<string>([targetLabel]);
  for (const c of candidates) {
    const lab = labelOf(c, mode).toLowerCase();
    if (used.has(lab)) continue;
    used.add(lab);
    picked.push(c);
    if (picked.length === 2) break;
  }
  let fi = 0;
  while (picked.length < 2 && fi < FALLBACK_DICT.length) {
    const fb = FALLBACK_DICT[fi];
    fi += 1;
    if (!fb) break;
    const lab = (mode === "en-pl" ? fb.pl : fb.en).toLowerCase();
    if (used.has(lab)) continue;
    used.add(lab);
    picked.push({ id: `fb-${fb.en}`, en: fb.en, pl: fb.pl });
  }
  return picked;
}

export function buildOptions(
  target: WordPair,
  pool: WordPair[],
  mode: LearnMode,
  rng: () => number,
): WordPair[] {
  const distractors = pickDistractors(target, pool, mode, rng);
  return shuffle([target, ...distractors], rng);
}

export function mulberry32(seed: number): () => number {
  let t = seed | 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickLevelWords(pool: WordPair[], count: number, rng: () => number): WordPair[] {
  const src = pool.length > 0 ? pool : FALLBACK_DICT.map((p, i) => ({ id: `fb-${i}`, en: p.en, pl: p.pl }));
  const shuffled = shuffle(src, rng);
  const out: WordPair[] = [];
  let i = 0;
  while (out.length < count) {
    const w = shuffled[i % shuffled.length];
    if (w) out.push(w);
    i += 1;
    if (i > count * 4) break;
  }
  return out;
}
