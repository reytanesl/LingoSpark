import test from 'node:test';
import assert from 'node:assert/strict';
import { applyGermanQuality, checkGermanQuality, repairGermanLesson, buildGermanRepairPrompt, sameWordFamily, looksEnglishInstruction } from './worksheet-maker/lib/de-quality.js';
import { languageDirective } from './worksheet-maker/lib/language-prompt.js';

test('German directive overrides English fixed formats and bans invented words', () => {
  const d = languageDirective('de');
  assert.match(d, /Ergänzen Sie die Sätze mit je einem Wort aus dem Kasten/);
  assert.match(d, /REAL GERMAN ONLY/);
  assert.equal(languageDirective('en'), '');
});

test('looksEnglishInstruction', () => {
  assert.equal(looksEnglishInstruction('Complete the sentences with one word from the box.'), true);
  assert.equal(looksEnglishInstruction('Ergänzen Sie die Sätze mit Wörtern aus dem Kasten.'), false);
});

test('sameWordFamily: reported bad cases are rejected', () => {
  assert.equal(sameWordFamily('EXPERIMENT', 'Experten'), false, 'different root');
  assert.equal(sameWordFamily('QUALITATIV', 'Qualität'), false, 'back-formation');
  assert.equal(sameWordFamily('QUALITATIV', 'qualität'), false);
  assert.equal(sameWordFamily('EXPERIMENT', 'Banane'), false);
  assert.equal(sameWordFamily('FREUND', 'umweltfreundlich'), false, 'root not at the start');
  assert.equal(sameWordFamily('UMWELT', 'umweltfreundliche'), false, 'clumsy compound');
  assert.equal(sameWordFamily('PRODUKTION', 'produzieren'), false);
});

test('sameWordFamily: real derivations are accepted', () => {
  assert.equal(sameWordFamily('SICHER', 'Sicherheit'), true);
  assert.equal(sameWordFamily('ENTSCHEIDEN', 'Entscheidung'), true);
  assert.equal(sameWordFamily('FAHREN', 'Fahrer'), true);
  assert.equal(sameWordFamily('SCHÖN', 'Schönheit'), true);
  assert.equal(sameWordFamily('SCHNELL', 'Schnelligkeit'), true);
  assert.equal(sameWordFamily('FREUND', 'freundlich'), true);
  assert.equal(sameWordFamily('MÜHE', 'mühsam'), true, 'Umlaut');
  assert.equal(sameWordFamily('ABHÄNGIG', 'Unabhängigkeit'), true);
  assert.equal(sameWordFamily('ENTSPANNEN', 'entspannend'), true);
});

test('sameWordFamily: prefixes and infinitive with zu', () => {
  assert.equal(sameWordFamily('BAUEN', 'abbauen'), true);
  assert.equal(sameWordFamily('BAUEN', 'aufbauen'), true);
  assert.equal(sameWordFamily('BAUEN', 'abzubauen'), true);
  assert.equal(sameWordFamily('BAUEN', 'gebaut'), true);
});

test('sameWordFamily: same word or bare inflection is not a different form', () => {
  assert.equal(sameWordFamily('SCHÖN', 'schön'), false);
  assert.equal(sameWordFamily('SICHER', 'sichere'), false);
  assert.equal(sameWordFamily('SCHNELL', 'schneller'), false);
  assert.equal(sameWordFamily('SICHER', 'sicherere'), false, 'comparative');
  assert.equal(sameWordFamily('SCHNELL', 'schnellsten'), false, 'superlative');
  assert.equal(sameWordFamily('FAHREN', 'fahre'), false);
  assert.equal(sameWordFamily('FAHREN', 'fährst'), false);
});

test('applyGermanQuality fixes instructions, drops broken items, keeps answers aligned', () => {
  const lesson = {
    language: 'de',
    vocabBuilding: [
      { kind: 'match', instruction: 'Match each word on the left with the word it collocates with in the text.', items: [] },
      { kind: 'box', instruction: 'Complete the sentences with one word from the box.', wordBank: ['Stau', 'scrambled', 'Stau', 'Radweg'], items: [] },
      { kind: 'translate', instruction: 'Translate the words in brackets into English to finish each phrase.', items: [] },
    ],
    vocabMatch: { instruction: 'Match each word to its meaning. Write the letter.', words: [] },
    wordFormation: {
      instruction: 'Complete each sentence with a different form of the word in brackets.',
      items: [
        { sentence: 'Die ____ ist wichtig. ( SICHER )', prompt: 'SICHER', answer: 'Sicherheit' },
        { sentence: 'Das ist ____. (BAUEN)', prompt: 'BAUEN', answer: 'Banane' },
        { sentence: 'Sie ist ____. (SCHÖN)', prompt: 'SCHÖN', answer: 'schön' },
        { sentence: 'Der ____ passt auf. (FAHREN)', prompt: 'FAHREN', answer: 'Fahrer' },
        { sentence: 'Sie ist ____. (FREUND)', prompt: 'FREUND', answer: 'freundlich' },
      ],
    },
    cloze: { instruction: 'Choose the best option for each gap.', text: '(1) (2)', items: [
      { blank: 1, options: ['a', 'b', 'c'], answer: 'A' },
      { blank: 2, options: ['x', 'x', 'x'], answer: 'A' },
    ] },
    wordBankTask: {
      instruction: 'Complete the sentences with words from the box.',
      wordBank: ['Stau', 'Umwelt', 'Radweg'],
      sentences: ['Im ____.', 'Die ____.', 'Der ____.', 'Noch ein ____.'],
      answers: ['Stau', 'Umwelt', 'Radweg', 'Stau'],
    },
  };
  const q = applyGermanQuality(lesson);
  assert.match(q.vocabBuilding[0].instruction, /Ordnen Sie/);
  assert.match(q.vocabBuilding[1].instruction, /Kasten/);
  assert.deepEqual(q.vocabBuilding[1].wordBank, ['Stau', 'Radweg']);
  assert.match(q.vocabBuilding[2].instruction, /ins Deutsche/);
  assert.match(q.vocabMatch.instruction, /Ordnen Sie/);
  assert.equal(q.wordFormation.items.length, 3);
  assert.equal(q.wordFormation.items[0].sentence, 'Die ____ ist wichtig. (SICHER)');
  assert.deepEqual(q.wordFormation.answers, ['Sicherheit', 'Fahrer', 'freundlich']);
  assert.equal(q.cloze, undefined, 'cloze with duplicated options is removed');
  assert.deepEqual(q.wordBankTask.answers, ['Stau', 'Umwelt', 'Radweg']);
  assert.equal(q.wordBankTask.sentences.length, 3);
  assert.equal(lesson.cloze.items.length, 2, 'input is not mutated');
});

test('repeated stems are removed (each stem once)', () => {
  const q = applyGermanQuality({ wordFormation: { items: [
    { sentence: 'a ____ (SICHER)', prompt: 'SICHER', answer: 'Sicherheit' },
    { sentence: 'b ____ (SICHER)', prompt: 'SICHER', answer: 'unsicher' },
    { sentence: 'c ____ (FAHREN)', prompt: 'FAHREN', answer: 'Fahrer' },
    { sentence: 'd ____ (FREUND)', prompt: 'FREUND', answer: 'freundlich' },
  ] } });
  assert.deepEqual(q.wordFormation.items.map((i) => i.prompt), ['SICHER', 'FAHREN', 'FREUND']);
});

test('checkGermanQuality reports what it dropped and which tasks to repair', () => {
  const r = checkGermanQuality({
    cloze: { text: '(1)', items: [{ blank: 1, options: ['x', 'x', 'y'], answer: 'A' }] },
    wordFormation: { items: [
      { sentence: 'a ____ (EXPERIMENT)', prompt: 'EXPERIMENT', answer: 'Experten' },
      { sentence: 'b ____ (QUALITATIV)', prompt: 'QUALITATIV', answer: 'Qualität' },
      { sentence: 'c ____ (BAUEN)', prompt: 'BAUEN', answer: 'abzubauen' },
    ] },
  });
  assert.equal(r.lesson.cloze, undefined);
  assert.equal(r.lesson.wordFormation, undefined, 'fewer than 3 valid items -> task removed');
  assert.deepEqual([...r.repair].sort(), ['cloze', 'wordFormation']);
  assert.ok(r.dropped.some((d) => d.task === 'cloze'));
  assert.equal(r.dropped.find((d) => d.task === 'wordFormation').count, 2);
});

test('repairGermanLesson: one regeneration restores a dropped task', async () => {
  const lesson = { title: 'Rad', cefr: 'B1', sourceText: 'Immer mehr Menschen fahren Rad.', cloze: { text: '(1)', items: [{ blank: 1, options: ['x', 'x', 'y'], answer: 'A' }] } };
  const prompts = [];
  const r = await repairGermanLesson(lesson, async (prompt) => {
    prompts.push(prompt);
    return { cloze: { instruction: 'Wählen Sie für jede Lücke die passende Option.', text: 'Menschen (1) Rad.', items: [{ blank: 1, options: ['fahren', 'fährt', 'fuhr'], answer: 'A' }] } };
  });
  assert.equal(prompts.length, 1);
  assert.match(prompts[0], /"cloze"/);
  assert.match(prompts[0], /REAL GERMAN ONLY/);
  assert.deepEqual(r.repaired, ['cloze']);
  assert.equal(r.lesson.cloze.items[0].options[0], 'fahren');
  assert.deepEqual(r.stillMissing, []);
  assert.equal(r.lesson.teacherNotes, undefined);
});

test('repairGermanLesson: failed repair keeps the task removed and tells the teacher', async () => {
  const lesson = { title: 'Rad', teacherNotes: 'Notiz.', cloze: { text: '(1)', items: [{ blank: 1, options: ['x', 'x', 'x'], answer: 'A' }] } };
  const bad = await repairGermanLesson(lesson, async () => ({ cloze: { text: '(1)', items: [{ blank: 1, options: ['a', 'a', 'b'], answer: 'A' }] } }));
  assert.equal(bad.lesson.cloze, undefined);
  assert.deepEqual(bad.stillMissing, ['cloze']);
  assert.match(bad.lesson.teacherNotes, /^Notiz\.\n\nHinweis: Lückentext/);
  const boom = await repairGermanLesson(lesson, async () => { throw new Error('x'); });
  assert.deepEqual(boom.stillMissing, ['cloze']);
  const none = await repairGermanLesson({ title: 'ok' }, async () => { throw new Error('must not be called'); });
  assert.deepEqual(none.repaired, []);
});

test('buildGermanRepairPrompt asks only for the failed tasks', () => {
  const p = buildGermanRepairPrompt({ title: 'T', cefr: 'A2', sourceText: 'Text.' }, ['wordFormation']);
  assert.match(p, /"wordFormation"/);
  assert.doesNotMatch(p, /"cloze":/);
});
