/* CAF-3 DSR Exam Prep tools on mirakx.com/learn/icap/caf3/
   - #quiz     : chapter practice (data-ch, data-total, data-title)
   - #mock     : mock exam builder (chapter list in <script id="chapters" type="application/json">)
   - #progress : readiness score (full access)
   The question bank is not on the website: the Google Apps Script web app in data-endpoint serves questions and mock papers
   to students signed in with Google, and enforces the free allowance (100 MCQs and 1 mock paper) until full access is
   approved. Details and every finished attempt are posted there too. Best scores and recent mock papers are kept in this browser. */
(function () {
  "use strict";
  var LETTERS = "ABCDEF", SEC_PER_Q = 90;
  // Per-subject settings from the page's data-cfg (JSON); the defaults are CAF-3 DSR.
  var TABLES = "", REG_OPT = false, VIDEO = "", BASE = "/learn/icap/caf3/", NAME = "CAF-3 DSR", KP = "caf3:", NCH = 17, PATTERN = null, SBL = "Written", FS_CHS = [10], FS_NAME = "financial-statement", HARD = false, PAPER_TITLE = "CAF-3 Data, Systems and Risks", AUTHOR = "Muhammad Aamir";   // CAF-3 is the owner's own course; other papers set author ""

  // ---------------------------------------------------------------- helpers
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function clock(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
  function track(name, params) { if (window.gtag) window.gtag("event", name, params); }
  function load(key, dflt) { try { return JSON.parse(localStorage.getItem(key)) || dflt; } catch (e) { return dflt; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { } }
  function on(root, sel, fn) { var el = root.querySelector(sel); if (el) el.onclick = fn; }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  function pageUrl() { return location.href.split("#")[0]; }

  // Prepare a bank question for display: options shuffled so the answer position tells nothing.
  // "Select all that apply" questions have a list of answers; the student must pick exactly those (all or nothing).
  function prep(q) {
    var order = shuffle(q.options.map(function (o, i) { return i; })), multi = Array.isArray(q.answer);
    return { id: q.id, q: q.q, explain: q.explain, opts: order.map(function (i) { return q.options[i]; }), multi: multi,
      order: order, answer: multi ? q.answer.map(function (a) { return order.indexOf(a); }).sort() : order.indexOf(q.answer), chosen: multi ? [] : null,
      table: q.table, figure: q.figure, figureAlt: q.figureAlt, marks: q.marks, part: q.part };
  }
  // A question's data table and diagram, shown under its stem.
  function extras(q) {
    return (q.table ? table(q.table) : "") +
      (q.figure ? '<img class="qz-fig" src="' + esc(q.figure) + '" alt="' + esc(q.figureAlt || "Diagram for this question") + '" loading="lazy">' : "");
  }
  // "Which TWO…" items have exactly two answers; other multi-answer items are "select all that apply".
  function multiNote(q) { return q.answer.length === 2 ? "Select TWO" : "Select all that apply"; }
  function marksTag(q) { return q.marks ? ' <span class="qz-marks">(' + q.marks + " marks)</span>" : ""; }
  function isRight(x) {
    return x.multi ? x.chosen.length === x.answer.length && x.answer.every(function (a) { return x.chosen.indexOf(a) >= 0; }) : x.chosen === x.answer;
  }
  function has(x) { return x.multi ? x.chosen.length > 0 : x.chosen != null; }
  function optText(x, v) { return [].concat(v).map(function (i) { return LETTERS[i] + ". " + x.opts[i]; }).join("; "); }

  // The student's choice in the ORIGINAL option numbering (what the server and the AI use); null if blank.
  function orig(x) {
    if (x.multi) return x.chosen.length ? x.chosen.map(function (i) { return x.order[i]; }).sort() : null;
    return x.chosen == null ? null : x.order[x.chosen];
  }
  // MCQ part of a recordAttempt: per-chapter score plus which questions were wrong (or blank) and right.
  function mcqDetail(qs) {
    return { mcq: chapterStats(qs), wrong: qs.filter(function (x) { return !isRight(x); }).map(function (x) { return x.id; }),
      right: qs.filter(isRight).map(function (x) { return x.id; }) };
  }
  // "Explain this to me (AI)": 3 a day; once the cap is hit every button is switched off.
  var aiOff = false;
  function aiBtn(x) {
    return ready() && x.id ? '<div class="qz-aiwrap"><button type="button" class="btn outline qz-ai" data-id="' + esc(x.id) + '"' + (aiOff ? " disabled" : "") +
      '>Explain this to me (AI)</button><div class="qz-aibox"></div></div>' : "";
  }
  function wireExplain(root, qs) {
    root.querySelectorAll(".qz-ai").forEach(function (b) {
      b.onclick = function () {
        var x = qs.filter(function (y) { return y.id === b.dataset.id; })[0], box = b.parentNode.querySelector(".qz-aibox");
        if (!x) return;
        b.disabled = true;
        box.innerHTML = '<p class="mk-spin">Thinking…</p><div class="qz-aig"></div>';
        api(box.querySelector(".qz-aig"), { action: "explain", id: x.id, chosen: orig(x) }, "Sign in with Google to use the AI explanation.").then(function (d) {
          b.hidden = true;
          box.innerHTML = '<div class="qz-aitext">' + esc(d.text) + '</div><p class="qz-note qz-aimuted">AI explanation · ' + d.left + " left today · always check with your notes</p>";
        }, function (e) {
          box.innerHTML = '<p class="qz-err">' + esc(e.message) + "</p>";
          if (e.code === "explain-limit") { aiOff = true; document.querySelectorAll(".qz-ai").forEach(function (o) { o.disabled = true; }); }
          else b.disabled = false;
        });
      };
    });
  }

  // Score per chapter from a set of answered MCQs (ids look like "c5-012"): {5: [correct, answered]}.
  function chapterStats(qs) {
    var out = {};
    qs.forEach(function (x) {
      var ch = +(/^[cp](\d+)-/.exec(x.id) || [])[1];
      if (!ch) return;
      out[ch] = out[ch] || [0, 0];
      out[ch][0] += isRight(x) ? 1 : 0;
      out[ch][1] += 1;
    });
    return out;
  }

  // ---------------------------------------------------------------- student details
  var SKEY = "caf3:student", ENDPOINT = "", GCLIENT = "", FBCONF = null, SUBJECT = "";
  var me = load(SKEY, null);
  function ready() { return !!(me && me.google); }   // registered with Google (older form-only registrations must sign in again)

  // ---------------------------------------------------------------- Firebase (sign-in, backend functions, uploads)
  var SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
  var fbBoot = null, user = null;

  function script(src) {
    return new Promise(function (ok, fail) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
  }
  // Loads the SDK once and resolves after Firebase has restored any earlier sign-in.
  function fb() {
    if (!fbBoot) fbBoot = script(SDK + "firebase-app-compat.js")
      .then(function () { return Promise.all(["auth", "functions", "storage"].map(function (m) { return script(SDK + "firebase-" + m + "-compat.js"); })); })
      .then(function () {
        if (!window.firebase.apps.length) window.firebase.initializeApp(FBCONF);   // book.js may have started it
        return new Promise(function (ok) {
          var first = true;
          window.firebase.auth().onAuthStateChanged(function (u) {
            user = u; save("mx:signed", u ? 1 : 0);   // nav.js shows the signed-in badge from this
            var w = document.getElementById("navwho"); if (w && window.mxNavWho) window.mxNavWho();
            if (first) { first = false; ok(); }
          });
        });
      });
    return fbBoot;
  }
  function who() { return user ? { email: user.email.toLowerCase(), name: user.displayName || "", sub: user.uid } : null; }
  function tokenValid() { return !!user; }

  // Fire-and-forget records (registration details, finished attempts).
  function send(payload) {
    if (!me || !FBCONF) return;
    fb().then(function () {
      if (!user) return;
      var fn = payload.type === "register" ? "saveProfile" : "recordAttempt";
      payload.subject = SUBJECT;
      payload.student = me;
      payload.page = location.pathname;
      window.firebase.app().functions("asia-south1").httpsCallable(fn)(payload).catch(function () { });
    });
  }

  // Answer-sheet photos/PDFs go to Storage first; the grading function reads them from there.
  function upload(code, files) {
    var u = who(), stamp = Date.now(), root = window.firebase.storage().ref("uploads/" + u.email + "/" + code + "-" + stamp);
    return Promise.all(files.map(function (f, i) {
      var ref = root.child("page-" + (i + 1) + (f.type === "application/pdf" ? ".pdf" : ".jpg"));
      return ref.putString(f.data, "base64", { contentType: f.type }).then(function () { return ref.fullPath; });
    }));
  }

  var CALLS = { status: "status", mcq: "mcq", mock: "mock", request: "request", me: "me", grade: "grade", daily: "daily", dailyDone: "dailyDone", dailyCheck: "dailyCheck", explain: "explain", mistakes: "mistakes", drills: "drills" };
  // Call a backend function (signed-in); errors carry .code ("auth", "limit", "daily", "blocked", "locked") like the old server.
  function call(payload) {
    var fn = CALLS[payload.action], data = {};
    Object.keys(payload).forEach(function (k) { if (k !== "action") data[k] = payload[k]; });
    data.subject = SUBJECT;
    data.student = me;
    data.page = location.pathname;
    var pre = Promise.resolve();
    if (fn === "grade") pre = upload(payload.paper.code, payload.files).then(function (paths) { data.code = payload.paper.code; data.files = paths; delete data.paper; });
    return pre.then(function () { return window.firebase.app().functions("asia-south1").httpsCallable(fn, { timeout: 300000 })(data); })
      .then(function (r) { var d = r.data; if (d.access) ACCESS = d.access;
        if (d.papers) { save("mx:papers", d.papers); if (window.mxNavWho) window.mxNavWho(); }
        return d; }, function (e) {
        var det = e.details || {}, err = new Error((e.message && e.message !== "internal" && e.message !== "INTERNAL") ? e.message : "Something went wrong. Please try again.");
        if (det.access) ACCESS = det.access;
        err.code = det.code || (e.code === "functions/unauthenticated" ? "auth" : "");
        throw err;
      });
  }

  // Signed-in request: shows the Google button in box when needed. After "status", asks once for the ICAP registration number.
  function api(box, payload, why) {
    return needGoogle(box, why || "Please sign in with Google to continue.").then(function () { return call(payload); })
      .then(function (d) { return d.needsIcapReg ? askIcap(box).then(function () { return d; }) : d; });
  }

  function askIcap(box) {
    return new Promise(function (ok) {
      box.innerHTML = '<form class="qz-card qz-reg" novalidate><h3>One more detail: your ICAP registration number</h3>' +
        '<p class="qz-note">We now record ICAP registration numbers for CAF students. You only need to add it once.</p>' +
        '<label class="qz-field"><span>ICAP registration number</span><input name="icap" maxlength="30" required value="' + esc((me && me.icapRegNo) || "") + '"></label>' +
        '<p class="qz-err" role="alert"></p><button type="submit" class="btn primary">Save and continue →</button></form>';
      var form = box.querySelector("form");
      form.onsubmit = function (e) {
        e.preventDefault();
        var v = form.elements.icap.value.trim();
        if (!/^[A-Za-z0-9\-\/ ]{3,30}$/.test(v)) { form.querySelector(".qz-err").textContent = "Please enter your ICAP registration number as shown on your ICAP documents."; return; }
        form.querySelector("button").disabled = true;
        window.firebase.app().functions("asia-south1").httpsCallable("saveProfile")({ student: { icapRegNo: v } }).then(function () {
          if (me) { me.icapRegNo = v; save(SKEY, me); }
          box.innerHTML = "";
          ok();
        }, function (er) { form.querySelector(".qz-err").textContent = er.message; form.querySelector("button").disabled = false; });
      };
    });
  }

  function waitBox(root, msg) {
    root.innerHTML = '<div class="qz-card"><p class="mk-spin">' + msg + '</p><div class="qz-wait"></div></div>';
    return root.querySelector(".qz-wait");
  }

  function failed(root, e, retry) {
    root.innerHTML = '<div class="qz-card"><p class="qz-err">' + esc(e.message) + "</p>" +
      (retry ? '<button type="button" class="btn outline qz-reload">Try again</button>' : "") + "</div>";
    on(root, ".qz-reload", retry);
  }

  // ---------------------------------------------------------------- Google sign-in (Firebase)
  // Draws a "Continue with Google" button into el; cb({email, name, sub}) runs after a successful sign-in.
  function googleButton(el, cb) {
    if (!FBCONF || !el) return;
    el.innerHTML = '<button type="button" class="btn primary g-signin"><svg viewBox="0 0 48 48" width="18" height="18" style="background:#fff;border-radius:50%;padding:2px">' +
      '<path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.7 17.7 9.5 24 9.5z"/>' +
      '<path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/>' +
      '<path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6z"/>' +
      '<path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>' +
      " Continue with Google</button>";
    el.querySelector("button").onclick = function () {
      var b = this;
      b.disabled = true;
      fb().then(function () {
        var p = new window.firebase.auth.GoogleAuthProvider();
        p.setCustomParameters({ prompt: "select_account" });
        return window.firebase.auth().signInWithPopup(p);
      }).then(function (r) { user = r.user; cb(who()); }, function (e) {
        b.disabled = false;
        if (e && e.code === "auth/popup-closed-by-user") return;
        el.insertAdjacentHTML("beforeend", '<p class="qz-err">Google sign-in did not complete. Please allow pop-ups for mirakx.com and try again.</p>');
      });
    };
  }

  // Resolves once the student is signed in, showing a sign-in prompt in box if needed.
  function needGoogle(box, why) {
    return fb().then(function () {
      if (user) {
        var p = who();
        if (me && (me.email !== p.email || !me.google)) { me.google = true; me.email = p.email; me.id = "G" + p.sub; save(SKEY, me); }
        return;
      }
      return new Promise(function (ok) {
        box.innerHTML = '<div class="g-need"><p>' + why + '</p><div class="g-btn"></div></div>';
        googleButton(box.querySelector(".g-btn"), function (p) {
          if (me && (me.email !== p.email || !me.google)) { me.google = true; me.email = p.email; me.id = "G" + p.sub; save(SKEY, me); }
          box.innerHTML = "";
          ok();
        });
      });
    });
  }

  // ---------------------------------------------------------------- free allowance and full access
  var FREE_MCQS = 100, FREE_MOCKS = 1;
  var ACCESS = null;   // from the server: {access: free | requested | approved | blocked, mcqLeft, mocksLeft, freeMcqs, freeMocks, requested}

  function full() { return !!ACCESS && ACCESS.access === "approved"; }

  function accessBar() {
    var a = ACCESS;
    if (!a) return "";
    // signed-in students always see the walkthrough of every feature for this subject
    var vid = VIDEO ? '<a class="ax-vid" href="' + VIDEO + '" target="_blank" rel="noopener">▶ How to use ' + NAME + " Exam Prep (video)</a>" : "";
    if (a.access === "approved") return vid ? '<p class="ax-bar full">' + vid + "</p>" : "";
    if (a.access !== "never") return "";   // access is automatic now: no free-allowance or request prompts
    return '<div class="ax-bar"><span>' + (a.access === "requested" ? "Full access requested (under review)" : "Starter access") + " · <b>" + a.mcqLeft + "</b> of " +
      a.freeMcqs + " MCQs and <b>" + a.mocksLeft + "</b> of " + a.freeMocks + " mock paper left</span>" + vid +
      (a.access === "free" ? '<button type="button" class="ax-open ax-cta"><span>🔓 Request FREE full access</span><small>Every MCQ · more mock papers · ' + (PATTERN ? "" : "AI marking · ") + 'readiness score</small></button>' : "") + '<div class="ax-req"></div></div>';
  }

  // Everything is free; the request only keeps the platform for genuine CAF-3 students and protects the questions.
  function lockCard(title, why) {
    return '<div class="qz-card ax-lock"><span class="pill ok">FREE FULL ACCESS</span><h3>' + title + "</h3><p>" + why + "</p>" +
      "<p><b>Full access includes:</b></p><ul class=\"ax-list\"><li>Every MCQ in all " + NCH + " chapters</li><li>More mock papers in the ICAP pattern</li>" +
      (PATTERN ? "" : "<li>AI marking of your handwritten mock answers</li>") + "<li>Your exam readiness score and the chapters to work on next</li></ul>" +
      '<p class="qz-note">There is no charge. Requests only help us keep the platform for genuine ' + NAME.split(" ")[0] + ' students and protect the questions from being copied.</p>' +
      '<div class="ax-req"></div></div>';
  }

  // Fills every .ax-req box in root: the request form, or the state of the student's request. Bars open the form on click.
  function wireAccess(root) {
    root.querySelectorAll(".ax-lock .ax-req").forEach(reqBox);
    root.querySelectorAll(".ax-open").forEach(function (b) {
      b.onclick = function () { var bar = b.parentNode; b.remove(); reqBox(bar.querySelector(".ax-req")); };
    });
  }

  function reqBox(box) {
    var a = ACCESS || { access: "free" };
    if (a.access === "approved") { box.innerHTML = ""; return; }
    if (a.access === "blocked") { box.innerHTML = '<p class="qz-err">Your access has been paused. Please email support@mirakx.com.</p>'; return; }
    if (a.access === "requested") {
      box.innerHTML = '<div class="ax-sent"><b>✔ Your full access request is under review.</b><br>Request received' +
        (a.requested ? " on " + new Date(a.requested).toLocaleDateString() : "") + ". Access will be granted shortly, and we will email you at <b>" +
        esc(me.email) + "</b> as soon as it is approved. Until then, you can keep using your free allowance.</div>";
      document.querySelectorAll(".ax-bar:not(.full) > span").forEach(function (s) { s.innerHTML = s.innerHTML.replace(/^Starter access/, "Full access requested (under review)"); });
      document.querySelectorAll(".ax-open").forEach(function (o) { o.remove(); });
      return;
    }
    box.innerHTML = (box.closest(".ax-lock") ? "" : '<p class="qz-note" style="margin:6px 0">Full access is free. Requests only help us keep the platform for genuine ' + NAME.split(" ")[0] + ' students.</p>') +
      '<label class="qz-field"><span>Anything we should know? (optional, e.g. your class or teacher)</span>' +
      '<input type="text" maxlength="300" class="ax-note"></label><p class="qz-err" role="alert"></p>' +
      '<button type="button" class="btn primary ax-send">Request full access →</button><div class="ax-g"></div>';
    var btn = box.querySelector(".ax-send");
    btn.onclick = function () {
      btn.disabled = true;
      btn.textContent = "Sending your request…";
      box.querySelector(".qz-err").textContent = "";
      api(box.querySelector(".ax-g"),{ action: "request", note: box.querySelector(".ax-note").value.trim() }).then(function () {
        track("caf3_access_request", { page: location.pathname });
        reqBox(box);
      }, function (e) { box.querySelector(".qz-err").textContent = e.message; btn.disabled = false; btn.textContent = "Request full access →"; });
    };
  }

  // Must match CITIES / INSTITUTES in build_site.py. Brand names from ICAP's Fellow / Registered / Affiliate RAET pages.
  var CITIES = ["Islamabad", "Rawalpindi", "Lahore", "Karachi", "Faisalabad", "Multan", "Peshawar", "Quetta", "Gujranwala", "Sialkot", "Hyderabad",
    "Sargodha", "Bahawalpur", "Sukkur", "Abbottabad", "Mardan", "Gujrat", "Sahiwal", "Rahim Yar Khan", "Sheikhupura", "Jhelum",
    "Mirpur (AJK)", "Muzaffarabad", "Gilgit", "Dera Ghazi Khan", "Mianwali", "Outside Pakistan", "Other (type it)"];
  var INSTITUTES = ["Al-Hamd Academy", "ARM Business School", "ARTT Business School", "Catsrise College", "Center for Professional Excellence",
    "CFE College of Accountancy and Finance", "College of Accountancy & Professional Studies (CAPS)", "College of Accounting and Management Sciences (CAMS)",
    "College of Certified Accountancy", "Crescent College of Accountancy", "IQ School of Finance", "KnS School of Business Studies", "Mannabi Business School",
    "Millennium Universal College", "PAC (Professionals' Academy of Commerce)", "Rise Premier School of Accountancy",
    "Saylani School of Business and Islamic Leadership", "School of Business and Management", "School of Business Intelligence", "SKANS School of Accountancy",
    "STT Solutions", "Tabani's School of Accountancy (TSA)", "TIPS College of Accountancy (TCA)", "Wah College of Accountancy",
    "Self-study / no institute", "Other (type it)"];
  var OTHER = "Other (type it)";
  // dropdown + hidden text box; a saved value that is not in the list is shown in the text box
  function pickField(name, label, list, ph, otherLabel, saved) {
    var hit = list.filter(function (o) { return o.toLowerCase() === String(saved || "").toLowerCase(); })[0], typed = saved && !hit;
    return '<label class="qz-field"><span>' + label + '</span><select name="' + name + '"><option value="">' + ph + "</option>" +
      list.map(function (o) { return "<option" + (o === hit || (typed && o === OTHER) ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select></label>" +
      '<label class="qz-field qz-other" data-other="' + name + '"' + (typed ? "" : " hidden") + "><span>" + otherLabel + '</span><input name="' + name + 'Other" maxlength="120" value="' + esc(typed ? saved : "") + '"></label>';
  }
  function register(root, done, cancel) {
    var v = me || {};
    function field(name, label, type, extra) {
      return '<label class="qz-field"><span>' + label + '</span><input name="' + name + '" type="' + type + '" value="' + esc(v[name] || "") + '" required ' + (extra || "") + "></label>";
    }
    var again = ready();
    root.innerHTML = '<form class="qz-card qz-reg" novalidate>' +
      "<h3>" + (again ? "Your details" : "Before you start: sign in and add your details") + "</h3>" +
      (again ? "" : '<p class="qz-note">Everything is free: every MCQ, full mock exams, your readiness score' + (PATTERN ? "" : " and AI marking of your written answers") + ". Sign in once with your Google account, " +
        "then add your mobile, city, institute" + (REG_OPT ? " and, if you have it, your ICAP registration number" : " and ICAP registration number") + ". We may contact you about " + NAME + " classes and material.</p>") +
      '<div class="g-row"><div class="g-btn"></div><span class="g-hint">We only receive your name and email address from Google, never your password.</span></div>' +
      '<div class="qz-after" hidden><div class="qz-fields">' + field("name", "Full name", "text", 'autocomplete="name" maxlength="80"') +
      field("email", "Email address", "email", 'autocomplete="email" maxlength="120" readonly') +
      field("phone", "Mobile number", "tel", 'autocomplete="tel" placeholder="03001234567" maxlength="20"') +
      pickField("city", "City", CITIES, "Choose your city", "Type your city", v.city) +
      pickField("institute", "Institute / college", INSTITUTES, "Choose your institute", "Type your institute", v.institute) +
      field("icapRegNo", "ICAP registration number" + (REG_OPT ? " (optional)" : ""), "text", 'maxlength="30"') +
      '<label class="qz-field"><span>How did you hear about us?</span><select name="source"><option value="">Choose one</option>' +
      ["YouTube", "LinkedIn", "Facebook", "Instagram", "TikTok", "Google search", "Friend or colleague", "My institute / teacher", "WhatsApp group", "ChatGPT", "Gemini", "Other AI assistant", "Other"]
        .map(function (o) { return "<option" + (me && me.source === o ? " selected" : "") + ">" + o + "</option>"; }).join("") + "</select></label></div>" +
      '<label class="qz-check"><input type="checkbox" name="consent"' + (again ? " checked" : "") + '><span>I agree that my details and practice results are stored as described in the <a href="' + BASE + 'privacy/" target="_blank">' + NAME + ' Exam Prep privacy notice</a>.</span></label>' +
      '<p class="qz-err" role="alert"></p><button type="submit" class="btn primary">' + (again ? "Save details" : "Continue →") + "</button></div>" +
      (cancel ? ' <button type="button" class="qz-link qz-cancel">Cancel</button>' : "") + "</form>";
    var form = root.querySelector("form"), signed = null;
    on(root, ".qz-cancel", cancel);
    ["city", "institute"].forEach(function (n) {
      form.elements[n].onchange = function () { form.querySelector("[data-other=" + n + "]").hidden = form.elements[n].value !== OTHER; };
    });
    // Name and email come from the Google account; the student adds mobile, city and institute.
    function useGoogle(p) {
      signed = p;
      if (!form.elements.name.value) form.elements.name.value = p.name || "";
      form.elements.email.value = p.email;
      root.querySelector(".g-row").innerHTML = '<p class="g-ok">✔ Signed in with Google as <b>' + esc(p.email) + "</b>." +
        (again ? "" : " Now add your mobile, city and institute.") + "</p>";
      root.querySelector(".qz-after").hidden = false;
      form.elements.phone.focus();
    }
    fb().then(function () { if (user) useGoogle(who()); else googleButton(root.querySelector(".g-btn"), useGoogle); });
    form.onsubmit = function (e) {
      e.preventDefault();
      var d = {}, err = "";
      ["name", "email", "phone", "icapRegNo"].forEach(function (k) { d[k] = form.elements[k].value.trim(); });
      ["city", "institute"].forEach(function (k) { var x = form.elements[k].value; d[k] = (x === OTHER ? form.elements[k + "Other"].value : x).trim(); });
      d.google = true;
      d.source = form.elements.source.value;
      d.phone = d.phone.replace(/[\s-]/g, "");
      if (!signed) err = "Please sign in with Google first.";
      else if (d.name.length < 3) err = "Please enter your full name.";
      else if (!/^\S+@\S+\.\S{2,}$/.test(d.email)) err = "Please enter a valid email address.";
      else if (!/^(03\d{9}|\+923\d{9}|\+\d{10,15})$/.test(d.phone)) err = "Please enter a valid mobile number, e.g. 03001234567.";
      else if (d.city.length < 2) err = "Please choose your city (or type it under Other).";
      else if (d.institute.length < 2) err = "Please choose your institute (or Self-study, or type it under Other).";
      else if ((d.icapRegNo || !REG_OPT) && !/^[A-Za-z0-9\-\/ ]{3,30}$/.test(d.icapRegNo)) err = "Please enter your ICAP registration number as shown on your ICAP documents.";
      else if (!form.elements.consent.checked) err = "Please tick the box to agree to the privacy notice.";
      if (err) { root.querySelector(".qz-err").textContent = err; return; }
      d.id = "G" + signed.sub;
      me = d;
      save(SKEY, me);
      ACCESS = null;   // re-read, which also saves the new details on the server
      send({ type: "register", device: navigator.userAgent });   // saves the details (incl. ICAP number) on the server
      track("caf3_register", { page: location.pathname });
      done();
    };
  }

  function whoBar() {
    return '<p class="qz-me">Practising as <b>' + esc(me.name) + "</b> · " + esc(me.city) + ' · <span class="g-tag">Google</span>' +
      ' <button type="button" class="qz-link qz-edit">Change details</button> · <a href="' + BASE + 'progress/">My progress</a></p>' + accessBar();
  }

  // ---------------------------------------------------------------- quiz runner
  // opts: mode "learn" | "test", seconds (test time limit), onFinish(result)
  function runQuiz(root, qs, opts) {
    var st = { qs: qs, i: 0, started: Date.now(), over: false }, timer = null, learn = opts.mode === "learn";
    if (!learn) {
      timer = setInterval(function () {
        var left = opts.seconds - (Date.now() - st.started) / 1000, el = root.querySelector(".qz-timer");
        if (el) { el.textContent = "⏱ " + clock(left); el.classList.toggle("low", left < 60); }
        if (left <= 0) finish(true);
      }, 500);
    }

    function show() {
      var q = st.qs[st.i], n = st.qs.length, done = isDone(q);
      var answered = st.qs.filter(isDone);
      var correct = answered.filter(isRight).length;
      var html = '<div class="qz-card"><div class="qz-top"><span>' + (opts.label ? opts.label + " · " : "") + "Question <b>" + (st.i + 1) + "</b> of " + n + "</span>" +
        (TABLES ? '<a class="qz-tables" href="' + TABLES + '" target="_blank" rel="noopener">📊 Maths tables</a>' : "") +
        (learn ? '<span class="qz-score">Score ' + correct + "/" + answered.length + "</span>"
          : '<span class="qz-timer">⏱ ' + clock(opts.seconds - (Date.now() - st.started) / 1000) + "</span>") +
        '</div><div class="qz-bar"><i style="width:' + ((learn ? st.i + (done ? 1 : 0) : answered.length) / n * 100) + '%"></i></div>' +
        '<p class="qz-q">' + esc(q.q) + marksTag(q) + '</p>' + extras(q) + (q.multi ? '<p class="qz-note">' + multiNote(q) + ", then " + (learn ? "check your answer." : "move on.") + "</p>" : "") +
        '<div class="qz-opts">' +
        q.opts.map(function (o, k) {
          var cls = "qz-opt", isAns = q.multi ? q.answer.indexOf(k) >= 0 : k === q.answer, picked = q.multi ? q.chosen.indexOf(k) >= 0 : k === q.chosen;
          if (learn && done) cls += isAns ? " right" : (picked ? " wrong" : " dim");
          else if (picked) cls += " sel";
          return '<button type="button" class="' + cls + '" data-k="' + k + '"' + (learn && done ? " disabled" : "") + "><b>" + LETTERS[k] + "</b><span>" + esc(o) + "</span></button>";
        }).join("") + "</div>";
      if (learn && done) {
        html += '<div class="qz-explain ' + (isRight(q) ? "ok" : "no") + '"><b>' + (isRight(q) ? "✔ Correct." : "✘ Not quite. The answer is " + [].concat(q.answer).map(function (i) { return LETTERS[i]; }).join(", ") + ".") + "</b> " + esc(q.explain) + "</div>" + aiBtn(q);
      }
      html += '<div class="qz-nav">';
      if (learn) {
        html += done ? '<button type="button" class="btn primary qz-next">' + (st.i === n - 1 ? "See results →" : "Next question →") + "</button>"
          : q.multi ? '<button type="button" class="btn primary qz-check-ans"' + (q.chosen.length ? "" : " disabled") + ">Check answer</button>" : "";
        html += '<button type="button" class="qz-link qz-quit">End practice</button>';
      } else {
        html += '<button type="button" class="btn outline qz-prev"' + (st.i ? "" : " disabled") + ">← Previous</button>" +
          (st.i < n - 1 ? '<button type="button" class="btn primary qz-next">Next →</button>' : "") +
          '<button type="button" class="btn ' + (st.i === n - 1 ? "primary" : "outline") + ' qz-submit">Submit</button>';
      }
      html += "</div>";
      if (!learn) {
        html += '<div class="qz-palette" aria-label="Jump to question">' + st.qs.map(function (x, k) {
          return '<button type="button" data-go="' + k + '" class="' + (has(x) ? "ans" : "") + (k === st.i ? " cur" : "") + '">' + (k + 1) + "</button>";
        }).join("") + "</div>";
      }
      root.innerHTML = html + "</div>";

      root.querySelectorAll(".qz-opt").forEach(function (b) { b.onclick = function () { choose(+b.dataset.k); }; });
      wireExplain(root, st.qs);
      on(root, ".qz-next", function () { if (st.i < n - 1) { st.i++; show(); } else finish(false); });
      on(root, ".qz-prev", function () { st.i--; show(); });
      on(root, ".qz-quit", function () { finish(false); });
      on(root, ".qz-check-ans", function () { st.qs[st.i].checked = true; show(); });
      on(root, ".qz-submit", function () {
        var left = n - answered.length;
        if (!left || confirm(left + " question(s) unanswered. Submit anyway?")) finish(false);
      });
      root.querySelectorAll("[data-go]").forEach(function (b) { b.onclick = function () { st.i = +b.dataset.go; show(); }; });
    }

    function isDone(x) { return x.multi && learn ? !!x.checked : has(x); }
    function choose(k) {
      var x = st.qs[st.i];
      if (learn && isDone(x)) return;
      if (x.multi) { var at = x.chosen.indexOf(k); if (at >= 0) x.chosen.splice(at, 1); else x.chosen.push(k); x.chosen.sort(); }
      else x.chosen = k;
      show();
    }

    function onKey(e) {
      if (st.over || /INPUT|TEXTAREA/.test(e.target.tagName) || !root.querySelector(".qz-opts")) return;
      var k = "abcdef".slice(0, st.qs[st.i].opts.length).indexOf(e.key.toLowerCase());
      if (k < 0) k = "123456".slice(0, st.qs[st.i].opts.length).indexOf(e.key);
      if (k >= 0) choose(k);
      else if (e.key === "Enter") { var b = root.querySelector(".qz-next") || root.querySelector(".qz-check-ans"); if (b && !b.disabled) b.click(); }
    }
    document.addEventListener("keydown", onKey);

    function finish(timeUp) {
      if (st.over) return;
      st.over = true;
      clearInterval(timer);
      document.removeEventListener("keydown", onKey);
      var done = learn ? st.qs.filter(isDone) : st.qs;
      var right = done.filter(isRight).length;
      opts.onFinish({ qs: done, right: right, pct: done.length ? Math.round(right / done.length * 100) : 0, secs: (Date.now() - st.started) / 1000,
        wrong: done.filter(function (x) { return !isRight(x); }), timeUp: timeUp });
    }

    show();
    root.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function scoreRing(r) {
    return '<div class="qz-ring" style="--p:' + r.pct + '"><b>' + r.pct + "%</b><small>" + r.right + " / " + r.qs.length + "</small></div>";
  }

  function band(pct) {
    return pct >= 80 ? ["great", "Excellent. You know this material well."] : pct >= 60 ? ["good", "Good work. Review the misses below and try again."]
      : pct >= 50 ? ["ok", "Borderline. Re-read the chapter summary, then retry your wrong answers."] : ["low", "Needs revision. Start with the study guide, then practise in Learn mode."];
  }

  function review(qs) {
    var wrong = qs.filter(function (x) { return !isRight(x); }).length;
    return '<div class="qz-card qz-review"><div class="qz-rhead"><h3>Review your answers</h3>' +
      (wrong && wrong < qs.length ? '<label class="qz-check"><input type="checkbox" class="qz-wrongonly"> Wrong answers only</label>' : "") + "</div>" +
      qs.map(function (x, k) {
        var ok = isRight(x), show = function (v) { return esc(x.multi ? optText(x, v) : x.opts[v]); };
        return '<div class="qz-ritem ' + (ok ? "ok" : "no") + '"><p><b>' + (k + 1) + ".</b> " + esc(x.q) + marksTag(x) + "</p>" + extras(x) +
          (ok ? '<p class="a ok">✔ ' + show(x.answer) + "</p>"
            : '<p class="a no">✘ Your answer: ' + (!has(x) ? "<i>not answered</i>" : show(x.chosen)) + '</p><p class="a ok">✔ Correct: ' + show(x.answer) + "</p>") +
          '<p class="why">' + esc(x.explain) + "</p>" + aiBtn(x) + "</div>";
      }).join("") + "</div>";
  }

  function wireReview(root, qs) {
    if (qs) wireExplain(root, qs);
    var only = root.querySelector(".qz-wrongonly");
    if (only) only.onchange = function () { root.querySelector(".qz-review").classList.toggle("wrongonly", only.checked); };
  }

  function shareLinks(text, mailSubject, mailBody) {
    return '<div class="qz-share"><a href="https://wa.me/?text=' + encodeURIComponent(text) + '" target="_blank" rel="noopener">Share on WhatsApp</a>' +
      '<a href="mailto:?subject=' + encodeURIComponent(mailSubject) + "&body=" + encodeURIComponent(mailBody) + '">Email me my results</a>' +
      '<button type="button" class="qz-link qz-copy">Copy link</button></div>';
  }

  function wireCopy(root) {
    on(root, ".qz-copy", function () {
      var b = root.querySelector(".qz-copy");
      (navigator.clipboard ? navigator.clipboard.writeText(pageUrl()) : Promise.reject()).then(function () { b.textContent = "Link copied ✔"; }, function () { b.textContent = pageUrl(); });
    });
  }

  // ---------------------------------------------------------------- chapter practice
  function practice(root) {
    var CH = +root.dataset.ch, TITLE = root.dataset.title || "", total = +root.dataset.total || 60, KEY = KP + "ch" + CH;
    var got = {};   // questions received this visit, by id, so wrong answers can be retried without asking the server

    // Free students who have used their allowance see the full-access card instead of the settings.
    function locked() {
      root.innerHTML = '<div class="qz-card qz-setup">' + whoBar() + "</div>" +
        lockCard("You have practised your first " + ACCESS.freeMcqs + " MCQs", "Thank you for practising with " + NAME + " Exam Prep. " +
          "To keep practising every chapter, send a free access request below. We review requests and email you as soon as yours is approved.");
      on(root, ".qz-edit", function () { register(root, function () { setup(); }, function () { setup(); }); });
      var dup = root.querySelector(".qz-setup .ax-open");   // the card below already has the request form
      if (dup) dup.remove();
      wireAccess(root);
    }

    function setup(prev) {
      var cfg = prev || { count: Math.min(20, total), mode: "learn", fresh: true };
      if (!ready()) { register(root, function () { setup(cfg); }); return trySample(cfg); }
      if (!ACCESS) return api(waitBox(root, "Checking your access…"), { action: "status" }, "Sign in with Google to continue practising.")
        .then(function () { setup(cfg); }, function (e) { failed(root, e, function () { setup(cfg); }); });
      if (ACCESS.access === "blocked") return failed(root, { message: "Your access has been paused. Please email support@mirakx.com." });
      if (!full() && ACCESS.mcqLeft <= 0) return locked();
      var s = load(KEY, {}), seenCount = (s.seen || []).length;
      var presets = [10, 20, 30].filter(function (n) { return n < total; }).concat([total]);
      root.innerHTML =
        '<div class="qz-card qz-setup">' + whoBar() +
        '<div class="qz-stats"><span><b>' + total + '</b> questions</span><span><b>' + seenCount + '</b> seen</span>' +
        '<span><b>' + (s.attempts || 0) + '</b> attempts</span><span><b>' + (s.best != null ? s.best + "%" : "–") + '</b> best score</span></div>' +
        '<h3>1. How many questions?</h3><div class="qz-chips">' +
        presets.map(function (n) { return '<button type="button" class="qz-chip" data-n="' + n + '">' + (n === total ? "All (" + n + ")" : n) + "</button>"; }).join("") +
        '<label class="qz-custom">Custom <input type="number" min="1" max="' + total + '" value="' + cfg.count + '" aria-label="Number of questions"></label></div>' +
        '<h3>2. Choose a mode</h3><div class="qz-modes">' +
        '<label class="qz-mode"><input type="radio" name="mode" value="learn"><span><b>Learn mode</b>See the answer and explanation after every question. Best for first reading.</span></label>' +
        '<label class="qz-mode"><input type="radio" name="mode" value="test"><span><b>Test mode</b>Timed (' + (SEC_PER_Q / 60) + " min per question), exam-style. Results and review at the end.</span></label></div>" +
        '<label class="qz-check"><input type="checkbox" name="fresh"' + (cfg.fresh ? " checked" : "") + "> Show questions I haven't seen first</label>" +
        (HARD ? '<label class="qz-check"><input type="checkbox" name="hard"' + (cfg.hard ? " checked" : "") + "> Exam-level (hard) questions only</label>" : "") +
        '<button type="button" class="btn primary qz-start">Start practice →</button>' +
        (seenCount ? ' <button type="button" class="qz-link qz-reset">Reset my progress</button>' : "") + "</div>";
      var input = root.querySelector(".qz-custom input");
      function mark() { root.querySelectorAll(".qz-chip").forEach(function (c) { c.classList.toggle("on", +c.dataset.n === +input.value); }); }
      root.querySelectorAll(".qz-chip").forEach(function (c) { c.onclick = function () { input.value = c.dataset.n; mark(); }; });
      input.oninput = mark;
      mark();
      root.querySelector('input[value="' + cfg.mode + '"]').checked = true;
      on(root, ".qz-edit", function () { register(root, function () { setup(cfg); }, function () { setup(cfg); }); });
      on(root, ".qz-start", function () {
        var n = Math.max(1, Math.min(total, parseInt(input.value, 10) || 10));
        var hb = root.querySelector('input[name="hard"]');
        fetchSet({ count: n, mode: root.querySelector('input[name="mode"]:checked').value, fresh: root.querySelector('input[name="fresh"]').checked, hard: !!(hb && hb.checked) });
      });
      on(root, ".qz-reset", function () { if (confirm("Clear your saved scores for this chapter on this device?")) { save(KEY, {}); setup(cfg); } });
      wireAccess(root);
    }

    // Guests: 10 sample questions from the page itself (no server), learn mode, then a call to sign in.
    function trySample(cfg) {
      var el = document.getElementById("sample-mcqs"), qs;
      try { qs = el ? JSON.parse(el.textContent) : []; } catch (e) { qs = []; }
      if (!qs.length) return;
      root.insertAdjacentHTML("afterbegin", '<div class="qz-card qz-try"><h3>Try ' + qs.length + ' free questions now</h3><p class="qz-note">See how it works first. No sign-in needed.</p>' +
        '<button type="button" class="btn primary qz-tryq">Try ' + qs.length + " free questions now (no sign-in)</button></div>");
      on(root, ".qz-tryq", function () {
        track("guest_try", { subject: SUBJECT, stage: "start" });
        runQuiz(root, qs.map(prep), { mode: "learn", label: "Free try", onFinish: function (r) { tryDone(cfg, r); } });
      });
    }
    function tryDone(cfg, r) {
      if (!r.qs.length) return setup(cfg);
      track("guest_try", { subject: SUBJECT, stage: "finish", score_pct: r.pct });
      var b = band(r.pct);
      root.innerHTML = '<div class="qz-card qz-result ' + b[0] + '">' + scoreRing(r) + "<h3>" + b[1] + '</h3><p class="qz-meta">' + r.right + " of " + r.qs.length + " correct</p>" +
        "<h3>Sign in with Google to practise all " + total + " questions in this chapter, take mock exams and get your readiness score</h3>" +
        '<div class="g-btn"></div><button type="button" class="qz-link qz-tryback">Back</button></div>' + review(r.qs);
      googleButton(root.querySelector(".g-btn"), function () { setup(cfg); });
      on(root, ".qz-tryback", function () { setup(cfg); });
      wireReview(root, r.qs);
      root.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function fetchSet(cfg) {
      api(waitBox(root, "Loading your questions…"), { action: "mcq", ch: CH, n: cfg.count, fresh: cfg.fresh, hard: !!cfg.hard }, "Sign in with Google to continue practising.")
        .then(function (d) {
          d.questions.forEach(function (q) { got[q.id] = q; });
          start(cfg, d.questions.map(prep));
        }, function (e) {
          if (e.code === "limit") return locked();
          failed(root, e, function () { setup(cfg); });
        });
    }

    function start(cfg, qs) {
      track("caf3_practice_start", { chapter: CH, mode: cfg.mode, questions: qs.length });
      runQuiz(root, qs, { mode: cfg.mode, seconds: qs.length * SEC_PER_Q, onFinish: function (r) { results(cfg, r); } });
    }

    function results(cfg, r) {
      if (!r.qs.length) return setup(cfg);
      var s = load(KEY, {});
      s.attempts = (s.attempts || 0) + 1;
      s.best = Math.max(s.best || 0, r.pct);
      s.last = r.pct;
      s.seen = uniq((s.seen || []).concat(r.qs.map(function (x) { return x.id; })));
      save(KEY, s);
      track("caf3_practice_complete", { chapter: CH, mode: cfg.mode, questions: r.qs.length, score_pct: r.pct });
      send({ type: "attempt", kind: "Chapter practice", chapters: String(CH), mode: cfg.mode === "test" ? "Test" : "Learn",
        questions: r.qs.length, correct: r.right, pct: r.pct, seconds: Math.round(r.secs), detail: mcqDetail(r.qs) });

      var b = band(r.pct);
      root.innerHTML = '<div class="qz-card qz-result ' + b[0] + '">' +
        (r.timeUp ? '<p class="qz-timeup">Time is up. Your test was submitted automatically.</p>' : "") +
        scoreRing(r) + "<h3>" + b[1] + "</h3>" +
        '<p class="qz-meta">' + (cfg.mode === "test" ? "Test mode" : "Learn mode") + " · Time " + clock(r.secs) + " · Best on this device " + s.best + "%</p>" +
        (full() ? "" : accessBar()) +
        '<div class="qz-actions">' +
        (r.wrong.length ? '<button type="button" class="btn primary qz-retry">Retry my ' + r.wrong.length + " wrong answer" + (r.wrong.length > 1 ? "s" : "") + "</button>" : "") +
        '<button type="button" class="btn outline qz-again">New set of questions</button>' +
        '<button type="button" class="btn outline qz-settings">Change settings</button></div>' +
        shareLinks("I scored " + r.right + "/" + r.qs.length + " (" + r.pct + "%) on " + NAME + " Chapter " + CH + " MCQ practice. Try it free: " + pageUrl(),
          "My " + NAME + " Chapter " + CH + " practice result",
          NAME + " Chapter " + CH + ": " + TITLE + "\nScore: " + r.right + "/" + r.qs.length + " (" + r.pct + "%)\nTime: " + clock(r.secs) +
          "\n\nQuestions to revise:\n" + (r.wrong.map(function (x) { return "- " + x.q; }).join("\n") || "None, all correct!") + "\n\n" + pageUrl()) +
        "</div>" + review(r.qs);
      on(root, ".qz-retry", function () { start(cfg, shuffle(r.wrong.map(function (x) { return prep(got[x.id]); }))); });
      on(root, ".qz-again", function () { fetchSet(cfg); });
      on(root, ".qz-settings", function () { setup(cfg); });
      wireCopy(root);
      wireReview(root, r.qs);
      wireAccess(root);
      root.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    setup();
  }

  // ---------------------------------------------------------------- mock exam
  // Full mock = the real ICAP paper: Question 1 has 15 MCQs (15 marks), Questions 2-7 carry 85 marks.
  // An MCQ-only mock lets the student choose any number of MCQs instead, with no written part.
  // The papers themselves are built by the server; these sizes are for the builder's text and the custom-count box.
  var MCQ_COUNT = 15, SECB_MARKS = 85, MCQ_ONLY_MAX = 100, FULL_MIN = 195;
  // Mock size by chapters chosen (1, 2, 3, 4+): CAF-3 [Q1 MCQs, written questions], PRC (from cfg) MCQs. A copy of
  // SUBJECTS[..].sizes in firebase/functions/config.js, which builds the papers; here only for the builder's preview.
  var SIZES = [[4, 2], [8, 3], [11, 5], [15, 6]];
  function hrs(min) { var h = Math.floor(min / 60), m = min % 60; return (h ? h + (h > 1 ? " hours" : " hour") : "") + (h && m ? " " : "") + (m ? m + " minutes" : ""); }
  function qRange(n) { return n > 1 ? "Questions 2 to " + (n + 1) : "Question 2"; }
  function round5(min) { return Math.max(5, Math.round(min / 5) * 5); }
  // PRC-3's two papers (Business, Economics) as tagged by the server; one entry for single-paper subjects.
  function paperParts(paper) {
    var names = uniq(paper.mcq.map(function (q) { return q.part || ""; }));
    return names.map(function (nm) { return { name: nm, qs: paper.mcq.filter(function (q) { return (q.part || "") === nm; }) }; });
  }
  function paperMin(paper) { return paper.minutes || (PATTERN ? PATTERN.minutes : FULL_MIN); }   // papers built before 4 Dec have no minutes

  function mock(root) {
    var CHS = JSON.parse(document.getElementById("chapters").textContent), PAPERS = KP + "mock:papers";
    builder();

    function chapterLabel(chs) {
      return chs.length === CHS.length ? "All chapters" : "Chapter" + (chs.length > 1 ? "s " : " ") + chs.join(", ");
    }

    // Papers are kept on this device: in full until Question 1 is done (so a refresh cannot lose the paper), then without
    // the Question 1 MCQs. Papers saved by the older version (question ids only) are left out.
    function keep(paper) {
      var slim = Object.assign({}, paper);
      if (paper.secA != null) slim.mcq = paper.mcq.map(function (q) { return q.id || q; });
      save(PAPERS, [slim].concat(load(PAPERS, []).filter(function (p) { return p.code !== paper.code; })).slice(0, 15));
    }
    function papersKept() {
      return load(PAPERS, []).filter(function (p) { return p.secb && (!p.secb.length || typeof p.secb[0] === "object") && (p.secA != null || typeof p.mcq[0] === "object"); });
    }

    function builder() {
      if (!ready()) return register(root, builder);
      if (!ACCESS) return api(waitBox(root, "Checking your access…"), { action: "status" }, "Sign in with Google to build a mock paper.")
        .then(builder, function (e) { failed(root, e, builder); });
      if (ACCESS.access === "blocked") return failed(root, { message: "Your access has been paused. Please email support@mirakx.com." });
      var papers = papersKept(), canBuild = ACCESS.mocksLeft != null ? ACCESS.mocksLeft > 0 : full();
      root.innerHTML = '<div class="qz-card qz-setup">' + whoBar() +
        "<h3>1. Choose chapters</h3>" +
        '<div class="qz-chips"><button type="button" class="qz-chip qz-all">Select all</button>' +
        (PATTERN && PATTERN.parts ? PATTERN.parts.map(function (pt, k) { return '<button type="button" class="qz-chip" data-part="' + k + '">' + esc(pt.name) + " paper</button>"; }).join("") : "") +
        '<button type="button" class="qz-chip qz-none">Clear</button></div>' +
        '<div class="mk-chapters">' + CHS.map(function (c) {
          return '<label class="qz-check mk-ch"><input type="checkbox" value="' + c.chapter + '"><span><b>Ch ' + c.chapter + "</b> " + esc(c.title) + "</span></label>";
        }).join("") + "</div>" +
        "<h3>2. Choose the type of mock</h3>" +
        '<div class="qz-modes"><label class="qz-mode"><input type="radio" name="mtype" value="full" checked><span><b>Full mock exam</b>' +
        (PATTERN && PATTERN.parts ? "The ICAP pattern: one subject (100 marks), sat as two 1-hour computer tests, " + PATTERN.parts.map(function (pt) { return pt.name; }).join(" and ") +
            " (25 MCQs, 50 marks each). 4 or more chapters of a test gives that test in full; tick chapters from both to sit both tests back to back."
          : PATTERN ? "The PRC exam pattern, sized to the chapters you choose. 4 or more chapters gives the full " + hrs(PATTERN.minutes) + ", 100-mark paper."
          : "The ICAP paper pattern, sized to the chapters you choose. 4 or more chapters gives the full 100-mark paper in " + hrs(FULL_MIN) + ".") + "</span></label>" +
        '<label class="qz-mode"><input type="radio" name="mtype" value="mcq"><span><b>MCQ-only mock</b>' +
        "Just MCQs, timed. You choose how many.</span></label></div>" +
        '<p class="qz-note mk-size mk-full"></p><ul class="mk-pattern mk-full"></ul>' +
        '<div class="mk-mcqonly" hidden><p class="qz-note" style="margin:12px 0 8px">How many MCQs? (1.5 minutes each)</p><div class="qz-chips">' +
        [15, 20, 30, 50].map(function (n) { return '<button type="button" class="qz-chip" data-n="' + n + '">' + n + "</button>"; }).join("") +
        '<label class="qz-custom">Custom <input type="number" min="5" max="' + MCQ_ONLY_MAX + '" value="20" aria-label="Number of MCQs"></label></div></div>' +
        '<p class="qz-note">Every paper is generated for you: questions are drawn at random from the chosen chapters, and questions you have already had come last.' +
"</p>" +
        '<p class="qz-err" role="alert"></p>' + (canBuild ? '<button type="button" class="btn primary mk-go">Generate my mock paper →</button><div class="mk-gw"></div>'
          : full() ? '<p class="qz-timeup">You have built today\'s mock papers. You can build your next one tomorrow.</p>' : "") + "</div>" +
        (!canBuild && !full() ? lockCard("You have sat your first mock paper", (PATTERN ? "To build more mock papers, " : "To build more mock papers and get your written answers marked by AI, ") +
          "send a free access request below. We review requests and email you as soon as yours is approved.") : "") +
        (papers.length ? '<div class="qz-card"><h3 style="margin-top:0">Your recent mock papers</h3>' + papers.map(function (p, k) {
          var mcqOnly = p.type === "mcq";
          if (p.secA == null) return '<div class="mk-paper"><span><b>' + esc(p.code) + "</b> · " + new Date(p.date).toLocaleDateString() + " · " +
            esc(chapterLabel(p.chapters)) + " · not started</span><span><button type=\"button\" class=\"qz-link\" data-resume=\"" + k + "\">Start " +
            (mcqOnly ? "the MCQs" : p.type === "prc" ? "the exam" : "Question 1") + " →</button></span></div>";
          return '<div class="mk-paper"><span><b>' + esc(p.code) + "</b> · " + new Date(p.date).toLocaleDateString() + " · " + esc(chapterLabel(p.chapters)) +
            (mcqOnly ? " · MCQ-only: " + p.secA + "/" + p.mcq.length
              : p.type === "prc" ? " · MCQs " + p.secA + "/" + p.mcq.length + (p.secB != null ? " · Structured " + p.secB : "")
              : " · Q1 " + p.secA + "/" + p.mcq.length + (p.secB != null ? " · Written " + p.secB : "")) + "</span>" +
            (mcqOnly || p.type === "prc" ? "" : '<span><button type="button" class="qz-link" data-pdf="q" data-k="' + k + '">Paper PDF</button>' + (p.done || p.ai || p.secB != null ? '<button type="button" class="qz-link" data-pdf="a" data-k="' + k + '">Answers PDF</button>' : "") +
              (ENDPOINT && GCLIENT && !p.ai ? '<button type="button" class="qz-link" data-grade="' + k + '">Upload answers for AI marking</button>' : "") + "</span>") + "</div>";
        }).join("") + "</div>" : "");
      var boxes = root.querySelectorAll(".mk-chapters input");
      var countIn = root.querySelector(".mk-mcqonly input");
      function markCount() { root.querySelectorAll(".mk-mcqonly .qz-chip").forEach(function (c) { c.classList.toggle("on", +c.dataset.n === +countIn.value); }); }
      root.querySelectorAll(".mk-mcqonly .qz-chip").forEach(function (c) { c.onclick = function () { countIn.value = c.dataset.n; markCount(); }; });
      countIn.oninput = markCount;
      markCount();
      root.querySelectorAll('input[name="mtype"]').forEach(function (r) {
        r.onchange = function () {
          var mcq = root.querySelector('input[name="mtype"]:checked').value === "mcq";
          root.querySelectorAll(".mk-full").forEach(function (el) { el.hidden = mcq; });
          root.querySelector(".mk-mcqonly").hidden = !mcq;
        };
      });
      // What the full mock will look like for the chapters ticked so far (the server builds the same size).
      function preview() {
        var chs = [].filter.call(boxes, function (b) { return b.checked; }).map(function (b) { return +b.value; }), n = chs.length;
        var s = SIZES[Math.min(Math.max(n, 1), SIZES.length) - 1], items, marks, total, fullPaper = n >= SIZES.length;
        if (PATTERN && PATTERN.parts) {
          var groups = PATTERN.parts.map(function (pt) { return { name: pt.name, n: chs.filter(function (c) { return pt.chapters.indexOf(c) >= 0; }).length }; })
            .filter(function (g) { return g.n; });
          if (!groups.length) groups = [{ name: PATTERN.parts[0].name, n: 1 }];
          var qn = groups.map(function (g) { return SIZES[Math.min(g.n, SIZES.length) - 1]; });
          marks = qn.reduce(function (a, b) { return a + b; }, 0) * PATTERN.mcqMarks; total = round5(marks * PATTERN.minutes / 100);
          fullPaper = groups.every(function (g) { return g.n >= SIZES.length; });
          items = groups.map(function (g, k) {
            return "<li><b>" + esc(g.name) + "</b> · " + qn[k] + " MCQs, " + PATTERN.mcqMarks + " marks each" + (g.n >= SIZES.length ? " (the full paper)" : "") + "</li>";
          }).join("") + "<li>" + hrs(total) + " in total, marked as soon as you submit</li>";
        } else if (PATTERN) {
          var fsChs = FS_CHS, withFs = !!PATTERN.fs && chs.some(function (c) { return fsChs.indexOf(c) >= 0; });
          var bigIn = PATTERN.big && chs.some(function (c) { return PATTERN.big.chapters.indexOf(c) >= 0; }), nm = bigIn ? s - PATTERN.big.marks / PATTERN.mcqMarks : s;
          marks = s * PATTERN.mcqMarks + (withFs ? PATTERN.fsMarks : 0); total = round5(marks * PATTERN.minutes / 100);
          items = "<li><b>" + (PATTERN.fs ? "Part 1</b> · " : "MCQs</b> · ") + nm + " MCQs, " + PATTERN.mcqMarks + " marks each" +
            (bigIn ? ", plus one " + PATTERN.big.marks + "-mark question" : "") + ", answered online</li>" +
            (!PATTERN.fs ? "" : withFs ? "<li><b>Part 2</b> · a structured " + FS_NAME + " question (" + PATTERN.fsMarks + " marks): you enter the figures online</li>"
              : "<li>The structured " + FS_NAME + " question (" + PATTERN.fsMarks + " marks) is added when Chapter " + fsChs.join(" or ") + " is included</li>") +
            "<li>" + hrs(total) + " in total, marked as soon as you submit</li>";
        } else {
          var wm = Math.round(SECB_MARKS * s[1] / SIZES[SIZES.length - 1][1]);
          marks = s[0] + wm; total = round5(marks * FULL_MIN / 100);
          items = "<li><b>Question 1</b> · " + s[0] + " MCQs, 1 mark each, taken online and timed (" + Math.round(s[0] * SEC_PER_Q / 60) + " minutes)</li>" +
            "<li><b>" + qRange(s[1]) + "</b> · " + s[1] + " descriptive and scenario questions (about " + wm + " marks), downloaded as a PDF paper and written by hand, " +
            "then marked by AI, or by you with the model answers once you have finished</li><li>About " + hrs(total) + " in total</li>";
        }
        root.querySelector(".mk-size").innerHTML = (n ? "<b>" + n + " chapter" + (n > 1 ? "s" : "") + ": " : "<b>For 1 chapter: ") + (fullPaper ? "the full paper" : "a shorter paper") +
          ", about " + marks + " marks, " + hrs(total) + ".</b>" + (fullPaper ? "" : " Choose " + SIZES.length + " or more chapters for the full exam-length paper.");
        root.querySelector("ul.mk-full").innerHTML = items;
      }
      boxes.forEach(function (b) { b.onchange = preview; });
      preview();
      on(root, ".qz-all", function () { boxes.forEach(function (b) { b.checked = true; }); preview(); });
      on(root, ".qz-none", function () { boxes.forEach(function (b) { b.checked = false; }); preview(); });
      root.querySelectorAll("[data-part]").forEach(function (btn) {
        btn.onclick = function () {
          var pc = PATTERN.parts[+btn.dataset.part].chapters;
          boxes.forEach(function (b) { b.checked = pc.indexOf(+b.value) >= 0; });
          preview();
        };
      });
      on(root, ".qz-edit", function () { register(root, builder, builder); });
      on(root, ".mk-go", function () {
        var err = root.querySelector(".qz-err"), go = root.querySelector(".mk-go");
        var chs = [].filter.call(boxes, function (b) { return b.checked; }).map(function (b) { return +b.value; });
        if (!chs.length) { err.textContent = "Tick at least one chapter."; return; }
        var mcqOnly = root.querySelector('input[name="mtype"]:checked').value === "mcq"
          ? Math.max(5, Math.min(MCQ_ONLY_MAX, parseInt(countIn.value, 10) || 20)) : 0;
        if (!full() && !confirm("This uses your free mock paper. Build it now?")) return;
        err.textContent = "";
        go.disabled = true;
        go.textContent = "Building your paper…";
        api(root.querySelector(".mk-gw"), { action: "mock", chapters: chs, type: mcqOnly ? "mcq" : "full", n: mcqOnly }, "Sign in with Google to build your mock paper.")
          .then(function (d) {
            keep(d.paper);
            track("caf3_mock_start", { chapters: chs.join(","), paper: d.paper.code, type: d.paper.type, questions: d.paper.mcq.length });
            sectionA(d.paper);
          }, function (e) {
            err.textContent = e.message;
            go.disabled = false;
            go.textContent = "Generate my mock paper →";
          });
      });
      root.querySelectorAll("[data-resume]").forEach(function (b) {
        b.onclick = function () { sectionA(papers[+b.dataset.resume]); };
      });
      root.querySelectorAll("[data-pdf]").forEach(function (b) {
        b.onclick = function () { pdf(papers[+b.dataset.k], b.dataset.pdf === "a"); };
      });
      wireAccess(root);
      root.querySelectorAll("[data-grade]").forEach(function (b) {
        b.onclick = function () {
          var p = papers[+b.dataset.grade];
          root.innerHTML = '<div class="qz-card mk-next"><span class="pill ok">' + esc(p.code) + "</span><h3>AI marking for " + qRange(p.secb.length) + "</h3>" +
            '<p class="qz-meta">' + esc(chapterLabel(p.chapters)) + " · Question 1: " + p.secA + "/" + p.mcq.length + "</p>" +
            '<div class="mk-ai"></div><button type="button" class="qz-link mk-new">← Back to the mock builder</button></div>';
          on(root, ".mk-new", builder);
          aiGrade(root.querySelector(".mk-ai"), p);
          root.scrollIntoView({ behavior: "smooth", block: "start" });
        };
      });
    }

    // ------------------------------------------------------------ AI marking of the handwritten Q2-Q7 script
    function aiGrade(box, paper) {
      if (!ENDPOINT || !GCLIENT || !box) return;
      if (!full()) {
        box.innerHTML = lockCard("AI marking is part of full access", "With full access, upload photos or a PDF of your handwritten answers " +
          "and get marks and feedback for every part, plus your mock total. Until then, mark yourself with the model-answer PDF.");
        return wireAccess(box);
      }
      var files = [];
      box.innerHTML = '<div class="mk-aicard"><h3>Get ' + qRange(paper.secb.length) + ' marked by AI <span class="pill ok">BETA</span></h3>' +
        '<p class="qz-note">When you have finished, take a clear photo of each answer page in order (or scan them into one PDF) and upload them here. ' +
        "Write only your paper code <b>" + esc(paper.code) + "</b> on the sheets, not your name. You get marks and feedback for every part, and your mock total. " +
        "Up to 2 papers a day.</p>" +
        '<label class="mk-drop"><input type="file" accept="image/*,application/pdf" multiple><span>📷 Add answer-sheet photos or a PDF</span></label>' +
        '<div class="mk-files"></div><p class="qz-err" role="alert"></p>' +
        '<button type="button" class="btn primary mk-grade" disabled>Mark my answers →</button><div class="mk-gwait"></div><div class="mk-gres"></div></div>';
      var input = box.querySelector("input[type=file]"), btn = box.querySelector(".mk-grade"), err = box.querySelector(".qz-err");
      var wait = box.querySelector(".mk-gwait");
      function list() {
        box.querySelector(".mk-files").innerHTML = files.map(function (f, i) {
          return '<span class="mk-file">' + (f.type === "application/pdf" ? "📄 " : "🖼 ") + (i + 1) + ". " + esc(f.name.slice(0, 28)) +
            ' <button type="button" data-rm="' + i + '" aria-label="Remove">✕</button></span>';
        }).join("");
        box.querySelectorAll("[data-rm]").forEach(function (b) { b.onclick = function () { files.splice(+b.dataset.rm, 1); list(); }; });
        btn.disabled = !files.length;
      }
      input.onchange = function () { files = files.concat([].slice.call(input.files)); input.value = ""; err.textContent = ""; list(); };
      btn.onclick = function () {
        err.textContent = "";
        if (files.length > 15) { err.textContent = "Please upload at most 15 pages."; return; }
        btn.disabled = true;
        wait.innerHTML = '<p class="mk-spin">Preparing your pages…</p>';
        Promise.all(files.map(encode)).then(function (enc) {
          var size = enc.reduce(function (s, f) { return s + f.data.length; }, 0);
          if (size > 26e6) throw new Error("These files are too large. Please upload fewer or smaller photos, or a smaller PDF.");
          wait.innerHTML = '<p class="mk-spin">Marking your script… this usually takes 1–2 minutes. Please keep this page open.</p><div class="mk-gg"></div>';
          track("caf3_ai_grade_start", { paper: paper.code, pages: enc.length });
          return api(wait.querySelector(".mk-gg"), { action: "grade", paper: { code: paper.code }, files: enc }, "Sign in with Google again to send your answers for marking.");
        }).then(function (d) {
          wait.innerHTML = "";
          showGrade(box, paper, d);
        }).catch(function (e) {
          wait.innerHTML = "";
          err.textContent = (e.message || "Something went wrong. Please try again.") +
            " Meanwhile you can mark yourself below once you have finished writing.";
          var self = root.querySelector(".mk-selfwrap");   // never leave the student stuck when AI marking is down
          if (self) self.open = true;
          btn.disabled = !files.length;
        });
      };
    }

    // A paper whose answers were written (AI-marked or the student confirmed): only then may its model answers be opened.
    function answered(paper) {
      var ps = load(PAPERS, []);
      ps.forEach(function (p) { if (p.code === paper.code) p.done = true; });
      save(PAPERS, ps);
      paper.done = true;
    }

    function showGrade(box, paper, d) {
      var q1 = paper.secA || 0, q1max = paper.mcq.length, grand = q1 + d.total, max = q1max + d.max, pct = Math.round(grand / max * 100);
      var secbPct = d.max ? Math.round(d.total / d.max * 100) : 0, chap = {};
      d.questions.forEach(function (q) { chap[q.ch] = chap[q.ch] || [0, 0]; chap[q.ch][0] += q.marks; chap[q.ch][1] += q.max; });
      var ps = load(PAPERS, []);
      ps.forEach(function (p) { if (p.code === paper.code) { p.secB = d.total + "/" + d.max; p.ai = { total: d.total, max: d.max }; p.done = true; } });
      save(PAPERS, ps);
      send({ type: "attempt", kind: "Mock total (AI-graded written) " + paper.code, chapters: paper.chapters.join(","), mode: "Mock",
        questions: max, correct: grand, pct: pct, seconds: "" });
      track("caf3_ai_grade_done", { paper: paper.code, score_pct: secbPct });
      box.innerHTML = '<div class="mk-aicard mk-graded"><h3>Your AI-marked result</h3>' +
        '<div class="mk-scores"><div><b>' + d.total + " / " + d.max + "</b><small>" + qRange(paper.secb.length) + "</small></div>" +
        "<div><b>" + q1 + " / " + q1max + "</b><small>Question 1</small></div>" +
        '<div class="tot"><b>' + grand + " / " + max + "</b><small>Mock total · " + pct + "%</small></div></div>" +
        (d.legibility === "poor" ? '<p class="qz-timeup">Parts of your script were hard to read, so some marks may be missing. Clearer photos give fairer marks.</p>' : "") +
        (d.overall ? '<p class="mk-overall">' + esc(d.overall) + "</p>" : "") +
        d.questions.map(function (q) {
          return "<details class=mk-q><summary><b>Question " + q.number + "</b> · " + esc(q.topic || "") + '<span>' + q.marks + " / " + q.max + "</span></summary>" +
            q.parts.map(function (p) {
              return '<p><b>(' + esc(p.label) + ") " + p.awarded + "/" + p.max + "</b> " + esc(p.feedback) + "</p>";
            }).join("") + "</details>";
        }).join("") +
        '<div class="qz-actions" style="justify-content:flex-start"><button type="button" class="btn outline mk-pdfa2">Download model answers (PDF)</button></div>' +
        '<p class="qz-note">AI marking is an estimate. Check any mark you disagree with against the model-answer PDF. ' +
        (d.gradesLeft > 0 ? "You can have " + d.gradesLeft + " more paper" + (d.gradesLeft > 1 ? "s" : "") + " marked today." : "That was your last AI marking for today.") +
        ' <a href="' + BASE + 'progress/">See your readiness score →</a></p></div>';
      var a2 = box.querySelector(".mk-pdfa2");
      if (a2) a2.onclick = function () { pdf(paper, true); };
    }

    function sectionA(paper) {
      if (paper.type === "prc") return prcExam(paper);
      var mcqOnly = paper.type === "mcq", n = paper.mcq.length, secs = n * SEC_PER_Q;
      root.innerHTML = '<div class="qz-card mk-intro"><span class="pill ok">' + esc(paper.code) + "</span><h3>" +
        (mcqOnly ? "MCQ-only mock" : "Question 1: Multiple-choice questions") + "</h3>" +
        "<p>" + n + " MCQs from " + esc(chapterLabel(paper.chapters)) + ". You have <b>" + clock(secs) + " minutes</b>; the paper submits itself when time runs out. " +
        (mcqOnly ? "You will see your score and a full review at the end." : "After Question 1 you will download " + qRange(paper.secb.length) + ".") + "</p>" +
        '<button type="button" class="btn primary mk-start">Start ' + (mcqOnly ? "the MCQs" : "Question 1") + " →</button></div>";
      on(root, ".mk-start", function () {
        runQuiz(root, paper.mcq.map(prep), { mode: "test", seconds: secs, label: mcqOnly ? "MCQ mock" : "Q1",
          onFinish: function (r) { afterA(paper, r); } });
      });
    }

    function afterA(paper, r) {
      paper.secA = r.right;
      keep(paper);
      if (paper.type === "mcq") return mcqResult(paper, r);
      track("caf3_mock_secA", { paper: paper.code, score_pct: r.pct });
      send({ type: "attempt", kind: "Mock Q1 (MCQs) " + paper.code, chapters: paper.chapters.join(","), mode: "Mock",
        questions: r.qs.length, correct: r.right, pct: r.pct, seconds: Math.round(r.secs), detail: mcqDetail(r.qs) });

      var total = paper.secb.reduce(function (a, q) { return a + q.marks; }, 0);
      root.innerHTML = '<div class="qz-card qz-result ' + band(r.pct)[0] + '">' +
        (r.timeUp ? '<p class="qz-timeup">Time is up. Question 1 was submitted automatically.</p>' : "") +
        '<span class="pill ok">' + esc(paper.code) + "</span><h3>Question 1 result</h3>" + scoreRing(r) +
        '<p class="qz-meta">Time ' + clock(r.secs) + " · " + esc(chapterLabel(paper.chapters)) + "</p></div>" +
        '<div class="qz-card mk-next"><h3 style="margin-top:0">Now ' + qRange(paper.secb.length) + " (" + total + " marks)</h3>" +
        "<p>Download your paper and write your answers on paper in about " + hrs(round5(paperMin(paper) - paper.mcq.length * SEC_PER_Q / 60)) + ". Then upload photos of your answer sheets " +
        "for AI marking, or mark yourself. The model answers open only after you have written your answers.</p>" +
        '<div class="qz-actions" style="justify-content:flex-start"><button type="button" class="btn primary mk-pdfq">Download ' + qRange(paper.secb.length) + ' (PDF)</button>' +
        "</div>" +
        '<div class="mk-ai"></div>' +
        '<details class="mk-selfwrap"' + (full() ? "" : " open") + "><summary>" + (full() ? "Prefer to mark yourself?" : "Mark yourself") + "</summary>" +
        '<div class="mk-self"><p class="qz-note">Write all your answers first. Then confirm below to open the model answers.</p>' +
        '<button type="button" class="btn outline mk-done">I have finished writing: show the model answers</button>' +
        '<div class="mk-selfopen" hidden><div class="qz-actions" style="justify-content:flex-start"><button type="button" class="btn outline mk-pdfa">Download model answers (PDF)</button></div>' +
        '<label class="qz-field"><span>After marking: your marks for ' + qRange(paper.secb.length) + ' (out of ' + total + ')</span>' +
        '<input type="number" min="0" max="' + total + '" class="mk-secb"></label><button type="button" class="btn outline mk-save">Save my total</button></div></div>' +
        '<p class="mk-total"></p></details><button type="button" class="qz-link mk-new">Build another mock</button></div>' + review(r.qs);
      on(root, ".mk-pdfq", function () { pdf(paper, false); });
      on(root, ".mk-pdfa", function () { pdf(paper, true); });
      on(root, ".mk-done", function () {   // model answers only after the student says the paper is written
        if (!window.confirm("Have you finished writing all your answers? Once you open the model answers, this paper can only be self-marked fairly.")) return;
        answered(paper);
        root.querySelector(".mk-done").hidden = true;
        root.querySelector(".mk-selfopen").hidden = false;
      });
      on(root, ".mk-new", builder);
      aiGrade(root.querySelector(".mk-ai"), paper);
      on(root, ".mk-save", function () {
        var b = Math.max(0, Math.min(total, parseInt(root.querySelector(".mk-secb").value, 10)));
        if (isNaN(b)) return;
        var grand = r.right + b, max = paper.mcq.length + total, pct = Math.round(grand / max * 100);
        root.querySelector(".mk-total").innerHTML = "Your mock total: <b>" + grand + " / " + max + " (" + pct + "%)</b>";
        var ps = load(PAPERS, []);
        ps.forEach(function (p) { if (p.code === paper.code) p.secB = b + "/" + total; });
        save(PAPERS, ps);
        send({ type: "attempt", kind: "Mock total (self-marked written) " + paper.code, chapters: paper.chapters.join(","), mode: "Mock",
          questions: max, correct: grand, pct: pct, seconds: "" });
      });
      wireReview(root, r.qs);
      root.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    // ------------------------------------------------------------ PRC pattern: MCQs, then the structured question, one clock
    function prcExam(paper) {
      var P = PATTERN, part2 = (paper.fs || []).length, big = paper.mcq.filter(function (q) { return q.marks; });
      var n = paper.mcq.length - big.length, parts = paperParts(paper);
      root.innerHTML = '<div class="qz-card mk-intro"><span class="pill ok">' + esc(paper.code) + "</span><h3>" + esc(NAME) + " mock exam</h3>" +
        (parts.length > 1 ? "<p>" + parts.map(function (pt) { return "<b>" + esc(pt.name) + ":</b> " + pt.qs.length + " MCQs (" + pt.qs.length * P.mcqMarks + " marks)"; }).join(" · ") +
          ". In the exam these are two 1-hour tests of the same subject; here they run back to back on one clock.</p>" : "") +
        "<p><b>Part 1:</b> " + n + " MCQs (" + P.mcqMarks + " marks each)" + (big.length ? " and " + big.length + " " + big[0].marks + "-mark question" : "") + "." +
        (part2 ? " <b>Part 2:</b> a structured question (" + P.fsMarks + " marks)." : "") +
        " You have <b>" + hrs(paperMin(paper)) + "</b> for the whole paper, and it submits itself when time runs out." +
        (part2 ? " When you finish the MCQs, press <b>Submit</b> to move on to Part 2." : "") + " Pass mark: 50%.</p>" +
        '<button type="button" class="btn primary mk-start">Start the exam →</button></div>';
      on(root, ".mk-start", function () {
        var t0 = Date.now();
        runQuiz(root, paper.mcq.map(prep), { mode: "test", seconds: paperMin(paper) * 60, label: "Part 1",
          onFinish: function (r) { prcPart2(paper, r, t0); } });
      });
    }

    function prcPart2(paper, r, t0) {
      var q = (paper.fs || [])[0];
      if (!q || r.timeUp) return prcResult(paper, r, q ? fsScore(q, {}) : null, q, t0, r.timeUp);
      var end = t0 + paperMin(paper) * 60000, over = false, timer;
      root.innerHTML = '<div class="qz-card"><div class="qz-top"><span>Part 2 · Structured question</span><span class="qz-timer"></span></div>' + fsForm(q) +
        '<p class="qz-err" role="alert"></p><div class="qz-nav"><button type="button" class="btn primary fs-submit">Submit my paper</button></div></div>';
      function tick() {
        var left = (end - Date.now()) / 1000, el = root.querySelector(".qz-timer");
        if (el) { el.textContent = "⏱ " + clock(left); el.classList.toggle("low", left < 60); }
        if (left <= 0) done(true);
      }
      function done(timeUp) {
        if (over) return;
        over = true;
        clearInterval(timer);
        prcResult(paper, r, fsScore(q, fsValues(root, q)), q, t0, timeUp);
      }
      timer = setInterval(tick, 500);
      tick();
      on(root, ".fs-submit", function () {
        var empty = q.lines.length - Object.keys(fsValues(root, q)).length;
        if (!empty || confirm(empty + " line(s) are empty. Submit anyway?")) done(false);
      });
      root.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function prcResult(paper, r, f, q, t0, timeUp) {
      var per = PATTERN.mcqMarks, mm = 0, mmax = 0;
      r.qs.forEach(function (x) { mmax += x.marks || per; if (isRight(x)) mm += x.marks || per; });
      var parts = paperParts({ mcq: r.qs });
      var tot = mm + (f ? f.marks : 0), max = mmax + (f ? f.max : 0), pct = max ? Math.round(tot / max * 100) : 0, secs = (Date.now() - t0) / 1000;
      paper.secA = r.right;
      paper.secB = f ? f.marks + "/" + f.max : null;
      keep(paper);
      var detail = mcqDetail(r.qs);
      if (f) { detail.secb = {}; detail.secb[q.ch || 10] = [f.marks, f.max]; }
      send({ type: "attempt", kind: "PRC mock " + paper.code, chapters: paper.chapters.join(","), mode: "Mock",
        questions: max, correct: tot, pct: pct, seconds: Math.round(secs), detail: detail });
      track("prc_mock_done", { paper: paper.code, score_pct: pct });
      var b = band(pct);
      root.innerHTML = '<div class="qz-card qz-result ' + b[0] + '">' +
        (timeUp ? '<p class="qz-timeup">Time is up. Your paper was submitted automatically.</p>' : "") +
        '<span class="pill ok">' + esc(paper.code) + '</span><h3>Mock exam result: ' + (pct >= 50 ? "Pass" : "Below the pass mark") + "</h3>" +
        '<div class="qz-ring" style="--p:' + pct + '"><b>' + pct + "%</b><small>" + tot + " / " + max + "</small></div><h3>" + b[1] + "</h3>" +
        '<div class="mk-scores">' + (parts.length > 1 ? parts.map(function (pt) {
          var got = pt.qs.filter(isRight).length;
          return "<div><b>" + got * per + " / " + pt.qs.length * per + "</b><small>" + esc(pt.name) + " (" + got + "/" + pt.qs.length + " correct)</small></div>";
        }).join("") : '<div><b>' + mm + " / " + mmax + "</b><small>Part 1 · MCQs (" + r.right + "/" + r.qs.length + " correct)</small></div>") +
        (f ? "<div><b>" + f.marks + " / " + f.max + "</b><small>Part 2 · structured question</small></div>" : "") +
        '<div class="tot"><b>' + tot + " / " + max + "</b><small>Total · pass mark 50%</small></div></div>" +
        '<p class="qz-meta">Time ' + clock(secs) + " · " + esc(chapterLabel(paper.chapters)) + ' · <a href="' + BASE + 'progress/">See your readiness score</a></p>' +
        '<div class="qz-actions"><button type="button" class="btn primary mk-new">Build another mock</button></div></div>' +
        (f ? fsReview(f, q) : "") + review(r.qs);
      on(root, ".mk-new", builder);
      wireReview(root, r.qs);
      root.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function mcqResult(paper, r) {
      track("caf3_mock_mcq_only", { paper: paper.code, questions: r.qs.length, score_pct: r.pct });
      send({ type: "attempt", kind: "MCQ-only mock " + paper.code, chapters: paper.chapters.join(","), mode: "Mock",
        questions: r.qs.length, correct: r.right, pct: r.pct, seconds: Math.round(r.secs), detail: mcqDetail(r.qs) });
      var b = band(r.pct);
      root.innerHTML = '<div class="qz-card qz-result ' + b[0] + '">' +
        (r.timeUp ? '<p class="qz-timeup">Time is up. Your mock was submitted automatically.</p>' : "") +
        '<span class="pill ok">' + esc(paper.code) + "</span><h3>MCQ-only mock result</h3>" + scoreRing(r) +
        "<h3>" + b[1] + "</h3>" +
        '<p class="qz-meta">Time ' + clock(r.secs) + " · " + esc(chapterLabel(paper.chapters)) + ' · <a href="' + BASE + 'progress/">See your readiness score</a></p>' +
        '<div class="qz-actions"><button type="button" class="btn primary mk-new">Build another mock</button></div></div>' + review(r.qs);
      on(root, ".mk-new", builder);
      wireReview(root, r.qs);
      root.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    // ------------------------------------------------------------ PDF papers (jsPDF, loaded on first use)
    function lib(src) {
      return new Promise(function (ok, fail) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
    }

    function pdf(paper, answers) {
      var ready = window.jspdf && window.jspdf.jsPDF.API.autoTable ? Promise.resolve()
        : lib("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js")
          .then(function () { return lib("https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js"); });
      ready.then(function () { writePdf(paper, answers); track("caf3_mock_pdf", { paper: paper.code, kind: answers ? "answers" : "paper" }); },
        function () { alert("Could not create the PDF. Please check your internet connection and try again."); });
    }

    // Standard PDF fonts only cover Western characters.
    function plain(s) {
      return String(s).replace(/[→⇒]/g, "->").replace(/←/g, "<-").replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/[✔✓]/g, "")
        .replace(/[✘✗]/g, "x").replace(/≠/g, "!=").replace(/×/g, "x").replace(/[^\x00-\xFF‘’“”–—•…€]/g, "");
    }

    function writePdf(paper, answers) {
      var doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
      var W = 210, H = 297, M = 18, y = M, LH = 5.2;
      var navy = [0, 42, 116], qs = paper.secb;
      var total = qs.reduce(function (a, q) { return a + q.marks; }, 0);

      // Faint diagonal "mirakx.com · All rights reserved", drawn once per page before its content so it sits behind the text.
      var marked = {};
      function watermark() {
        var pg = doc.internal.getCurrentPageInfo().pageNumber;
        if (marked[pg]) return;
        marked[pg] = true;
        var a = 35 * Math.PI / 180;
        doc.saveGraphicsState();
        doc.setGState(new doc.GState({ opacity: 0.07 }));
        doc.setTextColor(0, 42, 116);
        doc.setFont("helvetica", "bold");
        [["mirakx.com", 72, 0], ["All rights reserved", 28, 16]].forEach(function (l) {
          doc.setFontSize(l[1]);
          var w = doc.getTextWidth(l[0]);
          // centre each line on the page centre along the 35° baseline, the second line shifted below the first
          var cx = W / 2 + l[2] * Math.sin(a), cy = H / 2 + l[2] * Math.cos(a);
          doc.text(l[0], cx - w / 2 * Math.cos(a), cy + w / 2 * Math.sin(a), { angle: 35 });
        });
        doc.restoreGraphicsState();
      }
      function room(h) { if (y + h > H - 16) { doc.addPage(); y = M; watermark(); } }
      function text(s, o) {
        o = o || {};
        doc.setFont("helvetica", o.bold ? "bold" : o.italic ? "italic" : "normal");
        doc.setFontSize(o.size || 10.5);
        doc.setTextColor.apply(doc, o.color || [20, 27, 51]);
        String(s).split("\n").forEach(function (para) {
          var lines = doc.splitTextToSize(plain(para), W - 2 * M - (o.indent || 0));
          lines.forEach(function (line) { room(LH); doc.text(line, M + (o.indent || 0), y); y += o.lh || LH; });
          y += o.gap != null ? o.gap : 1.6;
        });
      }

      watermark();
      // cover block
      doc.setFillColor.apply(doc, navy);
      doc.rect(0, 0, W, 34, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold"); doc.setFontSize(15);
      doc.text(PAPER_TITLE + ": Mock Examination", M, 14);
      doc.setFont("helvetica", "normal"); doc.setFontSize(10);
      doc.text(answers ? qRange(paper.secb.length) + ": MODEL ANSWERS" : qRange(paper.secb.length) + " (Question 1 MCQs are taken online)", M, 21);
      doc.text("Paper " + paper.code + "  ·  " + plain(chapterLabel(paper.chapters)) + "  ·  " + (me ? plain(me.name) : ""), M, 27);
      y = 44;
      if (!answers) {
        text("Marks: " + total + "    Suggested time: " + hrs(round5(paperMin(paper) - paper.mcq.length * SEC_PER_Q / 60)) + " (this paper is " + (paper.mcq.length + total) +
          " marks in " + hrs(paperMin(paper)) + ", including Question 1).", { bold: true });
        text("Instructions: Answer ALL questions. Read each scenario carefully, relate every point to the facts given, and show the marks you are aiming for in each part. When finished, mark yourself with the model-answer PDF.", { gap: 4 });
      } else {
        text("Use these answers to mark your own script. Award marks only for points you actually made and applied to the scenario. Equivalent valid points also earn credit.", { italic: true, gap: 4 });
      }

      qs.forEach(function (q, k) {
        room(20);
        doc.setDrawColor(18, 138, 84); doc.setLineWidth(0.6); doc.line(M, y, W - M, y); y += 7;
        text("QUESTION " + (k + 2) + "   (" + q.marks + " marks)", { bold: true, size: 12, color: navy, gap: 2 });
        if (!answers && q.scenario) text(q.scenario);
        if (!answers) (q.tables || []).forEach(function (t) {
          if (t.caption) text(t.caption, { bold: true, gap: 1 });
          doc.autoTable({ startY: y, head: [t.headers.map(plain)], body: t.rows.map(function (r) { return r.map(plain); }), margin: { left: M, right: M },
            styles: { fontSize: 9, cellPadding: 1.8 }, headStyles: { fillColor: navy }, theme: "grid", willDrawPage: watermark });
          y = doc.lastAutoTable.finalY + 5;
        });
        if (!answers) text("Required:", { bold: true, gap: 1 });
        q.parts.forEach(function (p) {
          room(12);
          text("(" + p.label + ")  " + p.text.replace(/^\s*Required:\s*/i, "") + "   (" + ("0" + p.marks).slice(-2) + " marks)", { bold: answers, indent: 0, gap: answers ? 1.5 : 2.5 });
          if (answers) text(p.answer, { indent: 6, gap: 3 });
        });
        y += 3;
      });

      var pages = doc.getNumberOfPages();
      for (var i = 1; i <= pages; i++) {
        doc.setPage(i);
        doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(110, 120, 140);
        doc.text("© " + new Date().getFullYear() + " mirakx.com · All rights reserved  ·  " + (AUTHOR ? AUTHOR + "  ·  " : "") + "Paper " + paper.code, M, H - 8);
        doc.text("Page " + i + " of " + pages, W - M, H - 8, { align: "right" });
      }
      doc.save(PAPER_TITLE.split(" ")[0].replace("-", "") + "-Mock-" + paper.code + (answers ? "-Model-Answers" : "-Written-Questions") + ".pdf");
    }
  }

  // ---------------------------------------------------------------- structured questions (PRC)
  function table(t) {
    return '<table class="pg-table"><caption>' + esc(t.caption || "") + "</caption><tr>" + (t.headers || []).map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") + "</tr>" +
      (t.rows || []).map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table>";
  }
  function fsForm(q) {
    return '<div class="fs-q" data-fs="' + esc(q.id) + '"><h3 style="margin-top:0">' + esc(q.title || "Structured question") + " (" + q.marks + " marks)</h3>" +
      "<p>" + esc(q.scenario) + "</p>" + (q.tables || []).map(table).join("") +
      '<p class="qz-note">Enter each amount in rupees, without "Rs." Use a minus sign or brackets for a loss or negative figure.</p><div class="fs-lines">' +
      q.lines.map(function (l, i) {
        var field = l.choices ? '<select data-i="' + i + '"><option value="">Select the correct option</option>' + l.choices.map(function (c, k) {
          return '<option value="' + k + '">' + esc(c) + "</option>"; }).join("") + "</select>"
          : '<input type="text" inputmode="numeric" data-i="' + i + '" autocomplete="off">';
        return '<label class="fs-line"><span>' + esc(l.label) + " <small>(" + l.marks + ")</small></span>" + field + "</label>";
      }).join("") + "</div></div>";
  }
  function fsValues(root, q) {
    var out = {};
    root.querySelectorAll('[data-fs="' + q.id + '"] input, [data-fs="' + q.id + '"] select').forEach(function (inp) { if (inp.value.trim()) out[inp.dataset.i] = inp.value.trim(); });
    return out;
  }
  function fsNum(v) {
    var t = String(v == null ? "" : v).replace(/[,\s]|Rs\.?/gi, ""), m = /^\((\d+(?:\.\d+)?)\)$/.exec(t);
    return t === "" ? null : m ? -Number(m[1]) : isFinite(Number(t)) ? Number(t) : null;
  }
  // Same follow-through rule as logic.js ftMatch: a line built from the student's own earlier figures still scores.
  function fsFt(ft, vals, got, tol) {
    if (!ft) return false;
    var missing = false, expr = String(ft).replace(/L(\d+)/g, function (_, k) { if (vals[k] == null) missing = true; return "(" + vals[k] + ")"; });
    if (missing || !/^[\d.+\-*\/()\s]+$/.test(expr)) return false;
    try { return Math.abs(Function('"use strict";return (' + expr + ")")() - got) <= tol; } catch (e) { return false; }
  }
  function fsScore(q, entries) {
    var marks = 0, max = 0, vals = q.lines.map(function (l, i) { return fsNum((entries || {})[i]); });
    var lines = q.lines.map(function (l, i) {
      var got = vals[i], tol = l.tol != null ? l.tol : 0.5 * Math.pow(10, -((String(l.answer).split(".")[1] || "").length)) + 1e-9,
        ok = got !== null && (l.choices ? got === l.answer : Math.abs(got - l.answer) <= tol || fsFt(l.ft, vals, got, tol));
      if (ok) marks += l.marks;
      max += l.marks;
      return { label: l.label, entered: got, answer: l.answer, choices: l.choices, marks: ok ? l.marks : 0, max: l.marks, ok: ok };
    });
    return { id: q.id, marks: marks, max: max, lines: lines };
  }
  function fsReview(r, q) {
    var n = function (v, l) { return v == null ? "–" : l && l.choices ? esc(l.choices[v] == null ? "–" : l.choices[v]) : Number(v).toLocaleString("en-PK"); };
    return '<div class="qz-card"><h3 style="margin-top:0">Structured question: ' + r.marks + " / " + r.max + " marks</h3>" +
      '<table class="pg-table"><tr><th>Line</th><th>Your answer</th><th>Correct</th><th>Marks</th></tr>' + r.lines.map(function (l) {
        return '<tr class="' + (l.ok ? "ok" : "no") + '"><td>' + esc(l.label) + "</td><td>" + (l.ok ? "✔ " : "✘ ") + n(l.entered, l) + "</td><td>" + n(l.answer, l) + "</td><td>" + l.marks + "/" + l.max + "</td></tr>";
      }).join("") + "</table>" + (q && q.explain ? '<details class="mk-q"><summary>Worked solution</summary><p style="white-space:pre-line">' + esc(q.explain) + "</p></details>" : "") + "</div>";
  }

  // ---------------------------------------------------------------- my progress & readiness
  // Syllabus areas and their exam weightage (ICAP CAF-3: Data 35-45%, Systems 30-40%, Risks 20-30%; mid-points used).
  var AREAS = [{ name: "Data", range: "35–45%", w: 0.40, chs: [1, 2, 3, 4, 5, 6] },
               { name: "Systems", range: "30–40%", w: 0.35, chs: [7, 8, 9, 10, 11, 12, 13] },
               { name: "Risks", range: "20–30%", w: 0.25, chs: [14, 15, 16, 17] }];

  // Per-chapter mastery from the newest attempts: the last ~60 MCQs and last 3 marked Section B questions per chapter.
  // A chapter only counts fully once about 20 questions have been answered, so a few lucky answers can't look "ready".
  function analyse(hist) {
    var st = {}, mcqTotal = 0, papers = 0;
    for (var c = 1; c <= NCH; c++) st[c] = { mc: 0, mn: 0, sm: 0, sx: 0, sp: 0 };
    hist.forEach(function (a) {
      var d = a.detail || {}, mcq = d.mcq;
      if (!mcq && /^Chapter practice/.test(a.kind || "") && +a.chapters) { mcq = {}; mcq[+a.chapters] = [+a.correct || 0, +a.questions || 0]; }
      Object.keys(mcq || {}).forEach(function (ch) {
        var s = st[ch], v = mcq[ch];
        mcqTotal += v[1];
        if (s && s.mn < 60) { s.mc += v[0]; s.mn += v[1]; }
      });
      if (d.secb) papers++;
      Object.keys(d.secb || {}).forEach(function (ch) {
        var s = st[ch], v = d.secb[ch];
        if (s && s.sp < 3) { s.sm += v[0]; s.sx += v[1]; s.sp++; }
      });
    });
    var chapters = Object.keys(st).map(function (ch) {
      var s = st[ch], mcq = s.mn ? s.mc / s.mn : null, sb = s.sx ? s.sm / s.sx : null;
      var mastery = mcq != null && sb != null ? 0.6 * mcq + 0.4 * sb : mcq != null ? mcq : sb != null ? sb : 0;
      var conf = Math.min(1, (s.mn + s.sp * 10) / 20);
      return { ch: +ch, answered: s.mn, mcq: mcq, sb: sb, eff: mastery * conf, conf: conf };
    });
    var areas = AREAS.map(function (A) {
      var v = chapters.filter(function (c) { return A.chs.indexOf(c.ch) >= 0; });
      return { name: A.name, range: A.range, w: A.w, score: v.reduce(function (s, c) { return s + c.eff; }, 0) / v.length };
    });
    var readiness = Math.round(100 * areas.reduce(function (s, a) { return s + a.w * a.score; }, 0));
    return { chapters: chapters, areas: areas, readiness: readiness, mcqTotal: mcqTotal, papers: papers };
  }

  // Photos are shrunk to at most 1800px and re-saved as JPEG; PDFs are sent as they are.
  function encode(f) {
    return new Promise(function (ok, fail) {
      if (f.type === "application/pdf") {
        if (f.size > 15e6) return fail(new Error(f.name + " is larger than 15 MB."));
        var rd = new FileReader();
        rd.onload = function () { ok({ name: f.name, type: f.type, data: String(rd.result).split(",")[1] }); };
        rd.onerror = function () { fail(new Error("Could not read " + f.name + ".")); };
        return rd.readAsDataURL(f);
      }
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function () {
        var k = Math.min(1, 1800 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok({ name: f.name, type: "image/jpeg", data: c.toDataURL("image/jpeg", 0.8).split(",")[1] });
      };
      img.onerror = function () { fail(new Error("Could not read " + f.name + ". Please upload JPG or PNG photos, or a PDF.")); };
      img.src = url;
    });
  }


  // ---------------------------------------------------------------- mocks assigned by the teacher (progress page)
  function fnCall(name, data) {
    return window.firebase.app().functions("asia-south1").httpsCallable(name, { timeout: 300000 })(data)
      .then(function (r) { return r.data; }, function (e) { throw new Error(e.message && e.message !== "internal" ? e.message : "Something went wrong. Please try again."); });
  }

  function assigned(root, back) {
    var box = document.createElement("div");
    box.className = "qz-card";
    box.innerHTML = '<h3 style="margin-top:0">My assigned mocks</h3><p class="mk-spin">Checking for mocks from your teacher…</p>';
    root.insertBefore(box, root.firstChild);
    fnCall("myAssignments", { subject: SUBJECT }).then(function (d) {
      if (!d.assignments.length) { box.remove(); return; }
      box.innerHTML = '<h3 style="margin-top:0">My assigned mocks</h3>' + d.assignments.map(function (a) {
        var late = Date.now() > a.deadline;
        return '<div class="mk-paper"><span><b>' + esc(a.title) + "</b> · " + (a.type === "mcq" ? a.mcqs + " MCQs" : a.type === "prc" ? a.mcqs + " MCQs + " + a.fs + " structured question" : a.mcqs + " MCQs + " + a.secb + " written question" + (a.secb > 1 ? "s" : "")) +
          " · due " + new Date(a.deadline).toLocaleString() + "</span>" +
          (a.result ? "<b>" + a.result.total + "/" + a.result.max + " (" + a.result.pct + "%)</b>"
            : late ? '<b class="qz-err">Deadline passed</b>' : '<button type="button" class="btn primary" data-asg="' + esc(a.id) + '">Start →</button>') + "</div>";
      }).join("");
      box.querySelectorAll("[data-asg]").forEach(function (b) { b.onclick = function () { attempt(root, b.dataset.asg, back); }; });
    }, function (e) { box.innerHTML = '<h3 style="margin-top:0">My assigned mocks</h3><p class="qz-err">' + esc(e.message) + "</p>"; });
  }

  function attempt(root, id, back) {
    waitBox(root, "Loading your mock…");
    fnCall("startAssignment", { id: id }).then(function (d) {
      var p = d.paper, files = [];
      root.innerHTML = '<div class="qz-card"><span class="pill ok">ASSIGNED MOCK</span><h3>' + esc(p.title) + '</h3><p class="qz-note">Due ' + new Date(p.deadline).toLocaleString() +
        ". Answer every MCQ" + (p.secb.length ? ", write " + qRange(p.secb.length) + " on paper, then upload clear photos or a PDF of your answer sheets" : "") +
        ". You get your result as soon as you submit.</p></div>" +
        (p.mcq.length ? '<div class="qz-card"><h3 style="margin-top:0">Question 1: MCQs</h3>' + p.mcq.map(function (q, i) {
          return '<fieldset class="as-q"><legend><b>' + (i + 1) + ".</b> " + esc(q.q) + marksTag(q) + "</legend>" + extras(q) +
            (q.multi ? '<p class="qz-note">Tick every correct option.</p>' : "") + q.options.map(function (o, k) {
            return '<label class="as-opt"><input type="' + (q.multi ? "checkbox" : "radio") + '" name="' + esc(q.id) + '" value="' + k + '"> ' + LETTERS[k] + ". " + esc(o) + "</label>";
          }).join("") + "</fieldset>";
        }).join("") + "</div>" : "") +
        (p.secb.length ? '<div class="qz-card"><h3 style="margin-top:0">' + qRange(p.secb.length) + ' (write on paper)</h3>' + p.secb.map(function (q, i) {
          return '<div class="as-secb"><h4>Question ' + (i + 2) + " · " + esc(q.topic || "") + " (" + q.marks + " marks)</h4>" +
            (q.scenario ? "<p>" + esc(q.scenario) + "</p>" : "") + (q.tables || []).map(function (t) {
              return '<table class="pg-table"><caption>' + esc(t.caption || "") + "</caption><tr>" + (t.headers || []).map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") + "</tr>" +
                (t.rows || []).map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table>";
            }).join("") + q.parts.map(function (pt) { return "<p><b>(" + esc(pt.label) + ")</b> " + esc(pt.text) + " <i>[" + pt.marks + "]</i></p>"; }).join("") + "</div>";
        }).join("") + '<label class="mk-drop"><input type="file" accept="image/*,application/pdf" multiple><span>📷 Add answer-sheet photos or a PDF</span></label><div class="mk-files"></div></div>' : "") +
        (p.fs || []).map(function (q) { return '<div class="qz-card">' + fsForm(q) + "</div>"; }).join("") +
        '<div class="qz-card"><p class="qz-err" role="alert"></p><button type="button" class="btn primary as-submit">Submit for marking →</button>' +
        ' <button type="button" class="qz-link as-back">Back</button><div class="as-wait"></div></div>';
      var err = root.querySelector(".qz-err"), input = root.querySelector("input[type=file]");
      function list() {
        root.querySelector(".mk-files").innerHTML = files.map(function (f, i) {
          return '<span class="mk-file">' + (i + 1) + ". " + esc(f.name.slice(0, 28)) + ' <button type="button" data-rm="' + i + '" aria-label="Remove">✕</button></span>';
        }).join("");
        root.querySelectorAll("[data-rm]").forEach(function (b) { b.onclick = function () { files.splice(+b.dataset.rm, 1); list(); }; });
      }
      if (input) input.onchange = function () { files = files.concat([].slice.call(input.files)); input.value = ""; list(); };
      on(root, ".as-back", back);
      on(root, ".as-submit", function () {
        var answers = {}, missing = 0;
        p.mcq.forEach(function (q) {
          var c = [].map.call(root.querySelectorAll('input[name="' + q.id + '"]:checked'), function (x) { return +x.value; });
          if (c.length) answers[q.id] = q.multi ? c : c[0]; else missing++;
        });
        var fsIn = {};
        (p.fs || []).forEach(function (q) { fsIn[q.id] = fsValues(root, q); });
        err.textContent = "";
        if (missing && !window.confirm(missing + " MCQ(s) are unanswered. Submit anyway?")) return;
        if (p.secb.length && !files.length) { err.textContent = "Please add photos or a PDF of your written answers."; return; }
        if (files.length > 15) { err.textContent = "Please upload at most 15 pages."; return; }
        this.disabled = true;
        var wait = root.querySelector(".as-wait");
        wait.innerHTML = '<p class="mk-spin">' + (p.secb.length ? "Uploading and marking your script… this usually takes 1–2 minutes. Please keep this page open." : "Marking…") + "</p>";
        Promise.all(files.map(encode)).then(function (enc) { return enc.length ? upload("assign-" + id, enc) : []; })
          .then(function (paths) { return fnCall("submitAssignment", { id: id, answers: answers, files: paths, fs: fsIn }); })
          .then(function (r) { result(root, p, r, back); track("caf3_assigned_submit", { pct: r.pct }); },
            function (e) { wait.innerHTML = ""; err.textContent = e.message; root.querySelector(".as-submit").disabled = false; });
      });
    }, function (e) { failed(root, e, back); });
  }

  function result(root, p, r, back) {
    var byId = {};
    p.mcq.forEach(function (q) { byId[q.id] = q; });
    root.innerHTML = '<div class="qz-card qz-result ' + (r.pct >= 60 ? "good" : r.pct >= 40 ? "ok" : "low") + '"><div class="qz-ring" style="--p:' + r.pct + '"><b>' + r.pct +
      "%</b><small>" + r.total + " / " + r.max + "</small></div><h3>" + esc(p.title) + ": submitted</h3>" +
      '<p class="qz-meta">Question 1: ' + r.mcqReview.filter(function (x) { return x.ok; }).length + " / " + r.mcqReview.length +
      (r.secb ? " · " + qRange(p.secb.length) + ": " + r.secb.total + " / " + r.secb.max + " (AI-marked)" : "") + "</p></div>" +
      (r.secb ? '<div class="qz-card"><h3 style="margin-top:0">Written questions feedback</h3>' + (r.secb.overall ? '<p class="mk-overall">' + esc(r.secb.overall) + "</p>" : "") +
        r.secb.perQ.map(function (q) {
          return "<details class=mk-q><summary><b>Question " + q.number + "</b> · " + esc(q.topic || "") + "<span>" + q.marks + " / " + q.max + "</span></summary>" +
            q.parts.map(function (pt) { return "<p><b>(" + esc(pt.label) + ") " + pt.awarded + "/" + pt.max + "</b> " + esc(pt.feedback) + "</p>"; }).join("") + "</details>";
        }).join("") + "</div>" : "") +
      (r.fs || []).map(fsReview).join("") +
      '<div class="qz-card"><h3 style="margin-top:0">' + (PATTERN ? "MCQ review" : "Question 1 review") + "</h3>" + r.mcqReview.map(function (x, i) {
        var q = byId[x.id] || { q: "", options: [] };
        return '<div class="as-rev ' + (x.ok ? "ok" : "bad") + '"><p><b>' + (i + 1) + ".</b> " + esc(q.q) + "</p>" + extras(q) + "<p>" + (x.ok ? "✔ " : "✘ ") +
          (x.chosen == null ? "Not answered" : "Your answer: " + [].concat(x.chosen).map(function (k) { return LETTERS[k]; }).join(", ")) +
          (x.ok ? "" : " · Correct: " + [].concat(x.answer).map(function (k) { return LETTERS[k] + ". " + esc(q.options[k]); }).join("; ")) + "</p>" +
          (x.explain ? '<p class="qz-note">' + esc(x.explain) + "</p>" : "") + "</div>";
      }).join("") + '</div><button type="button" class="btn outline as-back">Back to my progress</button>';
    on(root, ".as-back", back);
  }

  function progress(root) {
    var CH = JSON.parse(document.getElementById("chapters").textContent);
    var info = {};
    CH.forEach(function (c) { info[c.chapter] = c; });
    function pc(x) { return x == null ? "–" : Math.round(x * 100) + "%"; }

    function render(hist) {
      if (!hist.length) {
        root.innerHTML = '<div class="qz-card"><h3 style="margin-top:0">No practice recorded yet</h3><p class="qz-note">Answer some chapter MCQs or sit a mock, ' +
          "and your readiness score will appear here.</p>" + (CH[0] ? '<a class="btn primary" href="' + BASE + CH[0].slug + '/">Start with Chapter 1 →</a>' : "") + "</div>";
        return;
      }
      var r = analyse(hist);
      var band = r.readiness >= 75 ? ["great", "Exam-ready"] : r.readiness >= 60 ? ["good", "Nearly there"]
        : r.readiness >= 40 ? ["ok", "Building up"] : ["low", "Early days"];
      var focus = r.chapters.slice().sort(function (a, b) { return a.eff - b.eff; }).slice(0, 4);
      root.innerHTML =
        '<div class="qz-card qz-result ' + band[0] + '"><div class="qz-ring" style="--p:' + r.readiness + '"><b>' + r.readiness + "</b><small>out of 100</small></div>" +
        "<h3>Exam readiness: " + band[1] + "</h3>" +
        '<p class="qz-meta">Based on ' + r.mcqTotal + " MCQs" + (r.papers ? " and " + r.papers + (PATTERN ? " mock paper" : " AI-marked mock paper") + (r.papers > 1 ? "s" : "") : "") +
        ", weighted by the ICAP syllabus." + (r.mcqTotal < 150 ? " <b>Early estimate:</b> practise more chapters for an accurate score." : "") + "</p>" +
        '<div class="pg-areas">' + r.areas.map(function (a) {
          return '<div><span>' + a.name + " <small>(" + a.range + " of the exam)</small></span><div class=pg-bar><i style=\"width:" + Math.round(a.score * 100) + '%"></i></div><b>' +
            Math.round(a.score * 100) + "%</b></div>";
        }).join("") + "</div></div>" +
        '<div class="qz-card"><h3 style="margin-top:0">Work on these next</h3><div class="pg-focus">' + focus.map(function (c) {
          var why = !c.answered && c.sb == null ? "Not practised yet" : c.conf < 1 ? "Only " + c.answered + " MCQs answered so far"
            : c.sb != null && (c.mcq == null || c.sb < c.mcq) ? (PATTERN ? "Structured questions " : "Written answers ") + pc(c.sb) : "MCQ accuracy " + pc(c.mcq);
          return '<a href="' + BASE + info[c.ch].slug + '/"><b>Chapter ' + c.ch + "</b> " + esc(info[c.ch].title) + "<small>" + why + "</small></a>";
        }).join("") + "</div></div>" +
        '<div class="qz-card"><h3 style="margin-top:0">By chapter</h3><table class="pg-table"><tr><th>Chapter</th><th>MCQs</th><th>MCQ score</th><th>' + SBL + '</th><th>Mastery</th></tr>' +
        r.chapters.map(function (c) {
          return '<tr><td><a href="' + BASE + info[c.ch].slug + '/">' + c.ch + ". " + esc(info[c.ch].title) + "</a></td><td>" + c.answered + "</td><td>" + pc(c.mcq) +
            "</td><td>" + pc(c.sb) + '</td><td><div class="pg-bar"><i style="width:' + Math.round(c.eff * 100) + '%"></i></div></td></tr>';
        }).join("") + "</table></div>" +
        '<div class="qz-card"><h3 style="margin-top:0">Recent activity</h3>' + hist.slice(0, 12).map(function (a) {
          return '<div class="mk-paper"><span>' + (a.t ? new Date(a.t).toLocaleDateString() : "") + " · " + esc(a.kind || "") + "</span><b>" +
            (a.correct != null && a.questions ? a.correct + "/" + a.questions + " (" + a.pct + "%)" : "") + "</b></div>";
        }).join("") + "</div>" +
        '<div class="qz-card"><h3 style="margin-top:0">My mistakes</h3><p class="qz-note">Questions you get wrong are saved here so you can retry them.</p>' +
        '<button type="button" class="btn primary pg-mist">Practise my mistakes</button><div class="pg-mbox"></div></div>' +
        '<p class="qz-note pg-src">Showing your results from all your devices (signed in with Google as ' + esc(me.email) + ").</p>";
      on(root, ".pg-mist", mistakes);
    }

    function mistakes() {
      var box = root.querySelector(".pg-mbox"), btn = root.querySelector(".pg-mist");
      btn.disabled = true;
      box.innerHTML = '<p class="mk-spin">Loading your mistakes…</p><div class="pg-mg"></div>';
      api(box.querySelector(".pg-mg"), { action: "mistakes" }, "Sign in with Google to see your mistakes.").then(function (d) {
        btn.disabled = false;
        if (!d.questions.length) { box.innerHTML = '<p class="qz-note">No mistakes saved yet. Questions you get wrong from today are collected here so you can retry them.</p>'; return; }
        box.innerHTML = "";
        runQuiz(root, d.questions.map(prep), { mode: "learn", label: "My mistakes", onFinish: function (r) {
          root.innerHTML = '<div class="qz-card qz-result">' + (r.qs.length ? scoreRing(r) : "") + "<h3>Mistakes practice finished</h3>" +
            '<div class="qz-actions"><button type="button" class="btn primary pg-back">Back to my progress</button></div></div>' + review(r.qs);
          on(root, ".pg-back", start);
          wireReview(root, r.qs);
        } });
      }, function (e) { btn.disabled = false; box.innerHTML = '<p class="qz-err">' + esc(e.message) + "</p>"; });
    }

    // Messages and practice tasks from the student's teacher (set in the admin panel); nothing shows when there are none.
    function inbox() {
      fnCall("myInbox", { subject: SUBJECT }).then(function (d) {
        if (d.tasks.length) {
          var tb = document.createElement("div");
          tb.className = "qz-card";
          tb.innerHTML = '<h3 style="margin-top:0">My tasks</h3><p class="qz-note">Set by your teacher. Progress updates by itself as you answer MCQs in each chapter.</p>' +
            d.tasks.map(function (t) {
              var late = !t.done && Date.now() > t.deadline;
              return '<div class="mk-paper"><span><b>Answer ' + t.n + " MCQs in " + (t.chapters.length > 1 ? "each of these chapters" : "this chapter") + "</b> · due " + new Date(t.deadline).toLocaleString() +
                (t.note ? "<br>" + esc(t.note) : "") + "<br>" + t.chapters.map(function (c) {
                  var got = Math.min(t.progress[c] || 0, t.n), ch = info[c];
                  return (ch ? '<a class="qz-link" href="' + BASE + ch.slug + '/">Chapter ' + c + "</a>" : "Chapter " + c) + ": " + got + "/" + t.n + (got >= t.n ? " ✔" : "");
                }).join(" · ") + "</span>" + (t.done ? "<b>Done ✔</b>" : late ? '<b class="qz-err">Deadline passed</b>' : "") + "</div>";
            }).join("");
          root.insertBefore(tb, root.firstChild);
        }
        if (d.messages.length) {
          var mb = document.createElement("div");
          mb.className = "qz-card";
          mb.innerHTML = '<h3 style="margin-top:0">From your teacher</h3>' + d.messages.map(function (m) {
            return '<div class="mk-paper"><span>' + esc(m.text).replace(/\n/g, "<br>") + "</span><small>" + new Date(m.at).toLocaleDateString() + "</small></div>";
          }).join("");
          root.insertBefore(mb, root.firstChild);
        }
      }, function () { /* an inbox problem must never hide the student's progress */ });
    }

    // The readiness score is part of full access; free students see the full-access card.
    function start() {
      if (!ENDPOINT || !GCLIENT) return;
      if (!ready()) return register(root, start);
      api(waitBox(root, "Loading your progress…"), { action: "me" }, "Sign in with Google to see your progress.").then(function (d) { render(d.attempts); assigned(root, start); inbox(); },
        function (e) {
          if (e.code !== "locked") return failed(root, e, start);
          root.innerHTML = lockCard("Your exam readiness score is part of full access", "With full access, this page turns all your practice and " +
            "marked mock papers into one readiness score out of 100, weighted by the ICAP syllabus, and shows the chapters to work on next.");
          wireAccess(root);
        });
    }

    start();
  }

  // ---------------------------------------------------------------- daily challenge
  function daily(root) {
    var NM = root.dataset.subjectName || NAME;
    start();
    function streakText(s) { return "Streak: " + s.current + " day" + (s.current === 1 ? "" : "s") + " (best " + s.best + ")"; }
    // Signed-in students get today's flow; everyone else tries the set first and signs in afterwards to save it.
    var PEND = KP + "dailyPending";
    function start() {
      fb().then(function () {
        if (!user) return guest();
        if (!ready()) return register(root, start);
        api(waitBox(root, "Loading today's challenge…"), { action: "daily" }, "Sign in with Google to take today's challenge.")
          .then(show, function (e) { failed(root, e, start); });
      }, guest);
    }
    function pending(date) {
      try { var p = JSON.parse(sessionStorage.getItem(PEND) || "null"); return p && p.date === date ? p.answers : null; } catch (e) { return null; }
    }
    function guestQ(q) {   // placeholder answers (same count) so prep() sets up single/multi; the real ones arrive after submitting
      var c = {}, k, a = [];
      for (k in q) c[k] = q[k];
      for (k = 0; k < (q.answerCount || 0); k++) a.push(-1);
      c.answer = q.answerCount ? a : -1;
      c.explain = "";
      return c;
    }
    function guest() {
      waitBox(root, "Loading today's challenge…");
      call({ action: "daily" }).then(function (d) {
        if (!d.guest) return show(d);
        var n = d.questions.length;
        root.innerHTML = '<div class="qz-card qz-daily"><span class="pill ok">DAILY CHALLENGE</span><h3>' + esc("Today's " + n + "-question challenge · " + d.date) + "</h3>" +
          "<p>Try it now, no sign-in needed. Answer all " + n + " questions, then submit to see your score and the explanations. " +
          "Sign in afterwards (free) to save your score and start a streak.</p>" +
          '<button type="button" class="btn primary dl-go">Start today\'s challenge →</button></div>';
        on(root, ".dl-go", function () {
          track("daily_start", { subject: SUBJECT, guest: 1 });
          runQuiz(root, d.questions.map(function (q) { return prep(guestQ(q)); }),
            { mode: "test", seconds: n * SEC_PER_Q, label: "Daily challenge", onFinish: function (r) { guestDone(d, r); } });
        });
      }, function (e) { failed(root, e, start); });
    }
    function guestDone(d, r) {
      var answers = {};
      r.qs.forEach(function (x) { if (has(x)) answers[x.id] = orig(x); });
      function check() {
        waitBox(root, "Marking your answers…");
        call({ action: "dailyCheck", date: d.date, answers: answers }).then(function (res) {
          var by = {};
          res.review.forEach(function (k) { by[k.id] = k; });
          r.qs.forEach(function (x) {
            var k = by[x.id];
            if (!k) return;
            x.explain = k.explain;
            x.answer = x.multi ? k.answer.map(function (a) { return x.order.indexOf(a); }).sort() : x.order.indexOf(k.answer);
          });
          try { sessionStorage.setItem(PEND, JSON.stringify({ date: d.date, answers: answers })); } catch (e) { /* private mode: saving still works in this visit */ }
          var pct = res.total ? Math.round(res.correct / res.total * 100) : 0, b = band(pct);
          track("daily_done", { subject: SUBJECT, score_pct: pct, guest: 1 });
          root.innerHTML = '<div class="qz-card qz-result ' + b[0] + '">' + (r.timeUp ? '<p class="qz-timeup">Time is up. Your answers were submitted automatically.</p>' : "") +
            scoreRing({ pct: pct, right: res.correct, qs: { length: res.total } }) + "<h3>" + b[1] + "</h3>" + share({ right: res.correct, n: res.total }) + "</div>" +
            '<div class="qz-card qz-save"><h3 style="margin-top:0">Save your score and start a streak</h3>' +
            "<p>Sign in with Google (free) to save today's score, keep a daily streak and track your " + esc(NM) + " progress. A new set opens every midnight, Pakistan time.</p>" +
            '<button type="button" class="btn primary dl-save">Sign in to save my score →</button></div>' + review(r.qs);
          wireCopy(root);
          wireReview(root, r.qs);
          on(root, ".dl-save", function () { register(root, function () { saved(d.date, answers); }); });
          root.scrollIntoView({ behavior: "smooth", block: "start" });
        }, function (e) { failed(root, e, check); });
      }
      check();
    }
    function saved(date, answers) {   // the guest's answers, now saved to the streak by the usual signed-in call
      api(waitBox(root, "Saving your score…"), { action: "dailyDone", date: date, answers: answers }, "Sign in with Google to save your score.").then(function (res) {
        try { sessionStorage.removeItem(PEND); } catch (e) { /* nothing to clear */ }
        root.innerHTML = '<div class="qz-card qz-daily"><span class="pill ok">SAVED</span><h3>' + esc("Today's score: " + res.correct + " / " + res.total) + "</h3>" +
          "<p>" + streakText(res.streak) + " · Come back tomorrow for a new set.</p>" + share({ right: res.correct, n: res.total }) + "</div>";
        wireCopy(root);
      }, function (e) { failed(root, e, function () { saved(date, answers); }); });
    }
    function share(r) {
      var t = "I scored " + r.right + "/" + r.n + " on today's " + NM + " challenge on ca.mirakx.com";
      return shareLinks(t + ": " + pageUrl(), "My " + NM + " daily challenge", t + "\n\n" + pageUrl());
    }
    function show(d) {
      var n = d.questions.length, s = d.streak, head = "Today's " + n + "-question challenge · " + d.date + " · " + streakText(s);
      if (s.doneToday) {
        var ls = s.lastScore;
        root.innerHTML = '<div class="qz-card qz-daily"><span class="pill ok">DAILY CHALLENGE</span><h3>' + esc(head) + "</h3>" +
          (ls ? "<p>Today's score: <b>" + ls.correct + " / " + ls.total + "</b></p>" : "") + "<p>Come back tomorrow for a new set.</p>" +
          (ls ? share({ right: ls.correct, n: ls.total }) : "") + "</div>";
        wireCopy(root);
        return;
      }
      var p = pending(d.date);
      if (p) return saved(d.date, p);
      root.innerHTML = '<div class="qz-card qz-daily"><span class="pill ok">DAILY CHALLENGE</span><h3>' + esc(head) + "</h3>" +
        "<p>Answer all " + n + " questions, then submit. Answers and explanations appear after you submit.</p>" +
        '<button type="button" class="btn primary dl-go">Start today\'s challenge →</button></div>';
      on(root, ".dl-go", function () {
        track("daily_start", { subject: SUBJECT });
        runQuiz(root, d.questions.map(prep), { mode: "test", seconds: n * SEC_PER_Q, label: "Daily challenge", onFinish: function (r) { done(d, r); } });
      });
    }
    function done(d, r) {
      var answers = {};
      r.qs.forEach(function (x) { if (has(x)) answers[x.id] = orig(x); });
      function submit() {
        api(waitBox(root, "Marking your answers…"), { action: "dailyDone", date: d.date, answers: answers }, "Sign in with Google to submit your answers.").then(function (res) {
          var pct = res.total ? Math.round(res.correct / res.total * 100) : 0, b = band(pct);
          track("daily_done", { subject: SUBJECT, score_pct: pct });
          root.innerHTML = '<div class="qz-card qz-result ' + b[0] + '">' + (r.timeUp ? '<p class="qz-timeup">Time is up. Your answers were submitted automatically.</p>' : "") +
            scoreRing({ pct: pct, right: res.correct, qs: { length: res.total } }) + "<h3>" + b[1] + "</h3>" +
            '<p class="qz-meta">' + streakText(res.streak) + " · Come back tomorrow for a new set.</p>" + share({ right: res.correct, n: res.total }) + "</div>" + review(r.qs);
          wireCopy(root);
          wireReview(root, r.qs);
          root.scrollIntoView({ behavior: "smooth", block: "start" });
        }, function (e) { failed(root, e, submit); });
      }
      submit();
    }
  }

  // ---------------------------------------------------------------- computation drills (CAF-1): figures typed in, marked line by line
  // with own-figure follow-through; the worked solution opens after checking.
  function drills(root) {
    var CH = +root.dataset.ch, list = null, KEY = KP + "drills" + CH;
    function menu() {
      var done = load(KEY, {});
      root.innerHTML = '<div class="qz-card"><h3 style="margin-top:0">Computation &amp; journal drills</h3><p class="qz-note">Exam-style workings: type each ' +
        "figure (or pick the account), then check. Later lines get the marks when they follow correctly from your own earlier figures, as in ICAP marking.</p>" +
        '<div class="c3-drills">' + list.map(function (q, i) {
          var best = done[q.id];
          return '<button type="button" class="btn outline" data-d="' + i + '">' + esc(q.title) + " · " + q.marks + " marks" + (best != null ? " · best " + best + "/" + q.marks : "") + "</button>";
        }).join("") + "</div></div>";
      root.querySelectorAll("[data-d]").forEach(function (b) { b.onclick = function () { one(list[+b.dataset.d]); }; });
    }
    function one(q) {
      root.innerHTML = '<div class="qz-card">' + fsForm(q) + '<div class="btns" style="margin-top:14px"><button type="button" class="btn primary dr-check">Check my answer</button>' +
        '<button type="button" class="btn ghost dr-back">All drills</button></div></div>';
      on(root, ".dr-back", menu);
      on(root, ".dr-check", function () {
        var r = fsScore(q, fsValues(root, q)), done = load(KEY, {});
        done[q.id] = Math.max(done[q.id] || 0, r.marks); save(KEY, done);
        send({ type: "attempt", kind: "Drill " + q.id, chapters: String(CH), mode: "Drill", questions: r.max, correct: r.marks, pct: r.max ? Math.round(r.marks / r.max * 100) : 0 });
        root.innerHTML = fsReview(r, q) + '<div class="btns"><button type="button" class="btn primary dr-again">Try it again</button><button type="button" class="btn ghost dr-back">All drills</button></div>';
        on(root, ".dr-again", function () { one(q); });
        on(root, ".dr-back", menu);
        root.scrollIntoView({ behavior: "smooth" });
      });
    }
    root.innerHTML = '<div class="qz-card"><h3 style="margin-top:0">Computation &amp; journal drills</h3><p class="qz-note">Sign in to open the drills for this chapter (free).</p><div class="dr-box"></div></div>';
    api(root.querySelector(".dr-box"), { action: "drills", ch: CH }, "Sign in with Google to open the drills. It's free.").then(function (d) {
      list = d.questions || [];
      if (!list.length) { root.innerHTML = ""; return; }
      menu();
    }, function (e) { root.querySelector(".dr-box").innerHTML = '<p class="qz-err">' + esc(e.message) + "</p>"; });
  }

  // ---------------------------------------------------------------- start
  var q = document.getElementById("quiz"), m = document.getElementById("mock"), pg = document.getElementById("progress"), dl = document.querySelector(".c3-daily");
  var dr = document.getElementById("drills"), host = q || m || pg || dl || dr;
  try { FBCONF = host && host.dataset.firebase ? JSON.parse(host.dataset.firebase) : null; } catch (e) { FBCONF = null; }
  if (FBCONF && /^(ca|cisa)\.mirakx\.com$/.test(location.hostname)) FBCONF.authDomain = location.hostname;   // Google sign-in shows our own address; these sites are on Firebase Hosting, which serves /__/auth/
  SUBJECT = host ? host.dataset.subject || "" : "";
  try {
    var cfg = host && host.dataset.cfg ? JSON.parse(host.dataset.cfg) : null;
    VIDEO = (host && host.dataset.video) || "";
    if (cfg) {
      BASE = cfg.base; NAME = cfg.name; KP = SUBJECT + ":"; NCH = cfg.nch; PATTERN = cfg.pattern || null; TABLES = cfg.tables || ""; if (cfg.sizes) SIZES = cfg.sizes; SBL = cfg.sbLabel || SBL; REG_OPT = !!cfg.regOptional; if (cfg.fsChapters) FS_CHS = cfg.fsChapters; if (cfg.fsName) FS_NAME = cfg.fsName;
      if (cfg.areas) AREAS = cfg.areas;
      if (cfg.paperTitle) PAPER_TITLE = cfg.paperTitle;
      HARD = !!cfg.hard;   // the bank has exam-level ("hard") items: offer a hard-only practice set
      if (cfg.author != null) AUTHOR = cfg.author;   // e.g. "CAF-1 Financial Accounting and Reporting" on the mock PDF
      if (cfg.secbMarks) SECB_MARKS = cfg.secbMarks;   // CAF-1: Q1 10 MCQs + 90 written marks in 3h15m
      if (cfg.minutes) FULL_MIN = cfg.minutes;
      if (cfg.mcqCount) MCQ_COUNT = cfg.mcqCount;
    }
  } catch (e) { }
  ENDPOINT = GCLIENT = FBCONF ? "firebase" : "";   // older checks only test that a backend is configured
  if (q) practice(q);
  if (m) mock(m);
  if (pg) progress(pg);
  if (dl) daily(dl);
  if (dr) drills(dr);
})();
