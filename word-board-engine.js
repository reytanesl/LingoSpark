/**
 * Word Board — classroom word search.
 * Terms are hidden on the grid. Players look for them from the definitions.
 * Allowed directions: right, down, down-right, and down-left.
 */

export const DIRECTIONS = [
    { dr: 0, dc: 1, name: 'right' },
    { dr: 1, dc: 0, name: 'down' },
    { dr: 1, dc: 1, name: 'down-right' },
    { dr: 1, dc: -1, name: 'down-left' },
];

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function gridWord(term) {
    return String(term || '')
        .toUpperCase()
        .replace(/[^A-Z]/g, '');
}

function splitPair(line) {
    const raw = String(line || '').trim();
    if (!raw || raw.startsWith('#')) return null;
    let term = '';
    let definition = '';
    if (raw.includes('\t')) {
        const idx = raw.indexOf('\t');
        term = raw.slice(0, idx);
        definition = raw.slice(idx + 1);
    } else if (raw.includes('=')) {
        const idx = raw.indexOf('=');
        term = raw.slice(0, idx);
        definition = raw.slice(idx + 1);
    } else if (raw.includes(' - ')) {
        const idx = raw.indexOf(' - ');
        term = raw.slice(0, idx);
        definition = raw.slice(idx + 3);
    } else if (raw.includes(':')) {
        const idx = raw.indexOf(':');
        term = raw.slice(0, idx);
        definition = raw.slice(idx + 1);
    } else {
        return null;
    }
    term = term.replace(/^["']|["']$/g, '').trim();
    definition = definition.replace(/^["']|["']$/g, '').trim();
    if (!term || !definition) return null;
    if (/^(term|word|en|english)$/i.test(term)) return null;
    return { term, definition };
}

/** Accept `term = definition` lines, and a term on one line with its definition on the next. */
export function parsePairs(text) {
    const lines = String(text || '').split(/\r?\n/);
    const pairs = [];
    const seen = new Set();
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line || line.startsWith('#')) continue;
        let pair = splitPair(line);
        if (!pair) {
            const next = (lines[i + 1] || '').trim();
            if (next && !splitPair(next) && gridWord(line).length >= 2) {
                pair = { term: line, definition: next };
                i += 1;
            }
        }
        if (!pair) continue;
        const word = gridWord(pair.term);
        if (word.length < 2 || seen.has(word)) continue;
        seen.add(word);
        pairs.push({ term: pair.term, definition: pair.definition, word });
    }
    return pairs;
}

function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function emptyGrid(size) {
    return Array.from({ length: size }, () => Array(size).fill(''));
}

function canPlace(grid, word, row, col, dr, dc) {
    const size = grid.length;
    for (let i = 0; i < word.length; i++) {
        const r = row + dr * i;
        const c = col + dc * i;
        if (r < 0 || c < 0 || r >= size || c >= size) return false;
        const cell = grid[r][c];
        if (cell && cell !== word[i]) return false;
    }
    return true;
}

function placeWord(grid, word, row, col, dr, dc) {
    for (let i = 0; i < word.length; i++) {
        grid[row + dr * i][col + dc * i] = word[i];
    }
}

function fillGrid(grid, rand) {
    for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid.length; c++) {
            if (!grid[r][c]) grid[r][c] = LETTERS[Math.floor(rand() * LETTERS.length)];
        }
    }
}

export function createPuzzle(pairs, opts = {}) {
    const clean = (pairs || [])
        .map((pair) => ({
            term: String(pair.term || '').trim(),
            definition: String(pair.definition || '').trim(),
            word: gridWord(pair.word || pair.term),
        }))
        .filter((pair) => pair.term && pair.definition && pair.word.length >= 2);
    if (clean.length < 3) throw new Error('Paste at least 3 terms with definitions.');
    const longest = clean.reduce((max, pair) => Math.max(max, pair.word.length), 0);
    if (longest > 18) throw new Error('Each term must fit on the board: 18 letters or fewer.');
    const size = Math.max(12, Math.min(18, longest + 2));
    const rand = mulberry32(Number.isFinite(opts.seed) ? opts.seed : Date.now());
    const ordered = clean.slice().sort((a, b) => b.word.length - a.word.length);

    for (let attempt = 0; attempt < 80; attempt++) {
        const grid = emptyGrid(size);
        const placements = [];
        let placedAll = true;
        for (const pair of ordered) {
            const spots = [];
            for (const dir of DIRECTIONS) {
                for (let row = 0; row < size; row++) {
                    for (let col = 0; col < size; col++) {
                        if (canPlace(grid, pair.word, row, col, dir.dr, dir.dc)) {
                            spots.push({ row, col, dr: dir.dr, dc: dir.dc, name: dir.name });
                        }
                    }
                }
            }
            if (!spots.length) {
                placedAll = false;
                break;
            }
            const spot = spots[Math.floor(rand() * spots.length)];
            placeWord(grid, pair.word, spot.row, spot.col, spot.dr, spot.dc);
            placements.push({ ...pair, ...spot });
        }
        if (!placedAll) continue;
        fillGrid(grid, rand);
        const byWord = new Map(placements.map((pair) => [pair.word, pair]));
        return { size, grid, pairs: clean.map((pair) => byWord.get(pair.word)).filter(Boolean) };
    }
    throw new Error('Could not place every term. Try fewer or shorter terms.');
}

export function lineBetween(start, end) {
    if (!start || !end) return null;
    const dr = Math.sign(end.row - start.row);
    const dc = Math.sign(end.col - start.col);
    const rowSpan = Math.abs(end.row - start.row);
    const colSpan = Math.abs(end.col - start.col);
    if (rowSpan === 0 && colSpan === 0) return [{ row: start.row, col: start.col }];
    if (!(rowSpan === 0 || colSpan === 0 || rowSpan === colSpan)) return null;
    const steps = Math.max(rowSpan, colSpan);
    const cells = [];
    for (let i = 0; i <= steps; i++) cells.push({ row: start.row + dr * i, col: start.col + dc * i });
    return cells;
}

export function selectionDirection(cells) {
    if (!cells || cells.length < 2) return null;
    const dr = Math.sign(cells[1].row - cells[0].row);
    const dc = Math.sign(cells[1].col - cells[0].col);
    return DIRECTIONS.find((dir) => dir.dr === dr && dir.dc === dc) || null;
}

export function readLine(grid, cells) {
    return (cells || []).map((cell) => grid[cell.row][cell.col]).join('');
}

export function findPlacement(puzzle, cells) {
    if (!puzzle || !selectionDirection(cells)) return null;
    const letters = readLine(puzzle.grid, cells);
    return puzzle.pairs.find((pair) => {
        if (pair.word !== letters) return false;
        const endRow = pair.row + pair.dr * (pair.word.length - 1);
        const endCol = pair.col + pair.dc * (pair.word.length - 1);
        const start = cells[0];
        const end = cells[cells.length - 1];
        return start.row === pair.row && start.col === pair.col && end.row === endRow && end.col === endCol;
    }) || null;
}

export function wordCells(pair) {
    return pair.word.split('').map((_, i) => ({
        row: pair.row + pair.dr * i,
        col: pair.col + pair.dc * i,
    }));
}
