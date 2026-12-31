/* Saved profile word lists for game setup screens. Classic script, no modules. */
(function () {
    function lang() {
        try { return localStorage.getItem('ls_lang') === 'en' ? 'en' : 'pl'; } catch (_) { return 'pl'; }
    }
    function t(pl, en) { return lang() === 'en' ? en : pl; }

    function glossaryFromItems(items) {
        return (items || []).map((item) => {
            const term = String(item.term || '').trim();
            const def = String(item.definition || item.def || '').trim();
            if (!term) return '';
            return def ? term + ' = ' + def : term;
        }).filter(Boolean).join('\n');
    }

    function termsFromItems(items) {
        return (items || []).map((item) => String(item.term || '').trim()).filter(Boolean).join('\n');
    }

    async function listSets() {
        try {
            const meRes = await fetch('/api/auth/me', { credentials: 'same-origin' });
            const me = meRes.ok ? await meRes.json() : null;
            if (!me || !me.user) return { signedIn: false, sets: [] };
            const res = await fetch('/api/word-sets', { credentials: 'same-origin' });
            if (!res.ok) return { signedIn: true, sets: [] };
            const data = await res.json();
            const sets = (data.sets || []).filter((set) => (set.set_type || set.setType) !== 'pe_terms');
            return { signedIn: true, sets };
        } catch (_) {
            return { signedIn: false, sets: [] };
        }
    }

    async function loadSet(id) {
        const res = await fetch('/api/word-sets/' + Number(id), { credentials: 'same-origin' });
        if (!res.ok) throw new Error('set');
        const data = await res.json();
        return data.set || {};
    }

    function ensureStyle() {
        if (document.getElementById('ls-word-lists-style')) return;
        const style = document.createElement('style');
        style.id = 'ls-word-lists-style';
        style.textContent = [
            '.ls-saved-picker{display:flex;flex-direction:column;gap:.4rem;margin:.35rem 0 .7rem}',
            '.ls-saved-picker label{font-weight:700}',
            '.ls-saved-picker select{width:100%;max-width:36rem;padding:.5rem .65rem;border:1px solid #E8E3D9;border-radius:10px;background:#fff;color:#0E1E4A;font:600 .95rem Inter,system-ui,sans-serif}',
            '.ls-saved-picker .ls-saved-note{margin:0;color:#565E70;font-size:.88rem;line-height:1.4}',
        ].join('');
        document.head.appendChild(style);
    }

    async function mount(host, options) {
        if (!host) return;
        ensureStyle();
        const opts = options || {};
        host.innerHTML = '';
        const wrap = document.createElement('div');
        wrap.className = 'ls-saved-picker';
        const label = document.createElement('label');
        label.textContent = opts.label || t('Listy zapisane w profilu', 'Lists saved to your profile');
        const note = document.createElement('p');
        note.className = 'ls-saved-note';
        note.textContent = t('Wczytywanie list…', 'Loading lists…');
        wrap.appendChild(label);
        wrap.appendChild(note);
        host.appendChild(wrap);

        const result = await listSets();
        if (!result.signedIn) {
            note.textContent = t('Zaloguj się, żeby użyć list zapisanych w profilu.', 'Sign in to use lists saved to your profile.');
            return;
        }
        if (!result.sets.length) {
            note.textContent = t('Nie masz jeszcze zapisanych list. Zapisz listę w Twoich zestawach.', 'No saved lists yet. Save a list in Your sets.');
            return;
        }

        const select = document.createElement('select');
        select.setAttribute('aria-label', label.textContent);
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = t('Wybierz zapisaną listę', 'Choose a saved list');
        select.appendChild(placeholder);
        result.sets.forEach((set) => {
            const option = document.createElement('option');
            option.value = String(set.id);
            const count = Number(set.item_count || set.itemCount || 0);
            option.textContent = (set.name || t('Lista bez nazwy', 'Untitled list')) + (count ? ' (' + count + ')' : '');
            select.appendChild(option);
        });
        note.remove();
        wrap.appendChild(select);
        select.addEventListener('change', async () => {
            if (!select.value) return;
            select.disabled = true;
            try {
                const set = await loadSet(select.value);
                const items = set.items || [];
                const glossary = opts.termsOnly ? termsFromItems(items) : glossaryFromItems(items);
                if (typeof opts.onPick === 'function') await opts.onPick(glossary, set, items);
            } catch (_) {
                note.textContent = t('Nie udało się wczytać tej listy.', 'Could not load that list.');
                if (!note.parentNode) wrap.appendChild(note);
            } finally {
                select.disabled = false;
            }
        });
    }

    window.LsWordLists = { listSets, loadSet, glossaryFromItems, termsFromItems, mount };
})();
