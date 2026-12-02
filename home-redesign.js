/**
 * Minimal homepage helpers — exam chips, hash navigation, sticky bar visibility.
 * Requires existing hash router (applyRoute) in index.html.
 */
(function (root) {
  const EXAM_HASH = {
    e8: '#/vocab/games',
    podst: '#/writing/podst',
    rozsz: '#/writing/rozsz',
  };

  function syncStickyBar() {
    const sticky = document.querySelector('.ls-home-sticky');
    const onHome = document.getElementById('screen-home')?.classList.contains('active');
    const hub = document.querySelector('.home-hub-wrap.ls-home');
    const hubVisible = hub && hub.style.display !== 'none';
    const sectionOpen = document.querySelector('.home-section.active');
    if (!sticky) return;
    const show = onHome && hubVisible && !sectionOpen;
    sticky.classList.toggle('is-visible', show);
    sticky.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  function navigatePath(path) {
    const p = String(path || '').replace(/^#\/?/, '');
    const full = '#/' + p;
    if (typeof setAppHash === 'function') setAppHash(p);
    else root.location.hash = full;
    if (typeof applyRoute === 'function') applyRoute(full);
    else if (root.location.hash !== full) root.location.hash = full;
  }

  function openExam(exam, event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    const hash = EXAM_HASH[exam];
    if (!hash) return false;
    navigatePath(hash);
    return false;
  }

  function goHash(hash, event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    navigatePath(hash);
    return false;
  }

  const api = { openExam, goHash, syncStickyBar };
  root.LsHome = api;

  const wrapOpen = (name) => {
    const fn = root[name];
    if (typeof fn !== 'function') return;
    root[name] = function (...args) {
      const out = fn.apply(this, args);
      syncStickyBar();
      return out;
    };
  };
  wrapOpen('openHomeSection');
  wrapOpen('closeHomeSection');
  wrapOpen('showScreen');

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncStickyBar);
  } else {
    syncStickyBar();
  }
  root.addEventListener('hashchange', syncStickyBar);
})(typeof window !== 'undefined' ? window : globalThis);