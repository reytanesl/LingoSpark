import { t } from './ui-strings.js';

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

/** Answer must be of the same word family as the stem: share a 3+ letter start or contain most of it. */
export function sameWordFamily(stem, answer) {
  const a = fold(stem);
  const b = fold(answer);
  if (!a || !b || a === b) return false;
  const n = Math.min(3, a.length, b.length);
  if (a.slice(0, n) === b.slice(0, n)) return true;
  const core = a.length > 5 ? a.slice(0, a.length - 2) : a;
  return b.includes(core);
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

export function applyGermanQuality(lesson) {
  if (!lesson || typeof lesson !== 'object') return lesson;
  const out = { ...lesson };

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

  if (out.wordBankTask) {
    const wb = out.wordBankTask;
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
    if (sentences.length < 3) delete out.wordBankTask;
  }

  if (out.wordFormation?.items) {
    const items = out.wordFormation.items
      .map((it) => {
        const sentence = clean(it?.sentence).replace(/\(\s*([^)]*?)\s*\)\s*$/, (_, w) => `(${w.replace(/\s+/g, '').toUpperCase()})`);
        const prompt = clean(it?.prompt).replace(/\s+/g, '').toUpperCase();
        return { ...it, sentence, prompt };
      })
      .filter((it) => it.prompt && clean(it.answer) && !isPlaceholder(it.answer) && sameWordFamily(it.prompt, it.answer));
    out.wordFormation = { ...out.wordFormation, instruction: fixInstruction(out.wordFormation.instruction, 'wordFormFallback'), items, answers: items.map((it) => clean(it.answer)) };
    if (!items.length) delete out.wordFormation;
  }

  if (out.cloze?.items) {
    // Blanks are numbered in the text, so one broken item invalidates the whole cloze.
    const valid = out.cloze.items.every((it) => {
      const opts = (it?.options || []).map((o) => clean(o).toLowerCase());
      return opts.length >= 2 && opts.every(Boolean) && new Set(opts).size === opts.length;
    });
    if (valid) out.cloze = { ...out.cloze, instruction: fixInstruction(out.cloze.instruction, 'clozeFallback') };
    else delete out.cloze;
  }

  return out;
}
