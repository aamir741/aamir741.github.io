// ca.mirakx.com menu: a signed-in student sees their name, their papers, My progress and Sign out.
// Reads what caf3.js / book.js keep in localStorage, so no sign-in code loads until Sign out is pressed.
// Teachers sign in only on the admin page (mirakx.com/admin), never here.
(function () {
  var CONF = { apiKey: "AIzaSyAA-ddrw3baU8EGPIZgSay0gOFqQi1ScOs", authDomain: "mirakx-35901.firebaseapp.com", projectId: "mirakx-35901" };
  var SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
  function esc(s) { return String(s || "").replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function script(src) { return new Promise(function (ok, fail) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); }); }

  function signOut(e) {
    e.preventDefault();
    var done = function () {
      try { localStorage.removeItem("caf3:student"); localStorage.removeItem("mx:papers"); localStorage.setItem("mx:signed", "0"); } catch (x) { }
      location.reload();
    };
    var boot = window.firebase && window.firebase.auth ? Promise.resolve()
      : script(SDK + "firebase-app-compat.js").then(function () { return script(SDK + "firebase-auth-compat.js"); });
    boot.then(function () {
      if (!window.firebase.apps.length) window.firebase.initializeApp(CONF);
      return window.firebase.auth().signOut();
    }).then(done, done);
  }

  var NAMES = { prc1: "PRC-1", prc2: "PRC-2", prc3: "PRC-3", caf1: "CAF-1", caf2: "CAF-2", caf3: "CAF-3", caf4: "CAF-4", caf5: "CAF-5", caf6: "CAF-6", caf7: "CAF-7", caf8: "CAF-8" };
  // Signed in: show the student's own level only (PRC or CAF, both if they study both), their papers first, no teacher or sign-up links.
  function scope(signed) {
    var papers = signed ? (get("mx:papers") || []).filter(function (k) { return NAMES[k]; }) : [];
    var lv = {}; papers.forEach(function (k) { lv[k.slice(0, 3)] = 1; });
    var one = Object.keys(lv).length === 1;
    document.querySelectorAll("[data-level]").forEach(function (el) { el.hidden = one && !lv[el.getAttribute("data-level")]; });
    document.querySelectorAll(".guest-only").forEach(function (el) { el.hidden = !!signed; });
    return papers.sort();
  }

  window.mxNavWho = function () {
    var li = document.getElementById("navwho");
    if (!li) return;
    var me = get("caf3:student"), signed = !!(me && me.google && get("mx:signed") !== 0);
    var papers = scope(signed);
    if (!signed) { li.hidden = true; li.innerHTML = ""; return; }
    var paper = (location.pathname.match(/^\/((?:prc|caf)\d)\//) || [])[1];
    var name = (me.name || me.email || "Student").split(" ")[0];
    li.className = "dd navwho";
    li.hidden = false;
    li.innerHTML = '<a href="' + (paper ? "/" + paper + "/progress/" : papers.length ? "/" + papers[0] + "/" : "/#papers") + '" title="Signed in"><span class="who-dot" aria-hidden="true"></span>'
      + esc(name) + '<span class="sr"> (signed in)</span></a><ul>'
      + '<li class="who-mail"><span>Signed in as<small>' + esc(me.email) + '</small></span></li>'
      + papers.map(function (k) { return '<li><a href="/' + k + '/">My ' + NAMES[k] + "</a></li>"; }).join("")
      + (paper ? '<li><a href="/' + paper + '/progress/">My progress</a></li>' : "")
      + '<li><a href="#" class="who-out">Sign out</a></li></ul>';
    li.querySelector(".who-out").addEventListener("click", signOut);
  };
  window.mxNavWho();
})();
