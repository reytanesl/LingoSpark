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

test('site wiring: Hallway Hustle is on the vocab tile list with its own board title', () => {
    const index = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
    const db = readFileSync(new URL('./db.js', import.meta.url), 'utf8');
    const admin = readFileSync(new URL('./admin.html', import.meta.url), 'utf8');
    const exams = readFileSync(new URL('./tests-exams.js', import.meta.url), 'utf8');
    const home = index.slice(index.indexOf('aria-label="Gry słowne"'), index.indexOf('id="ls-team"'));
    const vocabSection = index.slice(index.indexOf('id="section-vocab"'), index.indexOf('id="section-live"'));
    assert.match(home, /href="#\/hallway"/);
    assert.match(home, /assets\/titles\/hallway\.png/);
    assert.match(home, /alt="Hallway Hustle"/);
    assert.match(vocabSection, /href="#\/hallway"/);
    assert.match(vocabSection, /Hallway Hustle/);
    assert.match(index, /id="screen-hallway"/);
    assert.match(index, /hallway\/index\.html\?embed=1/);
    assert.match(index, /function goToHallway\(\) \{[\s\S]*ls_shared_glossary/);
    assert.match(index, /window\.scrollTo\(0, 0\);\s*showScreen\('hallway'\)/);
    const editorial = readFileSync(new URL('./site-editorial.css', import.meta.url), 'utf8');
    assert.match(editorial, /hh-active #screen-hallway/);
    assert.match(editorial, /ls-game\[href="#\/hallway"\]/);
    assert.match(index, /class="wp-exit hh-exit"/);
    assert.match(index, /root === 'hallway'/);
    assert.match(db, /'hallway',/);
    assert.match(admin, /hallway: \{ label: 'Hallway Hustle'/);
    assert.match(exams, /hash: '#\/hallway'/);
});

test('built Hallway Hustle files are public and use paths that work under /hallway/', () => {
    const page = readFileSync(join(ROOT, 'hallway/index.html'), 'utf8');
    assert.match(page, /Hallway Hustle/);
    assert.match(page, /HALLWAY|Hallway/);
    const refs = [...page.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1].replace(/^\.\//, ''));
    assert.ok(refs.some((r) => r.endsWith('.js')), 'built page loads a script');
    assert.ok(refs.some((r) => r.endsWith('.css')), 'built page loads a stylesheet');
    for (const ref of refs) {
        assert.equal(isPublicStaticPath('/hallway/' + ref), true, ref);
    }
    for (const rel of walk(join(ROOT, 'hallway'))) {
        assert.equal(isPublicStaticPath('/hallway/' + rel), true, rel);
    }
    const css = readFileSync(join(ROOT, 'hallway', refs.find((r) => r.endsWith('.css'))), 'utf8');
    const js = readFileSync(join(ROOT, 'hallway', refs.find((r) => r.endsWith('.js'))), 'utf8');
    assert.match(css, /\.\.\/art\/menu\.jpg/);
    assert.doesNotMatch(css, /url\(\/art\//);
    assert.match(js, /art\//);
    assert.doesNotMatch(js, /["'`]\/art\//);
    assert.match(js, /audio\/bravery-cheer\.mp3/);
    assert.match(js, /audio\/carefree\.mp3/);
    assert.match(js, /demo-sets\.js/);
    assert.match(js, /ls_shared_glossary/);
    assert.match(page, /ls-set-select/);
    assert.match(page, /hud-books/);
    assert.match(page, /hud-stars/);
    assert.doesNotMatch(js, /across-the-stars/);
    assert.doesNotMatch(js, /["'`]\/audio\//);
    assert.equal(isPublicStaticPath('/hallway/'), false);
    assert.equal(isPublicStaticPath('/hallway/index.html'), true);
    assert.equal(isPublicStaticPath('/hallway/art/menu.jpg'), true);
    assert.equal(isPublicStaticPath('/hallway/audio/bravery-cheer.mp3'), true);
    assert.equal(isPublicStaticPath('/hallway/audio/carefree.mp3'), true);
});
