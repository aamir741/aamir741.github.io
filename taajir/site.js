// MirakX Taajir landing page. Loaded in <head> (not inline: the site CSP allows only 'self' scripts) so theme and
// language are set before first paint. No framework, no build step.

// Support WhatsApp number in international form without "+" (e.g. '923001234567'). Empty = the button stays hidden.
const SUPPORT_WHATSAPP = '923022798533';

(function () {
  const root = document.documentElement;
  const THEME_KEY = 'taajir.theme'; // same key as the app, so the choice carries over
  const LANG_KEY = 'taajir.site.lang';
  const TITLE = {
    ur: 'MirakX تاجر | دکان کا پورا حساب، آسان اردو میں',
    en: 'MirakX Taajir | Your whole shop\u2019s books, made simple',
  };
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode: this visit only */ } },
  };
  const deviceDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = () => { const t = store.get(THEME_KEY); return t === 'light' || t === 'dark' ? t : deviceDark() ? 'dark' : 'light'; };
  const urlLang = new URLSearchParams(location.search).get('lang');
  const saved = store.get(LANG_KEY);
  // owner 25 Dec: open in the visitor's browser language (Urdu browsers get Urdu, everyone else English); a saved choice or ?lang= wins
  const browserUr = (navigator.languages || [navigator.language || '']).some((l) => /^ur/i.test(l));
  let lang = urlLang === 'en' || urlLang === 'ur' ? urlLang : saved === 'en' || saved === 'ur' ? saved : browserUr ? 'ur' : 'en';

  function paint() {
    const t = theme();
    root.dataset.theme = t;
    root.lang = lang;
    root.dir = lang === 'ur' ? 'rtl' : 'ltr';
    document.title = TITLE[lang];
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', t === 'dark' ? '#0b1325' : '#082e73'));
    // hero shots follow theme + language; other shots only swap their alt text
    document.querySelectorAll('img[data-shot]').forEach((img) => {
      const src = `img/hero-${img.dataset.shot}-${t}-${lang}.webp`;
      if (!img.src.endsWith(src)) img.src = src;
    });
    document.querySelectorAll('img[data-src-dark]').forEach((img) => {
      if (!img.dataset.srcLight) img.dataset.srcLight = img.getAttribute('src');
      const src = t === 'dark' ? img.dataset.srcDark : img.dataset.srcLight;
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
    });
    document.querySelectorAll('img[data-alt-en]').forEach((img) => {
      if (!img.dataset.altUr) img.dataset.altUr = img.alt;
      img.alt = lang === 'en' ? img.dataset.altEn : img.dataset.altUr;
    });
    document.querySelectorAll('[data-lang-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.langBtn === lang)));
    const tb = document.getElementById('theme-btn');
    if (tb) tb.setAttribute('aria-pressed', String(t === 'dark'));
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
    if (SUPPORT_WHATSAPP) {
      document.querySelectorAll('[data-support-wa]').forEach((a) => { a.href = `https://wa.me/${SUPPORT_WHATSAPP}`; a.hidden = false; });
    }
    // reveal on scroll (CSS only animates it when the visitor has not asked for reduced motion)
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach((e) => io.observe(e));
  });
})();
