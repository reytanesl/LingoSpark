import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isPublicStaticPath } from './static-allowlist.js';

const ROOT = new URL('.', import.meta.url).pathname;

function walk(dir, prefix = '') {
    const out = [];
    for (const name of readdirSync(dir)) {
        const rel = prefix ? `${prefix}/${name}` : name;
        const full = join(dir, name);
        if (statSync(full).isDirectory()) out.push(...walk(full, rel));
        else out.push(rel);
    }
    return out;
}

test('site wiring: Wordpost Ollie is in Vocab games, #/wordpost, and analytics', () => {
    const index = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
    const db = readFileSync(new URL('./db.js', import.meta.url), 'utf8');
    const admin = readFileSync(new URL('./admin.html', import.meta.url), 'utf8');
    const exams = readFileSync(new URL('./tests-exams.js', import.meta.url), 'utf8');
    const vocabSection = index.slice(index.indexOf('id="section-vocab"'), index.indexOf('id="section-live"'));
    assert.match(vocabSection, /href="#\/wordpost"/);
    assert.match(vocabSection, /Wordpost Ollie/);
    assert.match(index, /id="screen-wordpost"/);
    assert.match(index, /wordpost\/index\.html\?embed=1/);
    assert.match(index, /root === 'wordpost'/);
    assert.match(index, /ls_shared_glossary/);
    assert.match(db, /'wordpost',/);
    assert.match(admin, /wordpost: \{ label: 'Wordpost Ollie'/);
    assert.match(exams, /hash: '#\/wordpost'/);
});

test('built Wordpost files are public and the vendored source is not', () => {
    const page = readFileSync(join(ROOT, 'wordpost/index.html'), 'utf8');
    assert.match(page, /Wordpost Ollie/);
    const refs = [...page.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1].replace(/^\.\//, ''));
    assert.ok(refs.some((r) => r.endsWith('.js')), 'built page loads a script');
    assert.ok(refs.some((r) => r.endsWith('.css')), 'built page loads a stylesheet');
    for (const ref of refs) {
        assert.equal(isPublicStaticPath('/wordpost/' + ref), true, ref);
    }
    for (const rel of walk(join(ROOT, 'wordpost'))) {
        assert.equal(isPublicStaticPath('/wordpost/' + rel), true, rel);
    }
    const builtJs = refs.find((r) => r.endsWith('.js'));
    const js = readFileSync(join(ROOT, 'wordpost', builtJs), 'utf8');
    assert.match(js, /ls_shared_glossary/);
    assert.equal(isPublicStaticPath('/games/wordpost/src/main.ts'), false);
    assert.equal(isPublicStaticPath('/games/wordpost/package.json'), false);
    assert.equal(isPublicStaticPath('/wordpost/'), false);
    assert.equal(isPublicStaticPath('/wordpost/index.html'), true);
});
