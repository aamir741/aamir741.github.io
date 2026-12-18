// cisa.mirakx.com: the signed-in reader's name badge (same look as ca.mirakx.com) and "continue where you left off".
// book.js stores the Google reader in mx:cisaMe; no sign-in code loads until Sign out is pressed.
(function () {
  var CONF = { apiKey: "AIzaSyAA-ddrw3baU8EGPIZgSay0gOFqQi1ScOs", authDomain: location.hostname === "cisa.mirakx.com" ? "cisa.mirakx.com" : "mirakx-35901.firebaseapp.com", projectId: "mirakx-35901" };
  var SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
  function esc(s) { return String(s || "").replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function script(src) { return new Promise(function (ok, fail) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); }); }

  // remember the last lesson opened, for "Continue"
  if (/^\/lessons\/[^/]+\/$/.test(location.pathname)) {
    var h1 = document.querySelector("h1");
    try { localStorage.setItem("mx:cisaLast", JSON.stringify({ u: location.pathname, t: ((h1 && h1.textContent) || "Lesson").replace(/^CISA /, "") })); } catch (e) { }
  }

  function signOut(e) {
    e.preventDefault();
    var done = function () {
      try { ["mx:cisaMe", "mx:gsigned"].forEach(function (k) { localStorage.removeItem(k); }); } catch (x) { }
      location.reload();
    };
    var boot = window.firebase && window.firebase.auth ? Promise.resolve()
      : script(SDK + "firebase-app-compat.js").then(function () { return script(SDK + "firebase-auth-compat.js"); });
    boot.then(function () {
      if (!window.firebase.apps.length) window.firebase.initializeApp(CONF);
      return window.firebase.auth().signOut();
    }).then(done, done);
  }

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
})();
