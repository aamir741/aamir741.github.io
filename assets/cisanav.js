// cisa.mirakx.com: the signed-in reader's name badge (same look as ca.mirakx.com) and "continue where you left off".
// Signed in = a Firebase Google session on this site (read straight from IndexedDB, no SDK needed), else Google One Tap,
// else the offer on "Start the course". Books are never sent from here: book.js asks the server first ("Send it again").
(function () {
  var CONF = { apiKey: "AIzaSyAA-ddrw3baU8EGPIZgSay0gOFqQi1ScOs", authDomain: location.hostname === "cisa.mirakx.com" ? "cisa.mirakx.com" : "mirakx-35901.firebaseapp.com", projectId: "mirakx-35901" };
  var SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
  var CLIENT = "513880017632-uka67bfnup54nv9971vuroql10t38mfo.apps.googleusercontent.com";   // the project's Google web client (public)
  var KEY = "firebase:authUser:" + CONF.apiKey + ":[DEFAULT]";
  function esc(s) { return String(s || "").replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function script(src) { return new Promise(function (ok, fail) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); }); }

  // remember the last lesson opened, for "Continue"
  if (/^\/lessons\/[^/]+\/$/.test(location.pathname)) {
    var h1 = document.querySelector("h1");
    try { localStorage.setItem("mx:cisaLast", JSON.stringify({ u: location.pathname, t: ((h1 && h1.textContent) || "Lesson").replace(/^CISA /, "") })); } catch (e) { }
  }

  function fb() {
    var boot = window.firebase && window.firebase.auth ? Promise.resolve()
      : script(SDK + "firebase-app-compat.js").then(function () { return script(SDK + "firebase-auth-compat.js"); });
    return boot.then(function () { if (!window.firebase.apps.length) window.firebase.initializeApp(CONF); return window.firebase.auth(); });
  }
  function save(u) {
    try {
      localStorage.setItem("mx:gsigned", "1"); localStorage.setItem("mx:cisaMe", JSON.stringify({ name: u.displayName || "", email: u.email }));
      localStorage.removeItem("mx:cisaOut");
    } catch (e) { }
    window.mxCisaWho();
  }
  // The Firebase session this browser already has on this site, without loading the SDK.
  function stored() {
    return new Promise(function (ok) {
      try {
        var r = indexedDB.open("firebaseLocalStorageDb");
        r.onupgradeneeded = function () { r.transaction.abort(); };   // no database yet: don't create one
        r.onerror = function () { ok(null); };
        r.onsuccess = function () {
          var db = r.result;
          if (!db.objectStoreNames.contains("firebaseLocalStorage")) { db.close(); return ok(null); }
          var g = db.transaction("firebaseLocalStorage", "readonly").objectStore("firebaseLocalStorage").get(KEY);
          g.onsuccess = function () { db.close(); var v = g.result && g.result.value; ok(v && v.email ? v : null); };
          g.onerror = function () { db.close(); ok(null); };
        };
      } catch (e) { ok(null); }
    });
  }
  // Google One Tap: someone who signed in with Google on any MirakX site is signed in here too, without a click.
  function oneTap() {
    if (!/(^|\.)mirakx\.com$/.test(location.hostname) || get("mx:cisaOut")) return;
    var go = function () {
      script("https://accounts.google.com/gsi/client").then(function () {
        window.google.accounts.id.initialize({ client_id: CLIENT, auto_select: true, cancel_on_tap_outside: true, use_fedcm_for_prompt: true, itp_support: true,
          context: "signin", callback: function (r) {
            fb().then(function (a) { return a.signInWithCredential(window.firebase.auth.GoogleAuthProvider.credential(r.credential)); })
              .then(function (res) { save(res.user); }, function () { });
          } });
        window.google.accounts.id.prompt();
      }, function () { });
    };
    if (document.readyState === "complete") setTimeout(go, 1200); else window.addEventListener("load", function () { setTimeout(go, 1200); });
  }

  function signOut(e) {
    e.preventDefault();
    var done = function () {
      try { ["mx:cisaMe", "mx:gsigned"].forEach(function (k) { localStorage.removeItem(k); }); localStorage.setItem("mx:cisaOut", "1"); } catch (x) { }
      try { window.google.accounts.id.disableAutoSelect(); } catch (x) { }
      location.reload();
    };
    fb().then(function (a) { return a.signOut(); }).then(done, done);
  }

  // "Start the course": offer Google sign-in once a session; the lessons stay open without it.
  function offer(href) {
    var d = document.createElement("dialog");
    d.className = "bkdlg"; d.setAttribute("aria-labelledby", "mxso-t");
    d.innerHTML = '<div class="bkin" style="text-align:center"><button class="x" type="button" aria-label="Close">×</button>'
      + '<h2 id="mxso-t">Start the free CISA course</h2><p>Sign in with Google to save your progress and get your free books without typing your details.</p>'
      + '<p><button type="button" class="btn primary mxso-g">Continue with Google</button></p>'
      + '<p><a class="mxso-skip" href="' + esc(href) + '">Start without signing in →</a></p><p class="cmsg mxso-m" role="alert"></p></div>';
    document.body.appendChild(d);
    d.showModal();
    d.querySelector(".x").onclick = function () { d.close(); };
    d.addEventListener("close", function () { d.remove(); });
    d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
    d.querySelector(".mxso-g").onclick = function () {
      var b = this; b.disabled = true;
      fb().then(function (a) { var p = new window.firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); return a.signInWithPopup(p); })
        .then(function (r) { save(r.user); location.href = href; }, function (err) {
          b.disabled = false;
          if (err && !/popup-closed|cancelled-popup/.test(err.code || "")) d.querySelector(".mxso-m").textContent = "Google sign-in didn't work. You can start without signing in.";
        });
    };
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="/lessons/"]');
    if (!a || !(a.classList.contains("navcta") || /start the course/i.test(a.textContent))) return;
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || get("mx:gsigned") === 1) return;
    try { if (sessionStorage.getItem("mx:cisaOffer")) return; sessionStorage.setItem("mx:cisaOffer", "1"); } catch (x) { return; }
    e.preventDefault();
    offer(a.href);
  }, true);

  window.mxCisaWho = function () {
    var li = document.getElementById("navwho");
    if (!li) return;
    var me = get("mx:gsigned") === 1 ? get("mx:cisaMe") : null;
    document.querySelectorAll(".guest-only").forEach(function (el) { el.hidden = !!me; });
    if (!me || !me.email) { li.hidden = true; li.innerHTML = ""; return; }
    var l = get("mx:cisaLast"), name = (me.name || me.email).split(" ")[0];
    li.className = "dd navwho";
    li.hidden = false;
    li.innerHTML = '<a href="' + esc(l && l.u !== location.pathname ? l.u : "/lessons/") + '" title="Signed in"><span class="who-dot" aria-hidden="true"></span>'
      + esc(name) + '<span class="sr"> (signed in)</span></a><ul>'
      + '<li class="who-mail"><span>Signed in as<small>' + esc(me.email) + "</small></span></li>"
      + (l && l.u !== location.pathname ? '<li><a href="' + esc(l.u) + '"><b>Continue:</b> ' + esc(l.t) + "</a></li>" : "")
      + '<li><a href="/lessons/">Course outline</a></li>'
      + '<li class="who-sep"><a href="/#book">My study guide (PDF)</a></li><li><a href="/#mock">My mock exam (PDF)</a></li>'
      + '<li><a href="/#get-cheat-sheet">My cheat sheet (PDF)</a></li>'
      + '<li class="who-sep"><a href="#" class="who-out">Sign out</a></li></ul>';
    li.querySelector(".who-out").addEventListener("click", signOut);
  };
  window.mxCisaWho();
  stored().then(function (u) {
    if (u) { var me = get("mx:cisaMe"); if (get("mx:gsigned") !== 1 || !me || me.email !== u.email) save(u); return; }
    if (get("mx:gsigned") === 1) { try { localStorage.removeItem("mx:gsigned"); localStorage.removeItem("mx:cisaMe"); } catch (e) { } window.mxCisaWho(); }   // session ended elsewhere
    oneTap();
  });
})();
