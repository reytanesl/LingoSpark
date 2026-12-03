import { normalizeLanguage } from './ui-strings.js';

/** Extra model instructions when the teacher is on the German (DaF) tab. */
export function languageDirective(language) {
  if (normalizeLanguage(language) !== 'de') return '';
  return `
OUTPUT LANGUAGE (mandatory): German.
You are writing a DaF (Deutsch als Fremdsprache) lesson, not ESL/EFL.
- Every student-facing string in the JSON must be German: title, introduction, instructions, questions, options, definitions, discussion prompts, scenario, debate points, reflection, teacherNotes, sourceInstruction, lingoSparkList definitions, and all slide headers.
- imageSearch stays in English: 2–6 words naming what a photo of the article's main idea would show.
- Keep the source reading/listening text in its original wording unless the teacher asked to adapt. If adapting, rewrite in German at the target CEFR (keep German if the source is already German).
- Topic-only: write an original classroom reading in German.
- True/false statements in German. The JSON answer field is still a boolean true/false, never the words Wahr/Falsch.
- Word formation uses German stems in CAPITALS, e.g. „Ihre Idee war sehr ____. (SCHÖN)“ → answer „schön“ is WRONG (same word); use a changed form such as „Schönheit“ or „verschönern“. The answer must always differ from the bracketed stem (ignore case). A1–A2: common patterns (ge-, un-, -ung, -heit, -er). B2+: less obvious affixes, Umlaut, trennbare Verben.
- Cloze and word bank are Sprachbausteine (grammar and precise lexis), not "Use of English".
- Grammar practice: two different activity kinds on the stated grammar point (Grammatikschwerpunkt), student instructions in German.
- Slide headers in German (Lückentext, Multiple Choice, Wahr oder Falsch, Wortbildung, Diskussion, Grammatikübung, …).
- Source slide: date "Datum unbekannt" if unknown (not "Date not stated").
- FIXED FORMATS IN GERMAN (these replace the English wording given elsewhere in this prompt; never output English instructions):
  - vocabBuilding "match": „Ordnen Sie jedes Wort links dem Wort zu, mit dem es im Text eine Verbindung bildet.“
  - vocabBuilding "box": „Ergänzen Sie die Sätze mit je einem Wort aus dem Kasten.“
  - vocabBuilding "translate": „Übersetzen Sie die Wörter in Klammern ins Deutsche und ergänzen Sie die Wendungen aus dem Text.“ (the bracket holds the Polish meaning; the answer is the German word(s))
  - vocabMatch: „Ordnen Sie jedes Wort seiner Bedeutung zu. Schreiben Sie den Buchstaben.“
  - wordFormation: „Ergänzen Sie jeden Satz mit einer anderen Form des Wortes in Klammern.“
  - cloze: „Wählen Sie für jede Lücke die passende Option.“; wordBank: „Ergänzen Sie die Sätze mit Wörtern aus dem Kasten.“
  - whatIf: „Denken Sie über diese Situationen nach. Nutzen Sie Ihre Ideen.“
- REAL GERMAN ONLY (mandatory): every German word you write must be a real, correctly spelled word of standard German (as in the Duden). Never invent, blend or misspell words, never use placeholder words (no "scrambled", "answer", "words", "term", "word"), and never mix in English or Polish — the only exception is the Polish gloss in brackets in the "translate" task. Nouns are capitalised; give nouns in vocabulary lists with their article (der/die/das) and plural where useful.
- Word formation (German): the bracketed stem is ONE word in capitals with no spaces, e.g. „(SCHNELL)“. The answer must be a real derivation of the SAME word family, formed by a regular pattern (suffix -ung, -heit, -keit, -lich, -ig, -er, -in; prefix un-, ver-, be-, er-; word class change; Umlaut). Never answer with an unrelated word (wrong: EXPERIMENT → Experten), never a clumsy compound, and the answer must fit the sentence grammatically (case, gender, ending). Examples: ENTSCHEIDEN → die Entscheidung; GESUND → die Gesundheit; FREUND → freundlich; FAHREN → der Fahrer.
- Cloze (German): each blank needs three DISTINCT options (A/B/C), exactly one correct; never repeat the same word in two options.
- Word banks: only real words that fit the gaps; one distractor at most.
- Teacher notes in German.
`;
}
