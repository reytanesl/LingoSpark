import { STORAGE_KEY } from "./constants";
import type { DeliveryRecord, LevelId, SaveData, Settings, WordPair } from "./types";
import { STARTER_SETS, defaultWords } from "./vocab/sets";

const DEFAULT_SETTINGS: Settings = {
  character: "maya",
  mode: "pl-en",
  sound: true,
  activeSetId: "thames",
};

function uid(): string {
  return `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function makePair(en: string, pl: string): WordPair {
  return { id: uid(), en: en.trim(), pl: pl.trim() };
}

function sanitizeWords(raw: unknown): WordPair[] {
  if (!Array.isArray(raw)) return defaultWords();
  const out: WordPair[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const en = typeof rec.en === "string" ? rec.en.trim() : "";
    const pl = typeof rec.pl === "string" ? rec.pl.trim() : "";
    if (!en || !pl) continue;
    const id = typeof rec.id === "string" && rec.id ? rec.id : uid();
    out.push({ id, en, pl });
  }
  return out.length > 0 ? out : defaultWords();
}

function sanitizeSettings(raw: unknown): Settings {
  const s = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== "object") return s;
  const rec = raw as Record<string, unknown>;
  if (rec.character === "ollie" || rec.character === "oli") s.character = "ollie";
  if (rec.character === "maya" || rec.character === "maja") s.character = "maya";
  if (rec.mode === "pl-en" || rec.mode === "en-pl" || rec.mode === "audio") s.mode = rec.mode;
  if (typeof rec.sound === "boolean") s.sound = rec.sound;
  if (typeof rec.activeSetId === "string") s.activeSetId = rec.activeSetId;
  return s;
}

function sanitizeDeliveries(raw: unknown): DeliveryRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: DeliveryRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.levelId !== "number" || !isLevelId(rec.levelId)) continue;
    out.push({
      levelId: rec.levelId,
      stars: typeof rec.stars === "number" ? rec.stars : 1,
      score: typeof rec.score === "number" ? rec.score : 0,
      accuracy: typeof rec.accuracy === "number" ? rec.accuracy : 0,
      bestStreak: typeof rec.bestStreak === "number" ? rec.bestStreak : 0,
      at: typeof rec.at === "number" ? rec.at : Date.now(),
    });
  }
  return out;
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        words: defaultWords(),
        settings: { ...DEFAULT_SETTINGS },
        deliveries: [],
        reviewIds: [],
      };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") throw new Error("bad save");
    const rec = parsed as Record<string, unknown>;
    const reviewIds = Array.isArray(rec.reviewIds)
      ? rec.reviewIds.filter((id): id is string => typeof id === "string")
      : [];
    return {
      words: sanitizeWords(rec.words),
      settings: sanitizeSettings(rec.settings),
      deliveries: sanitizeDeliveries(rec.deliveries),
      reviewIds,
    };
  } catch {
    return {
      words: defaultWords(),
      settings: { ...DEFAULT_SETTINGS },
      deliveries: [],
      reviewIds: [],
    };
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* private mode / quota */
  }
}

export function bestStars(deliveries: DeliveryRecord[], levelId: number): number {
  let best = 0;
  for (const d of deliveries) {
    if (d.levelId === levelId && d.stars > best) best = d.stars;
  }
  return best;
}

export function setById(id: string): WordPair[] {
  const found = STARTER_SETS.find((s) => s.id === id);
  return found ? found.pairs.map((p) => makePair(p.en, p.pl)) : defaultWords();
}

export function isLevelId(n: number): n is LevelId {
  return n === 1 || n === 2 || n === 3 || n === 4 || n === 5 || n === 6;
}
