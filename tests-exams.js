// Tests & Exams suite ("Testy i egzaminy"): the #/writing home, exam skill pickers and
// game pickers. It only routes into existing activities (their scoring, paywall and plan
// checks are untouched). Pure config + routing helpers are exported for node tests.
(function (root) {
    const EXAMS = {
        e8: { level: 'A2', icon: 'school', color: '#2f6fde', name: ['Egzamin ósmoklasisty (E8)', 'Egzamin ósmoklasisty (E8)'], mock: ['Próbny egzamin ósmoklasisty', 'E8 mock exam'] },
        podst: { level: 'B1', icon: 'file-lines', color: '#1d7a43', name: ['Matura podstawowa', 'Matura – basic'], mock: ['Próbna matura podstawowa', 'Mock Matura – basic'] },
        rozsz: { level: 'B2', icon: 'feather', color: '#C8102E', name: ['Matura rozszerzona', 'Matura – extended'], mock: ['Próbna matura rozszerzona', 'Mock Matura – extended'] },
        dwuj: { level: 'C1', icon: 'globe', color: '#6b2bbf', name: ['Matura dwujęzyczna', 'Matura – bilingual'], mock: ['Próbna matura dwujęzyczna', 'Mock Matura – bilingual'] },
    };

    /** What each exam skill tile opens. Kinds: hash | pe (PE game + CEFR) | adv (Advanced Text Gaps + level) | own (In your own time + focus) | soon. */
    function skillAction(exam, skill) {
        const lvl = EXAMS[exam]?.level;
        if (!lvl) return null;
        const advLevel = exam === 'dwuj' ? 'B2+' : 'B2';
        switch (skill) {
            case 'check': return exam === 'rozsz' ? { kind: 'hash', hash: '#/setup/matura' } : { kind: 'soon' };
            case 'clock': return (exam === 'e8' || exam === 'podst') ? { kind: 'pe', game: 'pe-exam', level: lvl } : { kind: 'soon' };
            case 'gaps': return (exam === 'e8' || exam === 'podst') ? { kind: 'pe', game: 'pe-e8-gaps', level: lvl } : { kind: 'adv', game: 'adv-gaps', level: advLevel };
            case 'uoe': return { kind: 'own', focus: 'uoe', cefr: lvl };
            case 'reading': return { kind: 'own', focus: 'reading', cefr: lvl };
            case 'vocab': return { kind: 'own', focus: 'vocab', cefr: lvl };
            case 'mock': return { kind: 'soon' };
            case 'results': return { kind: 'hash', hash: '#/progress' };
            default: return null;
        }
    }

    const SKILLS = [
        ['check', 'camera', '#C8102E', ['Sprawdź wypracowanie', 'Check my writing'], ['Zdjęcie/PDF + temat → ocena wg kryteriów CKE', 'Photo/PDF + task → scored on CKE criteria']],
        ['clock', 'pen-to-square', '#8f0b20', ['Napisz na czas', 'Timed writing'], ['Zadanie egzaminacyjne, pisz lub wgraj pracę', 'Exam task — type or upload your work']],
        ['gaps', 'align-left', '#2f6fde', ['Luki w tekście', 'Text gaps'], ['Wzorcowe teksty: tłumacz fragmenty', 'Model texts: translate phrases']],
        ['uoe', 'spell-check', '#1d7a43', ['Środki językowe', 'Use of English'], ['Krótka lekcja na Twoim poziomie', 'A short lesson at your level']],
        ['reading', 'book-open', '#1B2A4A', ['Czytanie', 'Reading'], ['Tekst + pytania', 'Text + questions']],
        ['vocab', 'list-check', '#e07a1f', ['Słownictwo', 'Vocabulary'], ['Słówka na Twoim poziomie', 'Words at your level']],
    ];

    const PICKERS = {
        workshop: { icon: 'pen-nib', color: '#8f0b20', title: ['Warsztat pisania', 'Writing workshop'], crumbs: [['B1–C1', 'B1–C1'], ['Wybierz ćwiczenie', 'Choose an exercise']], groups: [
            [['Słownictwo i styl', 'Vocabulary & style'], [
                ['arrow-up-right-dots', '#1d7a43', ['Vocab Upgrade', 'Vocab Upgrade'], ['Zamień proste słowa na lepsze', 'Swap plain words for better ones'], { kind: 'hash', hash: '#/setup/vocab' }],
                ['scissors', '#e07a1f', ['Bloat Slasher', 'Bloat Slasher'], ['Wytnij zbędne słowa', 'Cut unnecessary words'], { kind: 'hash', hash: '#/setup/bloat' }],
                ['compress', '#1B2A4A', ['Tight Write', 'Tight Write'], ['Powiedz to krócej', 'Say it more briefly'], { kind: 'hash', hash: '#/setup/tight' }]]],
            [['Spójność i argumentacja', 'Coherence & argument'], [
                ['link', '#2f6fde', ['Spójniki (Transitions)', 'Transitions'], ['Wybierz właściwy łącznik', 'Pick the right linker'], { kind: 'hash', hash: '#/setup/trans' }],
                ['scale-balanced', '#C8102E', ['Adwokat diabła', "Devil's Advocate"], ['Znajdź kontrargument', 'Find the rebuttal'], { kind: 'hash', hash: '#/setup/devil' }],
                ['puzzle-piece', '#6b2bbf', ['Frankenstein', 'Frankenstein'], ['Złóż tekst z fragmentów', 'Build a text from parts'], { kind: 'hash', hash: '#/setup/frank' }]]]] },
        ai: { icon: 'robot', color: '#6b2bbf', title: ['Porozmawiaj z AI', 'Talk with AI'], crumbs: [['B1–C1', 'B1–C1'], ['Wybierz rozmowę', 'Choose a conversation']], note: ['Dla młodszych: Wyzwanie tematyczne i Czatbot powtórkowy są w „Szkoła podstawowa”.', 'For younger learners: Topic Challenge and Review Chatbot are in “Primary school”.'], groups: [
            [null, [
                ['comments', '#C8102E', ['Mission: Chat', 'Mission: Chat'], ['Odegraj scenkę i osiągnij cel rozmowy', 'Role-play a scene and reach your goal'], { kind: 'hash', hash: '#/setup/mission' }],
                ['compass', '#2f6fde', ['Odyseja', 'Odyssey'], ['Przygoda, w której używasz swoich słówek', 'An adventure that uses your words'], { kind: 'hash', hash: '#/setup/odyssey' }]]]] },
    };

    const HOME = [
        ['e8', 'school', '#2f6fde', ['Egzamin ósmoklasisty (E8)', 'Egzamin ósmoklasisty (E8)'], ['E-mail, blog, środki językowe', 'Email, blog, use of English'], 'A2'],
        ['podst', 'file-lines', '#1d7a43', ['Matura podstawowa', 'Matura – basic'], ['E-mail, zadania zamknięte', 'Email, closed tasks'], 'B1'],
        ['rozsz', 'feather', '#C8102E', ['Matura rozszerzona', 'Matura – extended'], ['Rozprawka, artykuł, list, UoE', 'Essay, article, letter, UoE'], 'B2'],
        ['dwuj', 'globe', '#6b2bbf', ['Matura dwujęzyczna', 'Matura – bilingual'], ['Wypracowanie, transformacje', 'Essay, transformations'], 'C1'],
        ['school-test', 'calendar-check', '#e07a1f', ['Sprawdzian w szkole', 'School test'], ['Wklej listę słówek · plan na X dni', 'Paste your word list · plan for X days'], ''],
        ['own', 'clock', '#1B2A4A', ['Ćwicz w swoim tempie', 'Practise at your own pace'], ['Krótkie lekcje 5–6 zadań', 'Short lessons of 5–6 tasks'], ''],
        ['workshop', 'pen-nib', '#8f0b20', ['Warsztat pisania', 'Writing workshop'], ['Akapity, spójniki, zwięzłość', 'Paragraphs, linkers, concision'], ''],
    ];

    // ---------- Vocab practice suite (#/vocab): free vocab games; Primary school with free + Premium games ----------
    const VP_PICKERS = {
        primary: { icon: 'children', color: '#f2a900', title: ['Szkoła podstawowa', 'Primary school'], crumbs: [['A1–A2', 'A1–A2'], ['Wybierz grę', 'Choose a game']], groups: [
            [['Słówka', 'Words'], [
                ['microphone', '#2f6fde', ['Dyktando', 'Dictation'], ['Posłuchaj i zapisz słówko', 'Listen and write the word'], { kind: 'pe', game: 'pe-dictation' }],
                ['palette', '#e07a1f', ['Kolorowe klocki', 'Colour Blocks'], ['Ułóż zdanie z kolorowych części', 'Build a sentence from coloured parts'], { kind: 'pe', game: 'pe-colour' }],
                ['image', '#1d7a43', ['Sceny słówek', 'Vocab Scenes'], ['Znajdź słówka na obrazku', 'Find the words in the picture'], { kind: 'url', url: 'vocab-scenes.html' }]]],
            [['Rozmowa', 'Talk'], [
                ['comments', '#C8102E', ['Wyzwanie tematyczne', 'Topic Challenge'], ['Porozmawiaj na wybrany temat', 'Chat about a chosen topic'], { kind: 'pe', game: 'pe-topic' }],
                ['robot', '#6b2bbf', ['Czatbot powtórkowy', 'Review Chatbot'], ['Powtórz słówka w rozmowie', 'Revise words in a conversation'], { kind: 'pe', game: 'pe-review' }]]],
            [['Pisanie', 'Writing'], [
                ['magnifying-glass', '#1B2A4A', ['Detektyw szczegółów', 'Detail Detective'], ['Dodaj szczegóły do zdań', 'Add details to sentences'], { kind: 'pe', game: 'pe-detail' }],
                ['link', '#8f0b20', ['Mistrz łączenia', 'Link Master'], ['Łącz zdania spójnikami', 'Join sentences with linkers'], { kind: 'pe', game: 'pe-link' }]]]] },
        learn: { icon: 'clone', color: '#2f6fde', title: ['Ucz się słówek', 'Learn words'], crumbs: [['Za darmo', 'Free'], ['Wybierz sposób', 'Choose a way']], groups: [
            [null, [
                ['clone', '#2f6fde', ['Fiszki', 'Flashcards'], ['Partie po 12 kart, trudne wracają', '12-card batches, hard words come back'], { kind: 'hash', hash: '#/setup/flashcard' }],
                ['brain', '#6b2bbf', ['Memory Flip', 'Memory Flip'], ['Odkrywaj pary słowo–znaczenie', 'Flip and match word–meaning pairs'], { kind: 'hash', hash: '#/setup/memory-flip' }],
                ['wrench', '#e07a1f', ['Word Repair', 'Word Repair'], ['Napraw pomieszane litery', 'Fix the scrambled letters'], { kind: 'hash', hash: '#/setup/word-repair' }],
                ['image', '#1d7a43', ['Sceny słówek', 'Vocab Scenes'], ['Znajdź słówka na obrazku', 'Find the words in the picture'], { kind: 'url', url: 'vocab-scenes.html' }]]]] },
        games: { icon: 'gamepad', color: '#0e8a8a', title: ['Szybkie gry', 'Quick games'], crumbs: [['Za darmo', 'Free'], ['Wybierz grę', 'Choose a game']], groups: [
            [null, [
                ['bolt', '#C8102E', ['Speed Match', 'Speed Match'], ['Łącz pary na czas', 'Match pairs against the clock'], { kind: 'hash', hash: '#/setup/speed-match' }],
                ['futbol', '#1d7a43', ['Penalty Match', 'Penalty Match'], ['Łap prawdziwe pary słowo–znaczenie', 'Catch real word–meaning pairs'], { kind: 'hash', hash: '#/penalty-match' }],
                ['envelope', '#8f0b20', ['Wordpost Ollie', 'Wordpost Ollie'], ['Dostarczaj listy i łap słówka w Londynie', 'Deliver letters and catch words across London'], { kind: 'hash', hash: '#/wordpost' }],
                ['person-running', '#6b2bbf', ['Hallway Hustle', 'Hallway Hustle'], ['Biegnij korytarzem i wybierz synonim', 'Run the hallway and pick the synonym'], { kind: 'hash', hash: '#/hallway' }],
                ['bomb', '#1B2A4A', ['Bomb Defusal', 'Bomb Defusal'], ['Rozbrój bombę słówkami', 'Defuse the bomb with words'], { kind: 'hash', hash: '#/setup/bomb' }],
                ['table-cells', '#2f6fde', ['Grid Territory', 'Grid Territory'], ['Zdobywaj pola planszy', 'Win squares on the grid'], { kind: 'hash', hash: '#/setup/grid' }],
                ['gavel', '#e07a1f', ['Vocab Auction', 'Vocab Auction'], ['Licytuj poprawne zdania', 'Bid on correct sentences'], { kind: 'hash', hash: '#/auction' }]]]] },
    };
    const VP_HOME = [
        ['learn', 'clone', '#2f6fde', ['Ucz się słówek', 'Learn words'], ['Fiszki, Memory Flip, Word Repair, sceny', 'Flashcards, Memory Flip, Word Repair, scenes'], ''],
        ['games', 'gamepad', '#0e8a8a', ['Szybkie gry', 'Quick games'], ['Speed Match, Penalty Match, Wordpost Ollie, Hallway Hustle, Bomb, Grid, Auction', 'Speed Match, Penalty Match, Wordpost Ollie, Hallway Hustle, Bomb, Grid, Auction'], ''],
        ['primary', 'children', '#f2a900', ['Szkoła podstawowa', 'Primary school'], ['Dyktando, klocki, sceny i więcej', 'Dictation, blocks, scenes and more'], 'A1–A2'],
        ['sets', 'folder-open', '#1B2A4A', ['Twoje zestawy', 'Your sets'], ['Utwórz, wczytaj, udostępnij', 'Create, load, share'], ''],
    ];
    function vpHomeAction(id) {
        if (VP_PICKERS[id]) return { kind: 'sub', sub: id };
        if (id === 'sets') return { kind: 'fn', fn: 'openWordSets' };
        if (id === 'te') return { kind: 'hash', hash: '#/writing' };
        if (id === 'bomb') return { kind: 'hash', hash: '#/setup/bomb?level=' + currentLevel() };
        if (id === 'worksheets') return { kind: 'hash', hash: '#/worksheets' };
        if (id === 'team') return { kind: 'hash', hash: '#/team' };
        return null;
    }
    /** Old Tests & Exams sub-routes that moved to Vocab practice. */
    const MOVED = { primary: '#/vocab/primary', games: '#/vocab/games' };

    /** Home tile → sub-screen id or a direct action. */
    function homeAction(id) {
        if (EXAMS[id] || PICKERS[id]) return { kind: 'sub', sub: id };
        if (id === 'school-test') return { kind: 'own', testPrep: true };
        if (id === 'own') return { kind: 'hash', hash: '#/setup/own-time' };
        return null;
    }

    // Mirrors index.html: Writing Suite games need a plan / teacher approval except these.
    const WRITING_SETUPS = new Set(['frank', 'trans', 'devil', 'bloat', 'tight', 'vocab', 'odyssey', 'mission', 'matura', 'adv-gaps', 'own-time', 'pe-boring', 'pe-detail', 'pe-link', 'pe-exam', 'pe-e8-gaps', 'pe-dictation', 'pe-colour', 'pe-topic', 'pe-review']);
    const FREE_SETUPS = new Set(['pe-dictation', 'pe-colour']);
    /** True when the action opens a plan-gated (Writing Suite) activity. */
    function isGated(a) {
        if (!a) return false;
        if (a.kind === 'own' || a.kind === 'adv') return true;
        if (a.kind === 'pe') return !FREE_SETUPS.has(a.game);
        if (a.kind === 'hash') {
            const m = /^#\/setup\/([\w-]+)$/.exec(a.hash);
            return !!(m && WRITING_SETUPS.has(m[1]) && !FREE_SETUPS.has(m[1]));
        }
        return false;
    }
    /** Home tile shows a lock when every activity behind it is gated. */
    function homeGated(id) {
        if (id === 'school-test' || id === 'own') return true;
        if (EXAMS[id]) return SKILLS.every(([sk]) => { const a = skillAction(id, sk); return a.kind === 'soon' || isGated(a); });
        if (PICKERS[id]) return PICKERS[id].groups.every((g) => g[1].every((x) => isGated(x[4])));
        return false;
    }

    function vpHomeGated(id) { return VP_PICKERS[id] ? VP_PICKERS[id].groups.every((g) => g[1].every((x) => isGated(x[4]))) : false; }

    const api = { EXAMS, SKILLS, PICKERS, HOME, VP_PICKERS, VP_HOME, MOVED, skillAction, homeAction, vpHomeAction, isGated, homeGated, vpHomeGated, WRITING_SETUPS, FREE_SETUPS };
    if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

    // ---------------- browser ----------------
    const LS_KEY = 'ls_te_lang';
    let current = '';
    function lang() {
        try {
            const g = localStorage.getItem('ls_lang');
            if (g === 'en' || g === 'pl') return g;
            return localStorage.getItem(LS_KEY) === 'en' ? 'en' : 'pl';
        } catch { return 'pl'; }
    }
    function L(pair) { return pair ? (lang() === 'pl' ? pair[0] : pair[1]) : ''; }
    function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
    const SOON = ['wkrótce', 'soon'];

    function hasAccess() { const a = root.authState; return !!(a && a.hasAccess); }
    function lockHtml(gated) { return gated && !hasAccess() ? `<span class="te-lock" title="${esc(L(['Wymaga planu Premium lub zgody nauczyciela', 'Needs a Premium plan or teacher approval']))}">Premium</span>` : ''; }
    function currentLevel() {
        try { const v = sessionStorage.getItem('ls_home_level'); return v === 'b1' || v === 'b2' || v === 'primary' ? v : 'e8'; } catch { return 'e8'; }
    }
    function card(id, icon, color, name, sub, tag, extra = '', gated = false, go) {
        const soon = extra.includes('is-soon');
        const action = soon ? L(SOON) : (go || L(['Otwórz →', 'Open →']));
        const kicker = tag || (gated && !hasAccess() ? 'Premium' : '');
        return `<button type="button" class="te-card${extra}" data-te="${esc(id)}"${gated && !hasAccess() ? ' data-te-locked="1"' : ''}>${kicker ? `<span class="ls-kicker">${esc(kicker)}</span>` : ''}<b>${esc(L(name))}</b><small>${esc(L(sub))}</small><span class="ls-go">${esc(action)}</span></button>`;
    }
    function top(back, icon, color, title) {
        return `<div class="te-top"><button type="button" class="te-back" data-te-back="${esc(back ? 'home' : '')}">← ${esc(back ? L(back) : L(['Wróć', 'Back']))}</button><h2>${esc(title)}</h2></div>`;
    }
    function crumbs(list) { return `<div class="te-crumbs">${list.map((c, i) => `<span class="te-crumb${i ? '' : ' on'}">${esc(c)}</span>`).join('')}</div>`; }
    function head(title, linkId, linkLabel) {
        return `<div class="ls-section-head"><h2>${esc(title)}</h2>${linkId ? `<button type="button" class="te-link" data-te="${esc(linkId)}">${esc(linkLabel)}</button>` : ''}</div>`;
    }
    function pickerCards(pickers, id, go) {
        let i = 0;
        return pickers[id].groups.map(([g, games]) => (g ? `<p class="te-sec">${esc(L(g))}</p>` : '') + `<div class="te-grid">${games.map((x) => card(`game:${id}:${i++}`, x[0], x[1], x[2], x[3], '', '', isGated(x[4]), go)).join('')}</div>`).join('');
    }
    function levelBar() {
        const cur = currentLevel();
        const pills = [
            ['e8', ['E8 · Ósmoklasista (A2)', 'E8 · Grade 8 (A2)']],
            ['b1', ['Matura podstawowa (B1)', 'Matura basic (B1)']],
            ['b2', ['Matura rozszerzona (B2+)', 'Matura extended (B2+)']],
            ['primary', ['Klasy 1–6', 'Grades 1–6']],
        ];
        return `<div class="te-level"><div class="ls-pills" role="group" aria-label="${esc(L(['Poziom', 'Level']))}">${pills.map(([id, n]) => `<button type="button" class="ls-pill" data-ls-level="${id}" aria-pressed="${id === cur}">${esc(L(n))}</button>`).join('')}</div><button type="button" class="ls-paste te-paste" data-te="sets">${esc(L(['Wklej własną listę EN = PL →', 'Paste your own EN = PL list →']))}</button></div>`;
    }

    const TE_NAME = ['Testy i egzaminy', 'Tests & Exams'];
    const VP_NAME = ['Ćwiczenia ze słówek', 'Vocab practice'];
    function teHomeHtml() {
        const exams = HOME.filter(([id]) => EXAMS[id]);
        const more = HOME.filter(([id]) => !EXAMS[id]);
        return top('', 'graduation-cap', '#C8102E', L(TE_NAME))
            + `<p class="te-lead">${esc(L(['Wybierz egzamin albo krótsze ćwiczenie.', 'Pick an exam or a shorter practice set.']))}</p>`
            + head(L(['Egzaminy', 'Exams']))
            + `<div class="te-grid te-grid--4">${exams.map(([id, ic, c, n, s, tag]) => card(id, ic, c, n, s, tag, '', homeGated(id))).join('')}</div>`
            + head(L(['Ćwiczenia i AI', 'Practice and AI']), 'ai', L(['Porozmawiaj z AI →', 'Talk with AI →']))
            + `<div class="te-grid">${more.map(([id, ic, c, n, s, tag]) => card(id, ic, c, n, s, tag, '', homeGated(id))).join('')}${card('ai', 'robot', '#6b2bbf', ['Porozmawiaj z AI', 'Talk with AI'], ['Mówienie i scenki egzaminacyjne', 'Speaking and exam role-plays'], '', '', homeGated('ai'))}</div>`
            + `<p class="te-cross"><button type="button" data-te="vp">${esc(L(['Gry i słownictwo →', 'Games and vocabulary →']))}</button><button type="button" data-te="primary">${esc(L(['Klasy 1–6 →', 'Grades 1–6 →']))}</button><button type="button" data-te="worksheets">${esc(L(['Karty pracy →', 'Worksheets →']))}</button></p>`;
    }
    function vpHomeHtml() {
        const primary = currentLevel() === 'primary';
        const play = L(['Zagraj →', 'Play →']);
        const practise = L(['Ćwicz →', 'Practise →']);
        const games = primary
            ? head(L(['Klasy 1–6', 'Grades 1–6']), 'primary', L(['Wszystkie gry →', 'All games →'])) + pickerCards(VP_PICKERS, 'primary', play)
            : head(L(['Gry i słownictwo', 'Games and vocabulary']))
                + `<div class="te-grid te-grid--4">${card('bomb', 'bomb', '#1B2A4A', ['Bomb Defusal', 'Bomb Defusal'], ['Rozbrój bombę słówkami zanim skończy się czas', 'Defuse the bomb with vocabulary before time runs out'], '', '', false, play)}${card('games', 'gavel', '#e07a1f', ['Vocab Auction', 'Vocab Auction'], ['Licytuj poprawne pary i zdania ze słówek', 'Bid on the correct word pairs and sentences'], '', '', false, play)}${card('games', 'gamepad', '#0e8a8a', ['Speed & Penalty Match', 'Speed & Penalty Match'], ['Szybki mecz językowy, rzuty karne i Grid Territory', 'A fast language match, penalties and Grid Territory'], '', '', false, play)}${card('learn', 'clone', '#2f6fde', ['Fiszki i powtórki', 'Flashcards and review'], ['Flashcards, Memory Flip, Word Repair i Vocab Scenes', 'Flashcards, Memory Flip, Word Repair and Vocab Scenes'], '', '', false, practise)}</div>`;
        return top('', 'spell-check', '#2f6fde', L(VP_NAME))
            + `<p class="te-lead">${esc(L(['Wybierz poziom albo wklej listę z lekcji — grasz od razu.', 'Pick a level or paste a lesson list — play at once.']))}</p>`
            + levelBar()
            + games
            + head(L(['Listy, klasy i tablica', 'Lists, grades and the board']))
            + `<div class="te-grid te-grid--4">${VP_HOME.filter(([id]) => id === 'primary' || id === 'sets').map(([id, ic, c, n, s, tag]) => card(id, ic, c, n, s, tag || L(['Za darmo', 'Free']), '', vpHomeGated(id))).join('')}${card('worksheets', 'file-lines', '#1B2A4A', ['Worksheet Maker', 'Worksheet Maker'], ['Karty pracy z listy słówek', 'Worksheets from a word list'], 'Premium · 5 zł', '', true)}${card('team', 'users', '#1B2A4A', ['Team Challenge', 'Team Challenge'], ['Tryb drużynowy na tablicę', 'Team mode for the classroom board'], L(['Za darmo', 'Free']))}</div>`
            + `<p class="te-cross"><button type="button" data-te="te">${esc(L(['Testy i egzaminy →', 'Tests and exams →']))}</button></p>`;
    }
    function examHtml(exam) {
        const e = EXAMS[exam];
        const tiles = SKILLS.map(([sk, ic, c, n, s]) => {
            const a = skillAction(exam, sk);
            const soon = a.kind === 'soon';
            return card(`skill:${exam}:${sk}`, ic, c, n, s, e.level, soon ? ' is-soon' : '', isGated(a), soon ? L(SOON) : L(['Ćwicz →', 'Practise →']));
        }).join('');
        return top(TE_NAME, e.icon, e.color, L(e.name)) + crumbs([e.level, L(['Co ćwiczysz?', 'What do you want to practise?'])])
            + head(L(['Umiejętności', 'Skills']))
            + `<div class="te-grid">${tiles}</div>`
            + head(L(['Pełny egzamin', 'Full exam']))
            + `<div class="te-mini"><button type="button" class="is-soon" data-te="skill:${exam}:mock">${esc(L(e.mock))} · ${esc(L(SOON))}</button><button type="button" data-te="skill:${exam}:results">${esc(L(['Moje wyniki i błędy →', 'My results and mistakes →']))}</button></div>`;
    }
    function pickerHtml(pickers, id, backName) {
        const p = pickers[id];
        const go = id === 'learn' ? L(['Ćwicz →', 'Practise →']) : L(['Zagraj →', 'Play →']);
        return top(backName, p.icon, p.color, L(p.title)) + crumbs(p.crumbs.map(L)) + pickerCards(pickers, id, go) + (p.note ? `<p class="te-lead">${esc(L(p.note))}</p>` : '');
    }

    const SUITES = {
        te: { section: 'section-writing', elId: 'te-suite', base: '#/writing', pickers: PICKERS, valid: (sub) => !!(EXAMS[sub] || PICKERS[sub]),
            html: (cur) => (EXAMS[cur] ? examHtml(cur) : PICKERS[cur] ? pickerHtml(PICKERS, cur, TE_NAME) : teHomeHtml()),
            homeAct: (key) => homeAction(key) || (key === 'ai' ? { kind: 'sub', sub: 'ai' } : key === 'vp' ? { kind: 'hash', hash: '#/vocab' } : key === 'primary' ? { kind: 'hash', hash: '#/vocab/primary' } : key === 'worksheets' ? { kind: 'hash', hash: '#/worksheets' } : null) },
        vp: { section: 'section-vocab', elId: 'vp-suite', base: '#/vocab', pickers: VP_PICKERS, valid: (sub) => !!VP_PICKERS[sub],
            html: (cur) => (VP_PICKERS[cur] ? pickerHtml(VP_PICKERS, cur, VP_NAME) : vpHomeHtml()),
            homeAct: (key) => vpHomeAction(key) },
    };
    const state = { te: '', vp: '' };

    function rootEl(k) {
        const cfg = SUITES[k];
        const sec = document.getElementById(cfg.section);
        if (!sec) return null;
        let el = document.getElementById(cfg.elId);
        if (!el) { el = document.createElement('div'); el.id = cfg.elId; el.className = 'te'; sec.prepend(el); bind(el, k); }
        sec.classList.add('te-on');
        return el;
    }
    function render(k) {
        const el = rootEl(k);
        if (!el) return;
        el.setAttribute('lang', lang());
        el.innerHTML = SUITES[k].html(state[k]);
    }
    function showSuite(k, sub) {
        state[k] = SUITES[k].valid(sub) ? sub : '';
        render(k);
        // Re-render once the plan state is known so lock badges are right.
        if (typeof root.refreshAuth === 'function') Promise.resolve(root.refreshAuth()).then(() => render(k), () => {});
    }
    /** #/writing/<sub>: subs that moved to Vocab practice redirect there. */
    function show(sub) {
        return showSuite('te', sub);
    }
    function showVocab(sub) { return showSuite('vp', sub); }
    function go(k, sub) { location.hash = sub ? `${SUITES[k].base}/${sub}` : SUITES[k].base; }

    async function run(k, a) {
        if (!a) return;
        if (a.kind === 'sub') return go(k, a.sub);
        if (a.kind === 'soon') { (root.appAlert || alert)(L(['Ta aktywność będzie dostępna wkrótce.', 'This activity is coming soon.'])); return; }
        if (a.kind === 'hash') { location.hash = a.hash; return; }
        if (a.kind === 'url') { location.href = a.url; return; }
        if (a.kind === 'fn') { if (typeof root[a.fn] === 'function') root[a.fn](); return; }
        if (a.kind === 'own') {
            try { sessionStorage.setItem('ls_te_focus', JSON.stringify(a.testPrep ? { testPrep: true } : { focus: a.focus, cefr: a.cefr })); } catch { /* ignore */ }
            location.hash = '#/setup/own-time';
            return;
        }
        if (a.kind === 'adv') {
            document.querySelectorAll(`input[name="adv-gaps-setup-level"],input[name="adv-gaps-play-level"]`).forEach((r) => { r.checked = r.value === a.level; });
            location.hash = `#/setup/${a.game}`;
            return;
        }
        if (a.kind === 'pe') {
            const lvl = a.level || 'A2';
            if (typeof root.selectPeLevel === 'function' && (a.level || typeof peCefrLevel === 'undefined' || !peCefrLevel)) root.selectPeLevel(lvl);
            // Basic Text Gaps has its own A1–B1 picker (E8 vs Matura PP); sync when routed from an exam tile.
            if (a.game === 'pe-e8-gaps' && (lvl === 'A1' || lvl === 'A2' || lvl === 'B1')) {
                document.querySelectorAll('input[name="e8-gaps-setup-level"],input[name="e8-gaps-play-level"]').forEach((r) => {
                    r.checked = r.value === lvl;
                });
            }
            if (typeof root.goToPeGame === 'function') { await root.goToPeGame(a.game); return; }
            location.hash = `#/setup/${a.game}`;
        }
    }
    function actionFor(key, k = 'te') {
        const [type, a, b] = key.split(':');
        if (type === 'skill') return skillAction(a, b);
        if (type === 'game') { const flat = SUITES[k].pickers[a].groups.flatMap((g) => g[1]); return flat[Number(b)]?.[4]; }
        return SUITES[k].homeAct(key);
    }
    function bind(el, k) {
        el.addEventListener('click', (ev) => {
            const langBtn = ev.target.closest('[data-te-lang]');
            if (langBtn) { try { localStorage.setItem(LS_KEY, langBtn.dataset.teLang); localStorage.setItem('ls_lang', langBtn.dataset.teLang); } catch { /* ignore */ } render('te'); render('vp'); return; }
            const levelBtn = ev.target.closest('[data-ls-level]');
            if (levelBtn) {
                if (typeof root.openHomeLevel === 'function') root.openHomeLevel(levelBtn.dataset.lsLevel);
                else if (typeof root.applyHomeLevel === 'function') { root.applyHomeLevel(levelBtn.dataset.lsLevel); render(k); }
                return;
            }
            const back = ev.target.closest('[data-te-back]');
            if (back) { if (back.dataset.teBack === 'home') go(k, ''); else if (typeof root.goBack === 'function') root.goBack(); else location.hash = '#/home'; return; }
            const t = ev.target.closest('[data-te]');
            if (t) run(k, actionFor(t.dataset.te, k));
        });
    }
    if (typeof window !== 'undefined') {
        window.addEventListener('ls-lang', () => {
            if (document.getElementById('te-suite')) render('te');
            if (document.getElementById('vp-suite')) render('vp');
        });
    }
    root.TestsExams = { ...api, show, showVocab, lang, actionFor };
})(typeof window !== 'undefined' ? window : globalThis);
