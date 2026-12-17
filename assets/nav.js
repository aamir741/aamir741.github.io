// ca.mirakx.com menu: a signed-in student sees their name, with My progress and Sign out.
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
      try { localStorage.removeItem("caf3:student"); localStorage.setItem("mx:signed", "0"); } catch (x) { }
      location.reload();
    };
    var boot = window.firebase && window.firebase.auth ? Promise.resolve()
      : script(SDK + "firebase-app-compat.js").then(function () { return script(SDK + "firebase-auth-compat.js"); });
    boot.then(function () {
      if (!window.firebase.apps.length) window.firebase.initializeApp(CONF);
      return window.firebase.auth().signOut();
    }).then(done, done);
  }

  window.mxNavWho = function () {
    var li = document.getElementById("navwho");
    if (!li) return;
    var me = get("caf3:student");
    if (!me || !me.google || get("mx:signed") === 0) { li.hidden = true; li.innerHTML = ""; return; }
    var paper = (location.pathname.match(/^\/((?:prc|caf)\d)\//) || [])[1];
    var name = (me.name || me.email || "Student").split(" ")[0];
    li.className = "dd navwho";
    li.hidden = false;
    li.innerHTML = '<a href="' + (paper ? "/" + paper + "/progress/" : "/#papers") + '" title="Signed in"><span class="who-dot" aria-hidden="true"></span>'
      + esc(name) + '<span class="sr"> (signed in)</span></a><ul>'
      + '<li class="who-mail"><span>Signed in as<small>' + esc(me.email) + '</small></span></li>'
      + (paper ? '<li><a href="/' + paper + '/progress/">My progress</a></li>' : "")
      + '<li><a href="/mocks/">Mock exams</a></li><li><a href="#" class="who-out">Sign out</a></li></ul>';
    li.querySelector(".who-out").addEventListener("click", signOut);
  };
  window.mxNavWho();
})();
