import assert from 'node:assert/strict';
import test from 'node:test';
import {
    DIRECTIONS,
    createPuzzle,
    findPlacement,
    gridWord,
    lineBetween,
    parsePairs,
    readLine,
    wordCells,
} from './word-board-engine.js';

test('parsePairs reads term and definition lines', () => {
    const pairs = parsePairs('bridge = most\nriver - rzeka\nbus: autobus\napple\njabłko\n# skip\nbridge = most again');
    assert.deepEqual(pairs.map((pair) => pair.word), ['BRIDGE', 'RIVER', 'BUS', 'APPLE']);
    assert.equal(pairs[3].definition, 'jabłko');
});

test('gridWord keeps letters only', () => {
    assert.equal(gridWord('well-built'), 'WELLBUILT');
    assert.equal(gridWord('ice cream'), 'ICECREAM');
});

test('puzzle hides every term in a forward direction', () => {
    const pairs = parsePairs('bridge = most\nriver = rzeka\nbus = autobus\nlamp = latarnia\nstreet = ulica');
    const puzzle = createPuzzle(pairs, { seed: 11 });
    assert.ok(puzzle.size >= 12);
    for (const pair of puzzle.pairs) {
        assert.ok(DIRECTIONS.some((dir) => dir.dr === pair.dr && dir.dc === pair.dc), pair.word);
        const cells = wordCells(pair);
        assert.equal(readLine(puzzle.grid, cells), pair.word);
        assert.equal(findPlacement(puzzle, cells)?.word, pair.word);
        assert.equal(findPlacement(puzzle, cells.slice().reverse()), null);
    }
});

test('lineBetween accepts right, down, and diagonal lines only', () => {
    assert.deepEqual(lineBetween({ row: 1, col: 1 }, { row: 1, col: 4 }), [
        { row: 1, col: 1 }, { row: 1, col: 2 }, { row: 1, col: 3 }, { row: 1, col: 4 },
    ]);
    assert.equal(lineBetween({ row: 0, col: 0 }, { row: 2, col: 1 }), null);
    assert.equal(lineBetween({ row: 2, col: 2 }, { row: 0, col: 2 })[0].row, 2);
});

test('createPuzzle needs terms with definitions', () => {
    assert.throws(() => createPuzzle(parsePairs('cat\ndog\nbird')), /3 terms/);
});
