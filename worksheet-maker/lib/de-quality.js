import { t } from './ui-strings.js';
import { languageDirective } from './language-prompt.js';

/**
 * Post-checks for German (DaF) worksheets. The model sometimes (a) keeps the English wording of the
 * fixed task formats, (b) writes cloze items whose options repeat, (c) invents unrelated or placeholder
 * words in word formation / word banks. Everything here only removes or rewrites clearly broken items.
 */

const PLACEHOLDERS = new Set(['scrambled', 'answer', 'answers', 'word', 'words', 'term', 'terms', 'distractor', 'option', 'worda', 'wordb']);
const ENGLISH_HINT = /\b(the|each|with|from|complete|choose|match|translate|write|sentences?|words?|box|gap|option|best|meaning|letter|brackets?)\b/i;
const GERMAN_HINT = /\b(sie|der|die|das|und|mit|aus|ein|eine|einem|den|dem|jede[ns]?|ergänzen|ordnen|wählen|übersetzen|wörter|wort|sätze|lücke|kasten)\b|[äöüß]/i;

const clean = (v) => String(v ?? '').trim();
const fold = (v) => clean(v).toLowerCase().normalize('NFC')
  .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '');

export function looksEnglishInstruction(text) {
  const s = clean(text);
  if (!s) return false;
  return ENGLISH_HINT.test(s) && !GERMAN_HINT.test(s);
}

function fixInstruction(text, fallbackKey) {
  return looksEnglishInstruction(text) ? t('de', fallbackKey) : text;
}

function isPlaceholder(word) {
  return PLACEHOLDERS.has(clean(word).toLowerCase());
}

// Separable/inseparable prefixes a derivation may add (folded: ä/ö/ü -> a/o/u, ß -> ss).
const PREFIXES = ['zusammen', 'zuruck', 'nach', 'miss', 'uber', 'unter', 'auf', 'aus', 'ein', 'mit', 'vor', 'weg',
  'ab', 'an', 'be', 'er', 'ge', 'ver', 'zer', 'zu', 'un', 'ent', 'um'];
const ADJ_INFLECTION = new Set(['e', 'em', 'en', 'er', 'es', 'ern', 'st', 'est', 't', 'te', 'ten', 's', 'n',
  'ere', 'erem', 'eren', 'erer', 'eres', 'ste', 'stem', 'sten', 'ster', 'stes', 'este', 'esten', 'ester']);
const VERB_INFLECTION = new Set(['', 'e', 'st', 't', 'et', 'est', 'te', 'ten', 'test', 'tet', 'n', 'en']);
const MAX_SUFFIX = 7;

function rootsOf(stem) {
  const roots = new Set([stem]);
  if (stem.endsWith('en') && stem.length - 2 >= 3) roots.add(stem.slice(0, -2));
  else if (stem.endsWith('n') && stem.length - 1 >= 3) roots.add(stem.slice(0, -1));
  else if (stem.endsWith('e') && stem.length - 1 >= 3) roots.add(stem.slice(0, -1));
  return [...roots];
}

/** The answer folded, plus variants with up to two prefixes stripped (and the infinitive "zu" removed). */
function answerCandidates(answer) {
  const out = [{ word: answer, prefixed: false }];
  let frontier = [{ word: answer, prefixed: false, depth: 0 }];
  while (frontier.length) {
    const next = [];
    for (const f of frontier) {
      if (f.depth >= 2) continue;
      for (const p of PREFIXES) {
        if (!f.word.startsWith(p) || f.word.length - p.length < 3) continue;
        const rest = f.word.slice(p.length);
        const variants = [rest];
        // abzubauen = ab + zu + bauen
        if (rest.startsWith('zu') && rest.length - 2 >= 3) variants.push(rest.slice(2));
        for (const v of variants) {
          const entry = { word: v, prefixed: true };
          out.push(entry);
          next.push({ ...entry, depth: f.depth + 1 });
        }
      }
    }
    frontier = next;
  }
  return out;
}

/**
 * Word formation: the answer must be a real derivation of the bracketed stem — same lexical root
 * (prefixes, suffixes and Umlaut allowed), built FROM the stem. So:
 *  - a different root is rejected (EXPERIMENT -> Experten),
 *  - a back-formation that shortens the stem is rejected (QUALITATIV -> Qualität),
 *  - a bare inflection is not a "different form" (SICHER -> sichere/sicherer, FAHREN -> fahre),
 *  - a long compound is rejected (UMWELT -> umweltfreundliche; suffix part longer than 7 letters).
 * Accepted: SICHER -> Sicherheit, ENTSCHEIDEN -> Entscheidung, FAHREN -> Fahrer, BAUEN -> abbauen / abzubauen.
 */
export function sameWordFamily(stem, answer) {
  const s = fold(stem);
  const a = fold(answer);
  if (!s || !a || s === a || s.length < 3) return false;
  const verbStem = s.endsWith('en') || s.endsWith('rn') || s.endsWith('ln');
  for (const cand of answerCandidates(a)) {
    for (const root of rootsOf(s)) {
      if (!cand.word.startsWith(root)) continue;
      const rem = cand.word.slice(root.length);
      if (rem.length > MAX_SUFFIX) continue;
      if (!cand.prefixed) {
        if (verbStem && VERB_INFLECTION.has(rem) && root !== s) continue;
        if (cand.word.startsWith(s) && ADJ_INFLECTION.has(cand.word.slice(s.length))) continue;
      }
      return true;
    }
  }
  return false;
}

function cleanBank(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : [])
    .map(clean)
    .filter((w) => w && !isPlaceholder(w))
    .filter((w) => {
      const k = w.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

/**
 * Check + clean a German lesson. Returns { lesson, dropped, repair }:
 *  - dropped: [{ task, reason, count }] everything removed or shortened,
 *  - repair: task keys that lost so much that one regeneration is worth trying.
 */
export function checkGermanQuality(lesson) {
  if (!lesson || typeof lesson !== 'object') return { lesson, dropped: [], repair: [] };
  const out = { ...lesson };
  const dropped = [];
  const repair = [];

  if (Array.isArray(out.vocabBuilding)) {
    const fixed = {
      match: t('de', 'collocateFallback'),
      box: 'Ergänzen Sie die Sätze mit je einem Wort aus dem Kasten.',
      translate: 'Übersetzen Sie die Wörter in Klammern ins Deutsche und ergänzen Sie die Wendungen aus dem Text.',
    };
    out.vocabBuilding = out.vocabBuilding.map((task) => {
      if (!task || typeof task !== 'object') return task;
      const kind = String(task.kind || '').toLowerCase();
      const next = { ...task };
      if (looksEnglishInstruction(task.instruction)) next.instruction = fixed[kind] || t('de', 'practiceFallback');
      if (Array.isArray(task.wordBank)) next.wordBank = cleanBank(task.wordBank);
      return next;
    });
  }

  if (out.vocabMatch) out.vocabMatch = { ...out.vocabMatch, instruction: fixInstruction(out.vocabMatch.instruction, 'matchFallback') };
  if (out.whatIf) out.whatIf = { ...out.whatIf, instruction: fixInstruction(out.whatIf.instruction, 'whatIfFallback') };
  if (out.preReading) out.preReading = { ...out.preReading, instruction: fixInstruction(out.preReading.instruction, 'preReadFallback') };
  if (out.comprehension?.gapFill) {
    out.comprehension = { ...out.comprehension, gapFill: { ...out.comprehension.gapFill, instruction: fixInstruction(out.comprehension.gapFill.instruction, 'gapFallback') } };
  }
  if (Array.isArray(out.grammarPractice)) {
    out.grammarPractice = out.grammarPractice.map((g) => (g && typeof g === 'object'
      ? { ...g, instruction: fixInstruction(g.instruction, 'grammarFallback') } : g));
  }
  if (out.guidedWriting) out.guidedWriting = { ...out.guidedWriting, instruction: fixInstruction(out.guidedWriting.instruction, 'guidedWritingFallback') };

  if (out.wordBankTask) {
    const wb = out.wordBankTask;
    const before = (wb.sentences || []).length;
    const bank = cleanBank(wb.wordBank);
    const inBank = new Set(bank.map((w) => w.toLowerCase()));
    const used = new Set();
    const sentences = [];
    const answers = [];
    (wb.sentences || []).forEach((sentence, i) => {
      const ans = clean((wb.answers || [])[i]);
      const k = ans.toLowerCase();
      // One bank word per gap: skip gaps whose answer is repeated or not in the box.
      if (!ans || used.has(k) || !inBank.has(k)) return;
      used.add(k);
      sentences.push(sentence);
      answers.push(ans);
    });
    out.wordBankTask = { ...wb, instruction: fixInstruction(wb.instruction, 'wordBankFallback'), wordBank: bank, sentences, answers };
    if (sentences.length < before) dropped.push({ task: 'wordBankTask', reason: 'Lücken mit doppelter oder fehlender Antwort', count: before - sentences.length });
    if (sentences.length < 3) {
      delete out.wordBankTask;
      repair.push('wordBankTask');
    } else if (sentences.length < 4 && before >= 4) repair.push('wordBankTask');
  }

  if (out.wordFormation?.items) {
    const before = out.wordFormation.items.length;
    const seenStems = new Set();
    const items = out.wordFormation.items
      .map((it) => {
        const sentence = clean(it?.sentence).replace(/\(\s*([^)]*?)\s*\)\s*$/, (_, w) => `(${w.replace(/\s+/g, '').toUpperCase()})`);
        const prompt = clean(it?.prompt).replace(/\s+/g, '').toUpperCase();
        return { ...it, sentence, prompt };
      })
      .filter((it) => it.prompt && clean(it.answer) && !isPlaceholder(it.answer) && sameWordFamily(it.prompt, it.answer))
      .filter((it) => {
        const k = fold(it.prompt);
        if (seenStems.has(k)) return false; // each stem only once
        seenStems.add(k);
        return true;
      });
    if (items.length < before) dropped.push({ task: 'wordFormation', reason: 'Antwort keine echte Ableitung des Stammworts (oder Stamm wiederholt)', count: before - items.length });
    out.wordFormation = { ...out.wordFormation, instruction: fixInstruction(out.wordFormation.instruction, 'wordFormFallback'), items, answers: items.map((it) => clean(it.answer)) };
    if (items.length < 3) {
      delete out.wordFormation;
      repair.push('wordFormation');
    } else if (items.length < 4 && before >= 4) repair.push('wordFormation');
  }

  if (out.cloze?.items) {
    // Blanks are numbered in the text, so one broken item invalidates the whole cloze.
    const bad = out.cloze.items.filter((it) => {
      const opts = (it?.options || []).map((o) => clean(o).toLowerCase());
      return !(opts.length >= 2 && opts.every(Boolean) && new Set(opts).size === opts.length);
    });
    if (!bad.length) out.cloze = { ...out.cloze, instruction: fixInstruction(out.cloze.instruction, 'clozeFallback') };
    else {
      delete out.cloze;
      dropped.push({ task: 'cloze', reason: 'Optionen wiederholen sich', count: bad.length });
      repair.push('cloze');
    }
  }

  return { lesson: out, dropped, repair };
}

export function applyGermanQuality(lesson) {
  return checkGermanQuality(lesson).lesson;
}

const REPAIR_SPECS = {
  cloze: `"cloze": {"instruction": "Wählen Sie für jede Lücke die passende Option.", "text": "Absatz mit (1), (2), (3) …", "items": [{"blank": 1, "options": ["entscheidet", "entscheiden", "entschieden"], "answer": "A"}]}
  - 4–6 Lücken; je drei VERSCHIEDENE Optionen (A/B/C), genau eine richtig; alle Buchstaben A, B, C kommen vor.`,
  wordBankTask: `"wordBankTask": {"instruction": "Ergänzen Sie die Sätze mit Wörtern aus dem Kasten.", "wordBank": ["Wort1", "Wort2"], "sentences": ["Satz mit ____."], "answers": ["Wort1"]}
  - 6–8 Wörter im Kasten (höchstens 2 Ablenker), 5–6 Sätze mit je einer Lücke; jedes Antwortwort kommt genau einmal vor und steht im Kasten.`,
  wordFormation: `"wordFormation": {"instruction": "Ergänzen Sie jeden Satz mit einer anderen Form des Wortes in Klammern.", "items": [{"sentence": "Die ____ ist wichtig. (SICHER)", "prompt": "SICHER", "answer": "Sicherheit"}]}
  - 6 Sätze, jeder mit EINEM Stammwort in GROSSBUCHSTABEN ohne Leerzeichen in Klammern, jedes Stammwort nur einmal.
  - Die Antwort ist eine echte Ableitung desselben Wortstamms (Präfix/Suffix/Umlaut/Wortartwechsel), z. B. ENTSCHEIDEN → Entscheidung, FAHREN → Fahrer, FREUND → freundlich. Nie ein anderes Wort (EXPERIMENT → Experten ist falsch), nie nur eine Endung (SICHER → sichere ist falsch), kein langes Kompositum.`,
};

export function buildGermanRepairPrompt(lesson, tasks) {
  const text = clean(lesson.sourceText || (lesson.sourceParagraphs || []).join('\n\n')).slice(0, 7000);
  const specs = tasks.map((k) => REPAIR_SPECS[k]).filter(Boolean).join('\n');
  return `Du bist DaF-Lehrkraft (Deutsch als Fremdsprache). Erstelle NUR die folgenden Aufgaben für ein Arbeitsblatt neu (Niveau ${lesson.cefr || 'B1'}, Titel "${clean(lesson.title)}").
Alles Schülersichtbare ist Deutsch. Nur echte, korrekt geschriebene Wörter des Standarddeutschen; nichts erfinden, kein Englisch, keine Platzhalter.

TEXT:
"""
${text || '(kein Text — schreibe thematisch passende Sätze zum Titel)'}
"""
${languageDirective('de')}
Gib genau ein JSON-Objekt mit diesen Schlüsseln zurück, nichts anderes:
{
  ${specs}
}
CRITICAL OUTPUT RULES: Start with { and end with }. No markdown fences, no commentary.`;
}

/**
 * One regeneration attempt for the tasks the check had to remove or shorten.
 * `generate(prompt)` must return a parsed JSON object. Never throws; whatever stays broken stays removed
 * and is noted for the teacher in teacherNotes.
 */
export async function repairGermanLesson(lesson, generate) {
  let { lesson: current, dropped, repair } = checkGermanQuality(lesson);
  const log = { repaired: [], stillMissing: [] };
  if (repair.length && typeof generate === 'function') {
    try {
      const raw = await generate(buildGermanRepairPrompt(current, repair));
      for (const key of repair) {
        if (!raw || typeof raw[key] !== 'object' || !raw[key]) continue;
        const probe = checkGermanQuality({ ...current, language: 'de', [key]: raw[key] }).lesson[key];
        if (!probe) continue;
        const had = current[key];
        const size = (v) => (v?.items || v?.sentences || []).length;
        if (!had || size(probe) > size(had)) {
          current = { ...current, [key]: probe };
          log.repaired.push(key);
        }
      }
    } catch (error) {
      console.warn(`German repair failed: ${error?.message || error}`);
    }
  }
  log.stillMissing = repair.filter((k) => !current[k]);
  if (log.stillMissing.length) {
    const names = { cloze: 'Lückentext (Sprachbausteine)', wordBankTask: 'Wortkasten-Aufgabe', wordFormation: 'Wortbildung' };
    const note = `Hinweis: ${log.stillMissing.map((k) => names[k] || k).join(', ')} wurde automatisch entfernt, weil die KI keine korrekte Aufgabe geliefert hat. Bitte das Arbeitsblatt neu erstellen, wenn Sie diese Aufgabe brauchen.`;
    current = { ...current, teacherNotes: [clean(current.teacherNotes), note].filter(Boolean).join('\n\n') };
  }
  return { lesson: current, dropped, ...log };
}
