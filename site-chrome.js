(function () {
    const KEY = 'ls_lang';
    function readLang() {
        try {
            const v = localStorage.getItem(KEY) || localStorage.getItem('ls_shop_lang') || localStorage.getItem('ls_te_lang');
            return v === 'en' ? 'en' : 'pl';
        } catch (_) {
            return 'pl';
        }
    }
    function writeLang(lang) {
        try {
            localStorage.setItem(KEY, lang);
            localStorage.setItem('ls_shop_lang', lang);
            localStorage.setItem('ls_te_lang', lang);
        } catch (_) { /* ignore */ }
    }

    const STR = {
        pl: {
            games: 'Gry',
            team: 'Team Challenge',
            live: 'Live Spark',
            exams: 'Egzaminy AI',
            shop: 'Sklep PDF',
            pricing: 'Cennik',
            login: 'Zaloguj',
            logout: 'Wyloguj',
            about: 'O serwisie',
            howto: 'Jak grać',
            admin: 'Admin',
            mysets: 'Twoje zestawy',
            progress: 'Postępy',
        },
        en: {
            games: 'Games',
            team: 'Team Challenge',
            live: 'Live Spark',
            exams: 'AI exams',
            shop: 'PDF shop',
            pricing: 'Pricing',
            login: 'Sign in',
            logout: 'Log out',
            about: 'About',
            howto: 'How to play',
            admin: 'Admin',
            mysets: 'Your sets',
            progress: 'Progress',
        },
    };

    const PAGE = {
        pl: {
            back: '← Wróć',
            setsTitle: 'Twoje zestawy',
            toVocab: 'Gry i słownictwo →',
            setsLead: 'Zestawy demo są za darmo. Zaloguj się, żeby zapisać własne listy — oznacz je kategorią i klasą. Nazwa zestawu albo View otwiera listę. Share kopiuje link dla uczniów.',
            createSet: 'Utwórz zestaw',
            importSet: 'Import ze zdjęcia lub listy',
            progressTitle: 'Postępy',
            progressLead: 'Śledź naukę we wszystkich grach. Konto i postępy są za darmo.',
            toHome: 'Strona główna →',
            toSets: 'Twoje zestawy →',
            teamLead: 'Gry drużynowe na tablicę — wbudowane oraz gotowe wyzwania zewnętrzne.',
            teamBoard: 'Na tablicę',
            teamBoardGame: '2–4 graczy, rzut kostką, zadania i pułapki — dojście dokładnie na metę.',
            teamMillionaire: '15 poziomów quizu z kołami ratunkowymi — bank pytań albo wklejka na jedną sesję.',
            teamWordBoard: 'Wykreślanka: definicje do odnalezienia, terminy schowane na planszy.',
            teamQuick: 'Szybkie wyzwania',
            teamScramble: 'Ułóż poprawne zdanie z pomieszanych słów.',
            teamQuint: '5 haseł z pomieszanych liter — każda litera raz.',
            teamWordle: 'Ukryte pięcioliterowe słowo w sześciu próbach.',
            teamChain: 'Łańcuch słówek pod presją czasu.',
            teamClassic: 'Oryginalna plansza Canva — bez własnej listy.',
            play: 'Zagraj',
            toExams: 'Testy i egzaminy →',
            wsPageLead: 'Karty pracy i klucze z linku, PDF-a albo tematu — potem slajdy z tej samej karty.',
        },
        en: {
            back: '← Back',
            setsTitle: 'Your sets',
            toVocab: 'Games and vocabulary →',
            setsLead: 'Demo sets are free. Sign in to save your own lists — tag them with a category and class. The set name or View opens the list. Share copies a student link.',
            createSet: 'Create word set',
            importSet: 'Import from photo or list',
            progressTitle: 'Progress',
            progressLead: 'Track learning across every game. Your account and progress are free.',
            toHome: 'Homepage →',
            toSets: 'Your sets →',
            teamLead: 'Team games for the classroom board — built-in and ready-made challenges.',
            teamBoard: 'For the board',
            teamBoardGame: '2–4 players, dice, tasks and traps — land exactly on Finish.',
            teamMillionaire: '15 quiz levels with lifelines — a question bank or a one-session paste.',
            teamWordBoard: 'Word search: find the definitions. The matching terms are hidden on the grid.',
            teamQuick: 'Quick challenges',
            teamScramble: 'Build the correct sentence from scrambled words.',
            teamQuint: 'Five clues from jumbled letters — each letter once.',
            teamWordle: 'A hidden five-letter word in six tries.',
            teamChain: 'A vocabulary chain against the clock.',
            teamClassic: 'The original Canva board — no custom list.',
            play: 'Play',
            toExams: 'Tests and exams →',
            wsPageLead: 'Worksheets and keys from a link, PDF or topic — then slides from the same sheet.',
        },
    };

    const HOME = {
        pl: {
            heroTitle: 'Graj w słówka. Sam, w drużynie albo z całą klasą.',
            heroLead: 'Otwórz grę i zacznij od razu. Bez konta. Własną listę z lekcji wklejasz w jednym miejscu.',
            pillE8: 'E8 · Ósmoklasista (A2)',
            pillB1: 'Matura podstawowa (B1)',
            pillB2: 'Matura rozszerzona (B2+)',
            pillPrimary: 'Klasy 1–6',
            paste: 'Wklej własną listę EN = PL →',
            bomb: 'Wpisz słowo, zanim skończy się czas.',
            auction: 'Licytuj słowo, które pasuje do znaczenia.',
            speed: 'Stuknij parę, zanim skończy się czas.',
            penalty: 'Złap prawdziwą parę słowo–znaczenie.',
            grid: 'Zdobądź pole, odpowiadając poprawnie.',
            flashTitle: 'Fiszki',
            flash: 'Odwracaj karty i oznacz, co już umiesz.',
            memory: 'Odkrywaj pary słowo i znaczenie.',
            repair: 'Napraw pomieszane litery.',
            scenesTitle: 'Sceny słówek',
            scenes: 'Znajdź słówka na obrazku.',
            leximaze: 'Przejdź labirynt i otwórz bramy słówkami.',
            wordpost: 'Biegaj po Londynie i łap słowo z podpowiedzi.',
            hallway: 'Biegnij korytarzem i wybierz synonim w bramce.',
            teamTitle: 'Team Challenge',
            teamLink: 'Wszystkie gry drużynowe →',
            board: 'Plansza, kostka i zadania dla 2–4 graczy.',
            millionaire: 'Quiz na tablicę, 15 poziomów.',
            wordboard: 'Odszukaj terminy ukryte przy definicjach.',
            liveLead: 'Nauczyciel pokazuje kod. Uczniowie grają na telefonach, bez konta.',
            liveHost: 'Prowadź lekcję →',
            cardsTitle: 'Fiszki i powtórki',
            play: 'Zagraj',
            practice: 'Ćwicz',
            join: 'Dołącz →',
            joinPh: 'Kod z tablicy',
            teacherTitle: 'Własne listy, praca w drużynach i karty pracy',
            teacherLink: 'Otwórz Twoje zestawy →',
            free: 'Za darmo',
            setsTitle: 'Twoje zestawy (EN = PL)',
            setsLead: 'Wklej listę z lekcji i graj od razu.',
            teamLead: 'Tryb drużynowy na tablicę.',
            wsPrice: 'Premium · 5 zł',
            wsLead: 'Karty pracy z listy słówek.',
            examTitle: 'Sprawdzanie prac pod E8 i Maturę z AI',
            exam1: 'Pisanie CKE: E8 (A2), Matura B1, B2 i dwujęzyczna C1',
            exam2: 'Porozmawiaj z AI — trening mówienia i scenek egzaminacyjnych',
            exam3: 'Warsztat pisania, sprawdziany szkolne, Worksheet Maker i klasy 1–6',
            examLink: 'Zobacz moduł Testy i egzaminy →',
            priceTitle: 'Cennik',
            priceFree: 'Gry, Fiszki, Twoje zestawy i Live Spark',
            pricePrem: 'Premium AI (wszystkie moduły egzaminacyjne)',
            priceNote: 'Pojedyncze sprawdzenie maturalne lub karta pracy: 5 zł',
            priceCta: 'Aktywuj Premium →',
            priceFoot: 'Płatność przez Buy Me a Coffee · użyj tego samego adresu e-mail co w koncie LingoSpark',
            shopTitle: 'Sklep — planery i pakiety PDF (33+)',
            shopLink: 'Zobacz cały sklep →',
            book1: 'Planer Maturalny · od 12 zł',
            book2: 'Planer E8 · od 40 zł',
            book3: 'Zestaw Nauczyciela · pakiety',
        },
        en: {
            heroTitle: 'Play with words. Solo, in a team, or with the whole class.',
            heroLead: 'Open a game and start at once. No account needed. Paste your lesson list in one place.',
            pillE8: 'E8 · Grade 8 (A2)',
            pillB1: 'Matura basic (B1)',
            pillB2: 'Matura extended (B2+)',
            pillPrimary: 'Grades 1–6',
            paste: 'Paste your own EN = PL list →',
            bomb: 'Type the word before time runs out.',
            auction: 'Bid on the word that matches the meaning.',
            speed: 'Tap the pair before time runs out.',
            penalty: 'Catch the real word–meaning pair.',
            grid: 'Win a square by answering correctly.',
            flashTitle: 'Flashcards',
            flash: 'Flip the cards and mark what you already know.',
            memory: 'Turn over the word and meaning pairs.',
            repair: 'Fix the mixed-up letters.',
            scenesTitle: 'Word scenes',
            scenes: 'Find the words in the picture.',
            leximaze: 'Cross the maze and open gates with vocabulary.',
            wordpost: 'Run across London and catch the word that matches the clue.',
            hallway: 'Run the hallway and pick the synonym at the gate.',
            teamTitle: 'Team Challenge',
            teamLink: 'All team games →',
            board: 'A board, a die and tasks for 2–4 players.',
            millionaire: 'A board quiz in 15 levels.',
            wordboard: 'Find the hidden terms that match the definitions.',
            liveLead: 'The teacher shows a code. Pupils play on their phones, with no account.',
            liveHost: 'Host the lesson →',
            cardsTitle: 'Flashcards and review',
            play: 'Play',
            practice: 'Practise',
            join: 'Join →',
            joinPh: 'Code from the board',
            teacherTitle: 'Your lists, team play and worksheets',
            teacherLink: 'Open your sets →',
            free: 'Free',
            setsTitle: 'Your sets (EN = PL)',
            setsLead: 'Paste a lesson list and play at once.',
            teamLead: 'Team mode for the classroom board.',
            wsPrice: 'Premium · 5 zł',
            wsLead: 'Worksheets from a word list.',
            examTitle: 'AI marking for E8 and Matura writing',
            exam1: 'CKE writing: E8 (A2), Matura B1, B2 and bilingual C1',
            exam2: 'Talk with AI — speaking practice and exam role-plays',
            exam3: 'Writing workshop, school tests, Worksheet Maker and grades 1–6',
            examLink: 'Open Tests and exams →',
            priceTitle: 'Pricing',
            priceFree: 'Games, flashcards, your sets and Live Spark',
            pricePrem: 'Premium AI (all exam modules)',
            priceNote: 'One Matura review or worksheet: 5 zł',
            priceCta: 'Activate Premium →',
            priceFoot: 'Payment via Buy Me a Coffee · use the same email as your LingoSpark account',
            shopTitle: 'Shop — planners and PDF packs (33+)',
            shopLink: 'See the full shop →',
            book1: 'Matura planner · from 12 zł',
            book2: 'E8 planner · from 40 zł',
            book3: 'Teacher pack · bundles',
        },
    };

    window.lsLang = readLang;
    window.lsSetLang = function (lang) {
        const next = lang === 'en' ? 'en' : 'pl';
        writeLang(next);
        applyChrome(next);
        window.dispatchEvent(new CustomEvent('ls-lang', { detail: next }));
    };

    function applyChrome(lang) {
        document.documentElement.lang = lang;
        const pack = STR[lang];
        const home = HOME[lang];
        document.querySelectorAll('[data-ls-i18n]').forEach((el) => {
            const key = el.getAttribute('data-ls-i18n');
            if (pack[key]) el.textContent = pack[key];
        });
        document.querySelectorAll('[data-ls-home]').forEach((el) => {
            const key = el.getAttribute('data-ls-home');
            if (home[key]) el.textContent = home[key];
        });
        const page = PAGE[lang];
        document.querySelectorAll('[data-ls-page]').forEach((el) => {
            const key = el.getAttribute('data-ls-page');
            if (page[key]) el.textContent = page[key];
        });
        document.querySelectorAll('[data-ls-placeholder]').forEach((el) => {
            const key = el.getAttribute('data-ls-placeholder');
            if (home[key]) {
                el.setAttribute('placeholder', home[key]);
                el.setAttribute('aria-label', home[key]);
            }
        });
        document.querySelectorAll('.ls-lang button').forEach((btn) => {
            btn.setAttribute('aria-pressed', btn.dataset.lang === lang ? 'true' : 'false');
        });
        const login = document.getElementById('ls-login-btn');
        if (login && login.dataset.mode !== 'logout') login.textContent = pack.login;
        if (login && login.dataset.mode === 'logout') login.textContent = pack.logout;
    }

    function bind() {
        document.querySelectorAll('.ls-lang button').forEach((btn) => {
            btn.addEventListener('click', () => window.lsSetLang(btn.dataset.lang));
        });
        const burger = document.getElementById('ls-burger');
        const drawer = document.getElementById('ls-drawer');
        if (burger && drawer) {
            burger.addEventListener('click', () => {
                const open = !drawer.classList.contains('open');
                drawer.classList.toggle('open', open);
                burger.setAttribute('aria-expanded', open ? 'true' : 'false');
            });
            drawer.addEventListener('click', (ev) => {
                if (ev.target === drawer || ev.target.closest('[data-ls-close]')) {
                    drawer.classList.remove('open');
                    burger.setAttribute('aria-expanded', 'false');
                }
            });
        }
        document.querySelectorAll('[data-ls-scroll]').forEach((el) => {
            el.addEventListener('click', (ev) => {
                const id = el.getAttribute('data-ls-scroll');
                const target = document.getElementById(id);
                if (!target) return;
                if (/shop\.html$/i.test(location.pathname)) return;
                ev.preventDefault();
                if (location.hash !== '#/home' && location.hash !== '#/' && location.hash !== '') {
                    location.hash = '#/home';
                    setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
                } else {
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            });
        });
        applyChrome(readLang());
        fetch('/api/auth/me', { credentials: 'include' }).then((res) => res.json()).then((me) => {
            const admin = !!me?.isAdmin;
            document.querySelectorAll('#ls-admin-link, #ls-admin-drawer').forEach((el) => {
                el.hidden = !admin;
            });
        }).catch(() => {});
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
    else bind();
})();
