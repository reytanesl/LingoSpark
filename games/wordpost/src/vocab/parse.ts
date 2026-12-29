import { makePair } from "../storage";
import type { WordPair } from "../types";

// Prefer unambiguous separators first so hyphenated words survive in CSV rows.
const SEPS = [/\t/, /\s*;\s*/, /\s*—\s*/, /\s*=\s*/, /\s*,\s*/, /\s+-\s+/, /\s*-\s*/];

function clean(s: string): string {
  return s.trim().replace(/^"(.*)"$/, "$1").trim();
}

export function parsePairLine(line: string): { en: string; pl: string } | null {
  const trimmed = line.trim().replace(/^\uFEFF/, "");
  if (!trimmed || trimmed.startsWith("#")) return null;
  for (const sep of SEPS) {
    const m = sep.exec(trimmed);
    if (!m) continue;
    const en = clean(trimmed.slice(0, m.index));
    const pl = clean(trimmed.slice(m.index + m[0].length));
    if (en && pl) return { en, pl };
  }
  return null;
}

const HEADERS = new Set(["en", "english", "angielski", "word", "słowo", "slowo"]);

export function parseWordList(text: string): WordPair[] {
  const out: WordPair[] = [];
  const seen = new Set<string>();
  text.split(/\r?\n/).forEach((line, i) => {
    const pair = parsePairLine(line);
    if (!pair) return;
    if (i === 0 && HEADERS.has(pair.en.toLowerCase())) return;
    const key = `${pair.en.toLowerCase()}|${pair.pl.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(makePair(pair.en, pair.pl));
  });
  return out;
}

export function countPairs(text: string): number {
  return parseWordList(text).length;
}
