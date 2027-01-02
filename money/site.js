// MirakX Money landing page. Loaded in <head> (external file, for the site CSP) so theme and language are set before first paint.
(function () {
  const root = document.documentElement;
  const THEME_KEY = 'money.site.theme';
  const LANG_KEY = 'money.site.lang';
  const TITLE = {"en": "MirakX Money: Free Expense Tracker App for Pakistan, in Urdu", "ur": "MirakX Money: پاکستان کے لیے مفت منی ٹریکر ایپ"};
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode: this visit only */ } },
  };
  const deviceDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = () => { const t = store.get(THEME_KEY); return t === 'light' || t === 'dark' ? t : deviceDark() ? 'dark' : 'light'; };
  const urlLang = new URLSearchParams(location.search).get('lang');
  // English by default; ?lang= wins over the saved choice
  let lang = urlLang === 'en' || urlLang === 'ur' ? urlLang : store.get(LANG_KEY) === 'ur' ? 'ur' : 'en';

  function paint() {
    const t = theme();
    root.dataset.theme = t;
    root.lang = lang;
    root.dir = lang === 'ur' ? 'rtl' : 'ltr';
    // ?lang=ur is its own indexable page (hreflang): point canonical and og:url at it
    const canon = document.querySelector('link[rel="canonical"]');
    if (canon) { const base = canon.href.split('?')[0]; const url = urlLang === 'ur' ? base + '?lang=ur' : base;
      canon.href = url; document.querySelector('meta[property="og:url"]')?.setAttribute('content', url); }
    document.title = root.dataset['title' + (lang === 'ur' ? 'Ur' : 'En')] || TITLE[lang];  // a sub-page sets its own titles on <html data-title-en/-ur>
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', t === 'dark' ? '#0b1325' : '#082e73'));
    document.querySelectorAll('img[data-alt-ur]').forEach((img) => {
      if (!img.dataset.altEn) img.dataset.altEn = img.alt;
      img.alt = lang === 'ur' ? img.dataset.altUr : img.dataset.altEn;
    });
    document.querySelectorAll('[data-lang-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.langBtn === lang)));
    document.getElementById('theme-btn')?.setAttribute('aria-pressed', String(t === 'dark'));
  }

  root.classList.add('js');
  paint();
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', paint);

  document.addEventListener('DOMContentLoaded', () => {
    paint();
    document.querySelectorAll('[data-lang-btn]').forEach((b) => b.addEventListener('click', () => {
      lang = b.dataset.langBtn; store.set(LANG_KEY, lang); paint();
    }));
    document.getElementById('theme-btn')?.addEventListener('click', () => {
      store.set(THEME_KEY, theme() === 'dark' ? 'light' : 'dark'); paint();
    });
    // reveal on scroll (CSS only animates it when the visitor has not asked for reduced motion)
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach((e) => io.observe(e));
  });
})();
