// ca.mirakx.com navigation: the paper bar on every paper page; for a signed-in student their name menu (Continue, My papers,
// My progress, tour, Sign out), the welcome-back panel on the home page and the welcome tour.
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
  var PATH = location.pathname, HERE = (PATH.match(/^\/((?:prc|caf)\d)\//) || [])[1];
  function signedIn() { var me = get("caf3:student"); return me && me.google && get("mx:signed") !== 0 ? me : null; }

  // Signed in: show the student's own level only (PRC or CAF, both if they study both), their papers first, no teacher or sign-up links.
  function scope(signed) {
    var papers = signed ? (get("mx:papers") || []).filter(function (k) { return NAMES[k]; }) : [];
    var lv = {}; papers.forEach(function (k) { lv[k.slice(0, 3)] = 1; });
    var one = Object.keys(lv).length === 1;
    document.querySelectorAll("[data-level]").forEach(function (el) { el.hidden = one && !lv[el.getAttribute("data-level")]; });
    document.querySelectorAll(".guest-only").forEach(function (el) { el.hidden = !!signed; });
    return papers.sort();
  }

  // ---------------------------------------------------------------- paper bar: the same tabs on every page of a paper
  function tabs(k) {
    var b = "/" + k + "/", t = [["", "Overview"], ["#chapters", "Chapters"], ["mock/", "Mock exam"], ["daily/", "Daily challenge"], ["progress/", "My progress"], ["exam/", "Exam guide"]];
    if (k.slice(0, 3) === "caf") t.push(["past-papers/", "Past papers"]);
    if (k === "prc2") t.push(["formulas/", "Formulas"], ["tables/", "Tables"]);
    t.push(["#study-guide", "Free notes"]);
    return t.map(function (x) { return { href: b + x[0], label: x[1], key: x[0] }; });
  }
  function paperBar() {
    var nav = document.querySelector("nav.top");
    if (!HERE || !nav || document.getElementById("pbar")) return;
    var rest = PATH.slice(HERE.length + 2), sub = rest.split("/")[0] + (rest ? "/" : "");
    var cur = !rest ? "" : sub === "notes/" ? "#study-guide" : /^(mock|daily|progress|exam|past-papers|formulas|tables)\/$/.test(sub) ? sub : "#chapters";   // chapter pages count as Chapters
    var bar = document.createElement("div");
    bar.id = "pbar"; bar.className = "pbar";
    bar.innerHTML = '<div class="wrap"><button type="button" class="pbar-dd" id="pbar-paper" aria-expanded="false">' + NAMES[HERE] + '</button><nav aria-label="' + NAMES[HERE] + ' sections">' + tabs(HERE).map(function (x) {
      var id = x.key.replace(/[^a-z]/g, "") || "overview";
      return '<a id="pbar-' + id + '" href="' + x.href + '"' + (id === "chapters" ? ' class="pbar-dd" aria-expanded="false"' : "") + (x.key === cur ? ' aria-current="page"' : "") + ">" + x.label + "</a>";
    }).join("") + '</nav></div><div class="pbar-menu" id="pbar-menu" hidden></div>';
    nav.parentNode.insertBefore(bar, nav.nextSibling);
    var fit = function () { bar.style.top = nav.offsetHeight + "px"; };
    fit(); window.addEventListener("resize", fit);
    var on = bar.querySelector("[aria-current]"); if (on && on.scrollIntoView) bar.querySelector("nav").scrollLeft = on.offsetLeft - 40;
    menus(bar, sub, cur);
  }

  // Paper name opens the other papers of this level (same section); Chapters opens this paper's chapter list.
  var chapList = null;
  function chapters() {   // read from the paper's own page: this one, or fetched once
    if (chapList) return Promise.resolve(chapList);
    var read = function (doc) { return chapList = [].map.call(doc.querySelectorAll("#chapters ~ * a.c3-ch, #chapters ~ a.c3-ch"), function (a) {
      var n = a.querySelector(".no"), h = a.querySelector("h3");
      return { u: a.getAttribute("href"), n: n ? n.textContent : "", t: h ? h.textContent : a.textContent };
    }); };
    if (document.getElementById("chapters")) return Promise.resolve(read(document));
    return fetch("/" + HERE + "/").then(function (r) { return r.text(); }).then(function (h) { return read(new DOMParser().parseFromString(h, "text/html")); });
  }
  function menus(bar, sub, cur) {
    var box = bar.querySelector("#pbar-menu"), open = null;
    var shut = function () { box.hidden = true; if (open) open.setAttribute("aria-expanded", "false"); open = null; };
    var show = function (btn, html) {
      box.innerHTML = html; box.hidden = false; open = btn; btn.setAttribute("aria-expanded", "true");
      var r = btn.getBoundingClientRect(), w = bar.getBoundingClientRect();
      box.style.left = Math.max(8, Math.min(r.left - w.left, w.width - box.offsetWidth - 8)) + "px";
    };
    var keep = /^(mock|daily|progress|exam|formulas|tables|past-papers)\/$/.test(sub) ? sub : "";
    bar.querySelector("#pbar-paper").onclick = function () {
      if (open === this) return shut();
      var lvl = HERE.slice(0, 3), own = (signedIn() && get("mx:papers")) || [];
      show(this, '<p class="pbar-mh">Switch paper</p>' + Object.keys(NAMES).filter(function (k) { return k.slice(0, 3) === lvl; }).map(function (k) {
        var to = keep === "past-papers/" && lvl !== "caf" || /^(formulas|tables)\/$/.test(keep) && k !== "prc2" ? "" : keep;
        return '<a href="/' + k + "/" + to + '"' + (k === HERE ? ' aria-current="page"' : "") + ">" + NAMES[k] + (own.indexOf(k) > -1 ? ' <i>My paper</i>' : "") + "</a>";
      }).join(""));
    };
    var ch = bar.querySelector("#pbar-chapters");
    ch.onclick = function (e) {
      e.preventDefault();
      if (open === this) return shut();
      var btn = this;
      show(btn, '<p class="pbar-mh">Loading chapters…</p>');
      chapters().then(function (list) {
        if (open !== btn) return;
        show(btn, '<p class="pbar-mh">' + NAMES[HERE] + ' chapters</p><div class="pbar-chs">' + list.map(function (c) {
          return '<a href="' + esc(c.u) + '"' + (c.u === PATH ? ' aria-current="page"' : "") + "><span>" + esc(c.n.replace(/chapter/i, "Ch")) + "</span>" + esc(c.t) + "</a>";
        }).join("") + '</div><a class="pbar-all" href="/' + HERE + '/#chapters">See all chapters on the overview page</a>');
      }, function () { location.href = ch.href; });
    };
    document.addEventListener("click", function (e) { if (open && !box.contains(e.target) && e.target !== open) shut(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") shut(); });
    bar.querySelector("nav").addEventListener("scroll", shut);
  }

  // ---------------------------------------------------------------- continue where you left off
  function remember() {
    if (!HERE || !signedIn()) return;
    var rest = PATH.slice(HERE.length + 2);
    if (!rest || /^(exam|past-papers|formulas|tables|privacy|notes)\//.test(rest)) return;   // only places where you study
    var h1 = document.querySelector("h1"), t = rest.indexOf("mock/") === 0 ? "Mock exam" : rest.indexOf("daily/") === 0 ? "Daily challenge"
      : rest.indexOf("progress/") === 0 ? "My progress" : ((h1 && h1.textContent) || "").replace(/ MCQs:.*$/, "") || "Practice";
    try { localStorage.setItem("mx:last", JSON.stringify({ u: PATH, t: NAMES[HERE] + " " + t })); } catch (e) { }
  }
  function last() { var l = get("mx:last"); return l && l.u && l.u !== PATH ? l : null; }

  // ---------------------------------------------------------------- welcome back panel on the portal home
  function home(me, papers) {
    var box = document.getElementById("mxhome");
    if (!box) return;
    if (!me) { box.hidden = true; return; }
    var l = last(), first = (me.name || "").split(" ")[0] || "there";
    var list = papers.length ? papers : [];
    box.className = "mxhome"; box.hidden = false;
    box.innerHTML = '<div class="mxh-top"><div><span class="eyebrow">My learning</span><h2>Welcome back, ' + esc(first) + "</h2>"
      + (list.length ? "<p>Pick up where you left off, or open one of your papers.</p>" : "<p>Choose your paper below to start. Your papers will then appear here.</p>") + "</div>"
      + (l ? '<a class="btn primary" href="' + esc(l.u) + '">Continue: ' + esc(l.t) + " →</a>" : "") + "</div>"
      + (list.length ? '<div class="mxh-cards">' + list.map(function (k) {
        return '<div class="mxh-card"><h3><a href="/' + k + '/">' + NAMES[k] + "</a></h3><p>"
          + [["#chapters", "Practise"], ["mock/", "Mock exam"], ["daily/", "Daily"], ["progress/", "Progress"], ["#study-guide", "Notes"]].map(function (x) {
            return '<a href="/' + k + "/" + x[0] + '">' + x[1] + "</a>"; }).join("") + "</p></div>";
      }).join("") + "</div>" : "")
      + '<p class="mxh-tour"><a href="#" class="who-tour">New here? Take the 2-minute tour</a></p>';
    box.querySelector(".who-tour").addEventListener("click", function (e) { e.preventDefault(); tour(first, list); });
  }

  window.mxNavWho = function () {
    var li = document.getElementById("navwho");
    if (!li) return;
    var me = signedIn(), papers = scope(!!me);
    home(me, papers);
    if (!me) { li.hidden = true; li.innerHTML = ""; return; }
    var name = (me.name || me.email || "Student").split(" ")[0], l = last();
    li.className = "dd navwho";
    li.hidden = false;
    li.innerHTML = '<a href="' + (HERE ? "/" + HERE + "/progress/" : papers.length ? "/" + papers[0] + "/" : "/#papers") + '" title="Signed in"><span class="who-dot" aria-hidden="true"></span>'
      + esc(name) + '<span class="sr"> (signed in)</span></a><ul>'
      + '<li class="who-mail"><span>Signed in as<small>' + esc(me.email) + '</small></span></li>'
      + (l ? '<li><a href="' + esc(l.u) + '"><b>Continue:</b> ' + esc(l.t) + "</a></li>" : "")
      + papers.map(function (k) { return '<li><a href="/' + k + '/">My ' + NAMES[k] + "</a></li>"; }).join("")
      + (HERE ? '<li><a href="/' + HERE + '/progress/">My progress</a></li>' : "")
      + '<li><a href="#" class="who-tour">Take the tour</a></li><li><a href="#" class="who-out">Sign out</a></li></ul>';
    li.querySelector(".who-out").addEventListener("click", signOut);
    li.querySelector(".who-tour").addEventListener("click", function (e) { e.preventDefault(); tour(name, papers); });
    var seen = null; try { seen = localStorage.getItem("mx:tour"); } catch (e) { }
    if (!seen) setTimeout(function () { tour(name, papers); }, 900);   // first visit after signing in
  };

  // ---------------------------------------------------------------- welcome tour
  // Shown once after sign-in, replayed from the name menu or the home panel. Points at the real menu item when it is on
  // screen (desktop); on phones, where the menu is folded, the same explanation shows as a centred card.
  // Every feature named here exists on the portal (checked against caf3.js and functions/config.js, Dec 2026).
  function tour(name, papers) {
    if (document.querySelector(".mxtour")) return;
    if (document.querySelector("dialog[open]")) { setTimeout(function () { tour(name, papers); }, 2000); return; }
    try { localStorage.setItem("mx:tour", "1"); } catch (e) { }
    var lv = {}; papers.forEach(function (k) { lv[k.slice(0, 3)] = 1; });
    if (HERE) lv[HERE.slice(0, 3)] = 1;
    var caf = !!lv.caf, prc = !!lv.prc || !caf, mine = HERE || papers[0], l = last();
    var ul = function (a) { return "<ul>" + a.filter(Boolean).map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>"; };
    var ol = function (a) { return "<ol>" + a.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ol>"; };
    var bar = function (id) { return document.getElementById("pbar-" + id); };
    var lvl = document.querySelector("nav.top li.dd[data-level]:not([hidden])>a");
    var steps = [
      { t: "Welcome, " + esc(name) + "!", b: "<p>Everything on MirakX CA is <b>free</b>, and your one Google sign-in works on every PRC and CAF paper.</p>"
        + "<p>This short tour shows every feature you get and how to use it. Use <b>Next</b> or the arrow keys; you can replay it any time from your name at the top.</p>" },
      { el: "#navwho>a", t: "Your account", b: "<p>The green badge means you are signed in. Tap your name for:</p>"
        + ul(["<b>Continue</b>: back to the last chapter or mock you were on", "<b>My papers</b>: straight to the papers you study",
              "<b>My progress</b>: your readiness score and results", "<b>Take the tour</b> and <b>Sign out</b>"]) },
      { el: bar("overview") || lvl, t: "Inside every paper", b: "<p>Each paper has the same menu across the top, so you always know where you are:</p>"
        + ul(["<b>Overview</b> and <b>Chapters</b>: every chapter of the ICAP syllabus", "<b>Mock exam</b>: build your own paper", "<b>Daily challenge</b>: fresh questions every day",
              "<b>My progress</b>: readiness score and mistakes", "<b>Exam guide</b>: the exam pattern and marks", caf ? "<b>Past papers</b>: what ICAP has asked before" : "",
              "<b>Free notes</b>: the revision notes PDF"]) },
      { el: bar("chapters"), t: "Practise by chapter", b: "<p>Open any chapter and choose how to practise:</p>"
        + ul(["<b>Learn mode</b>: the answer and explanation after every question. Best for first reading.",
              "<b>Test mode</b>: timed at 90 seconds a question, exam style, with results and review at the end.",
              "Every explanation says why the right answer is right <i>and</i> why each wrong option is wrong.",
              "Still stuck? Tap <b>Explain this to me (AI)</b> for a fresh explanation (3 a day).",
              "After a set, <b>Retry my wrong answers</b>. New sets give you questions you haven't seen first."]) },
      caf ? { el: bar("chapters"), t: "Drills: computations marked line by line", b: ul(["Many CAF chapters have drills under the MCQs: computations, journals and workings.",
              "Type your figures and each line is marked, like an ICAP marker would.",
              "<b>Follow-through</b>: if one early figure is wrong, later lines built correctly on your own figure still score, so one slip isn't punished twice.",
              "The full worked solution opens after you check."]) } : null,
      { el: bar("mock"), t: "Build your own mock exam", b: ol(["Tick the chapters you want (any mix, or Select all).",
              "Choose <b>Full mock</b> in the ICAP pattern (4 or more chapters gives the full paper and full time) or <b>MCQ-only</b> with your own number of questions (15, 20, 30, 50 or custom).",
              "Tap <b>Generate my mock paper</b>. Every paper is new: questions are drawn at random and ones you've already had come last."])
        + "<p>You can build up to 3 mock papers a day. Your recent papers are listed so you can come back to them.</p>" },
      caf ? { el: bar("mock"), t: "How AI marking works", b: ol(["Answer <b>Question 1</b> (MCQs) online. It is timed and marked the moment you submit.",
              "Download the written questions as a PDF and answer them <b>on paper</b>, with full workings (W1, W2…), as in the real exam.",
              "Write only your <b>paper code</b> on the sheets, not your name.",
              "Take a clear photo of each page in order (or scan one PDF) and upload it on the mock page.",
              "The AI marks every part against the marking scheme and gives <b>marks and feedback for each part</b>, an overall comment and your <b>mock total</b>."])
        + "<p>Up to 2 papers a day. The model answers open only after you have written your answers, so you can't peek before you try. You can also mark yourself with the model answers.</p>" }
        : { el: bar("mock"), t: "How your mock is marked", b: "<p>PRC exams are fully objective, so your mock is marked the moment you submit: your score, the time you took and a review of every question with its explanation.</p>" },
      { t: "Your score and what it means", b: "<p>After every practice set and mock you get a score ring and advice for your band:</p>"
        + ul(["<b>80% or more · Excellent</b>: you know this material well.", "<b>60–79% · Good</b>: review the misses and try again.",
              "<b>50–59% · Borderline</b>: re-read the chapter summary, then retry your wrong answers.", "<b>Below 50% · Needs revision</b>: start with the notes, then practise in Learn mode."])
        + "<p>Then review every question: your answer, the right answer and why.</p>" },
      { el: bar("progress"), t: "My progress: am I exam-ready?", b: ul(["A <b>readiness score out of 100</b>, weighted by the ICAP syllabus, built from all your practice and marked mocks.",
              "Bands: <b>Exam-ready</b> (75+), <b>Nearly there</b> (60+), <b>Building up</b> (40+), <b>Early days</b>.",
              "Your result for every chapter and <b>the chapters to work on next</b>.",
              "<b>My mistakes</b>: every question you got wrong, saved so you can practise them again.",
              "If your teacher assigns you a mock, it appears here."])
        + "<p>A chapter only counts fully after about 20 questions, so a few lucky answers can't make you look ready.</p>" },
      { el: bar("daily"), t: "Daily challenge", b: ul(["A fresh 10-question challenge every day for your paper.", "Keep your <b>streak</b> going (it shows your current and best).",
              "Share your score with friends on WhatsApp."]) },
      { el: bar("studyguide") || "nav.top li.dd>a[href='/notes/']", t: "Free study material", b: ul(["<b>Quick Revision Notes (PDF)</b> for each paper" + (lv.caf ? " (CAF-3: a full study guide)" : "") + ": rules in plain words, worked examples, exam layouts and exam traps. Emailed to you as a download link.",
              "<b>Exam guide</b>: the paper pattern, marks and time for each question.",
              caf ? "<b>Past papers</b>: ICAP's recent papers analysed topic by topic, so you know where the marks are." : "",
              caf ? "CAF-2 has links to the official tax laws." : "", prc ? "PRC-2 has a formula sheet and statistical tables." : "",
              "All study tools for every paper are also under <b>Study tools</b> in the top menu."]) },
      { t: "Free full access", b: "<p>Your first <b>100 MCQs and 1 mock paper</b> open straight away.</p>"
        + "<p>To keep going with every MCQ, more mock papers" + (caf ? ", AI marking" : "") + " and your readiness score, send a <b>free access request</b> from any practice page. We review requests and email you as soon as yours is approved. It costs nothing.</p>" },
      { t: "A simple weekly plan", b: ol(["Read the chapter in the <b>free notes</b>.", "Do the chapter MCQs in <b>Learn mode</b>" + (caf ? ", then the <b>drills</b>" : "") + ".",
              "Retake it in <b>Test mode</b> until you score 70% or more.", "Do the <b>daily challenge</b> every day.",
              "Once a week, sit a <b>mock</b> under exam time" + (caf ? " and upload your written answers for AI marking" : "") + ".",
              "Check <b>My progress</b> and practise <b>My mistakes</b>."])
        + (l ? '<p><a class="btn primary" href="' + esc(l.u) + '">Continue: ' + esc(l.t) + " →</a></p>"
          : mine ? '<p><a class="btn primary" href="/' + mine + '/#chapters">Start ' + NAMES[mine] + " practice →</a></p>" : '<p><a class="btn primary" href="/#papers">Choose your paper →</a></p>') }
    ].filter(Boolean);
    var box = document.createElement("div"), ring = document.createElement("div"), i = 0;
    box.className = "mxtour"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "false"); box.setAttribute("aria-labelledby", "mxtour-t");
    ring.className = "mxtour-ring";
    document.body.appendChild(ring); document.body.appendChild(box);
    function end() { box.remove(); ring.remove(); document.removeEventListener("keydown", key); window.removeEventListener("resize", draw); }
    function key(e) { if (e.key === "Escape") end(); if (e.key === "ArrowRight" && i < steps.length - 1) { i++; draw(); } if (e.key === "ArrowLeft" && i) { i--; draw(); } }
    function draw() {
      var st = steps[i], el = typeof st.el === "string" ? document.querySelector(st.el) : st.el, r = el && el.getBoundingClientRect();
      var on = r && r.width > 0 && r.height > 0 && innerWidth > 700;
      box.innerHTML = '<button class="mxtour-x" aria-label="Close tour">×</button><small>Step ' + (i + 1) + " of " + steps.length + '</small><h3 id="mxtour-t">' + st.t + "</h3>" + st.b
        + '<div class="mxtour-bar"><i style="width:' + Math.round(100 * (i + 1) / steps.length) + '%"></i></div>'
        + '<div class="mxtour-nav">' + (i ? '<button class="mxtour-back">Back</button>' : '<button class="mxtour-skip">Skip tour</button>')
        + '<button class="mxtour-next">' + (i < steps.length - 1 ? "Next" : "Finish") + "</button></div>";
      box.querySelector(".mxtour-x").onclick = end;
      (box.querySelector(".mxtour-skip") || {}).onclick = end;
      (box.querySelector(".mxtour-back") || {}).onclick = function () { i--; draw(); };
      box.querySelector(".mxtour-next").onclick = function () { if (i < steps.length - 1) { i++; draw(); } else end(); };
      ring.hidden = false;
      if (on) {
        ring.style.cssText = "top:" + (r.top - 6) + "px;left:" + (r.left - 6) + "px;width:" + (r.width + 12) + "px;height:" + (r.height + 12) + "px";
        box.className = "mxtour at";
        var w = Math.min(420, innerWidth - 24);
        box.style.cssText = "top:" + (r.bottom + 14) + "px;left:" + Math.max(12, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 12)) + "px;width:" + w + "px";
      } else { box.className = "mxtour mid"; box.style.cssText = ""; ring.style.cssText = "inset:0;border-radius:0;box-shadow:none;background:rgba(0,20,60,.45)"; }
      box.querySelector(".mxtour-next").focus();
    }
    document.addEventListener("keydown", key); window.addEventListener("resize", draw);
    draw();
  }

  paperBar();
  remember();
  window.mxNavWho();
})();
