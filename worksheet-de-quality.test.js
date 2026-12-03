import test from 'node:test';
import assert from 'node:assert/strict';
import { applyGermanQuality, sameWordFamily, looksEnglishInstruction } from './worksheet-maker/lib/de-quality.js';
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

test('sameWordFamily rejects unrelated words', () => {
  assert.equal(sameWordFamily('SCHNELL', 'Schnelligkeit'), true);
  assert.equal(sameWordFamily('ENTSCHEIDEN', 'Entscheidung'), true);
  assert.equal(sameWordFamily('FAHREN', 'Fahrer'), true);
  assert.equal(sameWordFamily('BAUEN', 'abzubauen'), true);
  assert.equal(sameWordFamily('EXPERIMENT', 'Banane'), false);
  assert.equal(sameWordFamily('SCHÖN', 'schön'), false);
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
  assert.equal(q.wordFormation.items.length, 1);
  assert.equal(q.wordFormation.items[0].sentence, 'Die ____ ist wichtig. (SICHER)');
  assert.deepEqual(q.wordFormation.answers, ['Sicherheit']);
  assert.equal(q.cloze, undefined, 'cloze with duplicated options is removed');
  assert.deepEqual(q.wordBankTask.answers, ['Stau', 'Umwelt', 'Radweg']);
  assert.equal(q.wordBankTask.sentences.length, 3);
  assert.equal(lesson.cloze.items.length, 2, 'input is not mutated');
});
