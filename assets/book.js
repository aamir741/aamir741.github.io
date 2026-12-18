/* Free books. CISA (mirakx.com/learn/cisa): bookLead emails the PDF as an attachment (typed address or Google sign-in);
   the CISA Cheat Sheet (data-book="cisacheat") is emailed as a personal 7-day download link.
   ICAP study guides (dialog data-book="caf3", ...): Google sign-in is required, the request also enrolls the student in the
   subject's exam prep, and the guide is emailed as a 7-day download link. Report: /admin/#book. */
(function () {
  "use strict";
  var FN = "https://asia-south1-mirakx-35901.cloudfunctions.net/", PAGE = "https://cisa.mirakx.com/";
  var FBCONF = { apiKey: "AIzaSyAA-ddrw3baU8EGPIZgSay0gOFqQi1ScOs", authDomain: "mirakx-35901.firebaseapp.com", projectId: "mirakx-35901",
    appId: "1:513880017632:web:42705981297f201b26de85" };
  if (FBCONF && /^(ca|cisa)\.mirakx\.com$/.test(location.hostname)) FBCONF.authDomain = location.hostname;   // Google sign-in shows our own address; these sites are on Firebase Hosting, which serves /__/auth/
  var SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
  var dlg = document.getElementById("bookdlg");
  if (!dlg) return;
  var DEFAULT = dlg.dataset.book || "cisa", BOOK = DEFAULT, ICAP = BOOK !== "cisa", user = null;
  if (dlg.dataset.page) PAGE = dlg.dataset.page;
  var form = document.getElementById("bkform"), msg = document.getElementById("bkmsg"), btn = form.querySelector("button[type=submit]"), label = btn.textContent;
  var src = form.elements.source, other = document.getElementById("bkother"), gbtn = document.getElementById("bkgoogle"), idToken = null;
  // returning readers: email first; a known reader (same track) gets the book at once, a new one sees the rest of the form
  var more = document.getElementById("bkmore"), full = ICAP || !more;
  try { if (!ICAP && !form.elements.email.value) form.elements.email.value = localStorage.getItem("mx_book_email") || ""; } catch (e) { }
  function remember(email) { try { if (!ICAP && email) localStorage.setItem("mx_book_email", email); } catch (e) { } }

  function call(name, data) {
    return fetch(FN + name, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: data }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j.error) throw new Error(j.error.message || "Something went wrong. Please try again."); return j.result; });
  }
  function track(type) { call("bookEvent", { type: type, book: BOOK }).catch(function () { }); }
  // "cisamock" reuses the CISA form: only the wording changes (the CISA study guide is the default)
  var copy = { h: document.querySelector("#bkintro h2"), p: document.querySelector("#bkintro p"), img: document.querySelector("#bkintro img"),
    sh: document.querySelector("#bksent h2"), sp: document.querySelector("#bksent p"), v: document.getElementById("bkverified") };
  var orig = { h: copy.h.textContent, p: copy.p.textContent, sh: copy.sh.textContent, sp: copy.sp.innerHTML, v: copy.v.textContent, img: copy.img.getAttribute("src") };
  // the cheat sheet goes out as a personal 7-day download link, never an attachment
  var ALT = {
    cisamock: { h: "Get your free CISA Mock Exam 1", p: "Enter your details, or continue with Google, and we'll email the mock exam PDF to you straight away.",
      img: "/assets/cisa-mock-exam-1-cover.jpg", sh: "The mock exam is on its way", sp: "Thank you for your interest! We've emailed the <b>CISA Mock Exam 1</b> (PDF) to <b data-email></b>.",
      what: "the mock exam", label: "Send me the mock exam" },
    cisacheat: { h: "Get your free CISA Cheat Sheet", p: "Enter your details, or continue with Google, and we'll email you a personal download link straight away.",
      img: "/assets/cisa-cheat-sheet-cover.jpg", sh: "Check your email", sp: "Thank you! We've emailed your personal download link for the <b>CISA Cheat Sheet</b> to <b data-email></b>. The link works for 7 days.",
      what: "the download link", label: "Email me the cheat sheet" } };
  function setBook(b) {
    BOOK = b;
    var m = ALT[b];
    copy.h.textContent = m ? m.h : orig.h;
    copy.p.textContent = m ? m.p : orig.p;
    copy.img.setAttribute("src", m ? m.img : orig.img);
    copy.sh.textContent = m ? m.sh : orig.sh;
    copy.sp.innerHTML = m ? m.sp : orig.sp;
    copy.v.textContent = m ? orig.v.replace("the book", m.what) : orig.v;
    label = m ? m.label : "Send me the book";
    btn.textContent = label;
  }
  function show(id) {
    ["bkform", "bksent"].forEach(function (x) { document.getElementById(x).hidden = x !== id; });
    document.getElementById("bkintro").hidden = id !== "bkform";
    if (!dlg.open) dlg.showModal();
    if (id === "bkform") useSignedIn();
  }

  try { if (!sessionStorage.getItem("mx_" + BOOK + "_visit")) { sessionStorage.setItem("mx_" + BOOK + "_visit", "1"); track("visit"); } } catch (e) { track("visit"); }

  var q = new URLSearchParams(location.search);
  try { localStorage.removeItem("mx_cisa_book_t"); } catch (e) { }   // left over from the old download links

  src.onchange = function () { other.hidden = src.value !== "Other"; };
  // city / institute dropdowns: "Other (type it)" reveals a text box
  form.querySelectorAll("select[data-pick]").forEach(function (sel) {
    sel.onchange = function () { form.querySelector("[data-other=" + sel.name + "]").hidden = sel.value !== "Other (type it)"; };
  });
  function picked(n) { var v = form.elements[n].value; return v === "Other (type it)" ? form.elements[n + "Other"].value.trim() : v; }
  // the exam-prep question follows the chosen paper; papers without exam prep yet become a demand question
  var use = document.getElementById("bkuse");
  if (use && form.elements.paper) form.elements.paper.onchange = function () {
    var p = form.elements.paper.value;
    use.textContent = use.dataset.live.split(",").indexOf(p) >= 0 ? "Will you use the free " + p + " exam prep (MCQs, mock exams)?"
      : "Would you use a free " + p + " exam prep (MCQs, mock exams) if we add it?";
  };
  document.querySelectorAll("a[data-book]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      if (!ICAP) setBook(a.dataset.book || DEFAULT);
      track("formOpen");
      show("bkform");
    });
  });
  // links to /...#study-guide or /#book (menu, slider, floating tiles) open the form straight away, also when already on that page
  function openFromHash() {
    var h = location.hash;
    if (h === (ICAP ? "#study-guide" : "#book")) { track("formOpen"); show("bkform"); }
    if (!ICAP && h === "#mock") { setBook("cisamock"); track("formOpen"); show("bkform"); }
    if (!ICAP && h === "#get-cheat-sheet") { setBook("cisacheat"); track("formOpen"); show("bkform"); }   // "Get the free mock exam" in the guide emails
  }
  openFromHash();
  window.addEventListener("hashchange", openFromHash);
  dlg.addEventListener("close", function () { if (/^#(book|mock|get-cheat-sheet|study-guide)$/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search); });
  dlg.querySelector(".x").onclick = function () { dlg.close(); };
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });   // click on the backdrop
  document.getElementById("bkchange").onclick = function () { show("bkform"); form.elements.email.focus(); };

  // Continue with Google: fills name and email from a verified Google account.
  function script(s) { return new Promise(function (ok, no) { var el = document.createElement("script"); el.src = s; el.onload = ok; el.onerror = no; document.head.appendChild(el); }); }
  function sdk() {
    return (window.firebase && window.firebase.auth ? Promise.resolve() : script(SDK + "firebase-app-compat.js").then(function () { return script(SDK + "firebase-auth-compat.js"); }))
      .then(function () { if (!window.firebase.apps.length) window.firebase.initializeApp(FBCONF); return window.firebase.auth(); });
  }
  // Already signed in on this site (practice pages, earlier request): use that Google account, don't ask again.
  // Each time the form opens, ask the server first: a book this reader already has is never re-sent without a click.
  var autoTried = false;
  function sentTo() { try { return (JSON.parse(localStorage.getItem("mx:sent")) || {})[BOOK] || ""; } catch (e) { return ""; } }
  function useSignedIn() {
    if (user) {   // signed in earlier on this page (another book, or reopened)
      msg.textContent = "Using your Google sign-in…";
      user.getIdToken().then(function (t) { idToken = t; msg.textContent = ""; quick(true); }, function () { msg.textContent = ""; });
      return;
    }
    var signed = null; try { signed = JSON.parse(localStorage.getItem(ICAP ? "mx:signed" : "mx:gsigned")); } catch (e) { }
    if (signed !== 1) {   // email readers (CISA): this browser already got this book at the saved address
      var had = !ICAP && sentTo();
      if (had && had === form.elements.email.value.trim()) haveView(had);
      return;
    }
    if (autoTried) return;
    autoTried = true;
    msg.textContent = "Using your Google sign-in…";
    sdk().then(function (auth) { return new Promise(function (ok) { var off = auth.onAuthStateChanged(function (u) { off(); ok(u); }); }); })
      .then(function (u) { if (!u) { msg.textContent = ""; return; } return u.getIdToken().then(function (t) { signedIn([u, t], true); }); })
      .catch(function () { msg.textContent = ""; });
  }
  gbtn.onclick = function () {
    msg.textContent = "";
    sdk().then(function (auth) {
        var p = new window.firebase.auth.GoogleAuthProvider();
        p.setCustomParameters({ prompt: "select_account" });
        return auth.signInWithPopup(p);
      })
      .then(function (r) { return r.user.getIdToken().then(function (t) { return [r.user, t]; }); })
      .then(function (x) { signedIn(x, true); }, function (e) { if (e && e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") msg.textContent = "Google sign-in didn't work. You can type your details instead."; });
  };
  function signedIn(x, auto) {
        msg.textContent = "";
        idToken = x[1];
        user = x[0];
        form.elements.name.value = x[0].displayName || form.elements.name.value;
        form.elements.email.value = x[0].email;
        form.elements.email.readOnly = true;
        gbtn.hidden = true; if (document.getElementById("bkor")) document.getElementById("bkor").hidden = true;
        document.getElementById("bkverified").hidden = false;
        if (!ICAP) {   // cisanav.js shows the name badge from this
          try { localStorage.setItem("mx:gsigned", "1"); localStorage.setItem("mx:cisaMe", JSON.stringify({ name: x[0].displayName || "", email: x[0].email })); } catch (e) { }
          if (window.mxCisaWho) window.mxCisaWho();
        }
        quick(auto);
  }
  function rememberPaper() {   // nav.js shows the student's level and papers from this
    if (!ICAP || !/^(prc|caf)\d$/.test(BOOK)) return;
    try { var a = JSON.parse(localStorage.getItem("mx:papers")) || []; if (a.indexOf(BOOK) < 0) { a.push(BOOK); localStorage.setItem("mx:papers", JSON.stringify(a)); } localStorage.setItem("mx:signed", "1"); } catch (e) { }
    if (window.mxNavWho) window.mxNavWho();
  }

  // Already sent earlier: say so, and send again only when the student asks (old links expire after 7 days).
  var resend = null;
  function haveView(email) {
    btn.disabled = false; btn.textContent = label;
    copy.sh.textContent = "We've already sent you this";
    copy.sp.innerHTML = "We emailed it to <b></b> earlier. Search your inbox (and Spam) for <b>mirakx</b>. If you can't find it" + (ICAP ? " or the link has expired" : "") + ", send it again.";
    copy.sp.querySelector("b").textContent = email;
    if (!resend) {
      resend = document.createElement("button"); resend.type = "button"; resend.className = "btn primary"; resend.style.marginTop = "6px";
      resend.onclick = function () { resend.disabled = true; resend.textContent = "Sending…"; quick(); };
      copy.sp.parentNode.insertBefore(resend, copy.sp.nextSibling);
    }
    resend.hidden = false; resend.disabled = false; resend.textContent = "Send it again";
    document.getElementById("bkagain").hidden = true;
    show("bksent");
  }
  function sentView(email, again) {
    btn.disabled = false; btn.textContent = label;
    if (resend && !resend.hidden) { resend.hidden = true; if (ICAP) { copy.sh.textContent = orig.sh; copy.sp.innerHTML = orig.sp; } else setBook(BOOK); }
    try { var m = JSON.parse(localStorage.getItem("mx:sent")) || {}; m[BOOK] = email; localStorage.setItem("mx:sent", JSON.stringify(m)); } catch (e) { }
    document.querySelector("#bksent [data-email]").textContent = email;
    document.getElementById("bkagain").hidden = !again;
    remember(email);
    show("bksent");
  }
  // step 1: email (or Google) only
  function quick(check) {
    var f = form.elements, utm = ["utm_source", "utm_medium", "utm_campaign"].map(function (k) { return q.get(k); }).filter(Boolean).join(" / ");
    if (!idToken && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim())) { msg.textContent = "Please enter a valid email address."; return; }
    if (ICAP && !idToken) { msg.textContent = "Please continue with Google first."; return; }
    msg.textContent = ""; btn.disabled = true; btn.textContent = "Checking…";
    call("bookLead", { book: BOOK, idToken: idToken, email: f.email.value, quick: true, check: check === true, website: f.website.value, utm: utm, referrer: document.referrer })
      .then(function (r) {
        if (r.need) {   // first time on this track: ask for the details
          full = true; btn.disabled = false; btn.textContent = label;
          if (ICAP) { document.getElementById("bkafter").hidden = false; f.phone.focus(); }
          else { more.hidden = false; (f.name.value ? src : f.name).focus(); }
          return;
        }
        if (r.have) return haveView(r.email);
        if (r.profile && user) { try { localStorage.setItem("caf3:student", JSON.stringify(Object.assign({}, r.profile, { google: true, id: "G" + user.uid }))); } catch (e) { } rememberPaper(); }
        sentView(r.email || f.email.value.trim(), r.again);
      }, function (err) {
        msg.textContent = /fetch|network/i.test(err.message) ? "We couldn't reach the server. Please check your connection and try again." : err.message;
        btn.disabled = false; btn.textContent = label;
        if (resend && !resend.hidden) { resend.disabled = false; resend.textContent = "Couldn't send. Try again"; }
      });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = form.elements;
    if (!full) return quick();
    if (ICAP) return icapSubmit(f);
    if (!f.name.value.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim())) { msg.textContent = "Please enter your name and a valid email address."; return; }
    if (!src.value) { msg.textContent = "Please tell us how you heard about the book."; return; }
    var prep = form.querySelector("input[name=certprepx]:checked");
    var utm = ["utm_source", "utm_medium", "utm_campaign"].map(function (k) { return q.get(k); }).filter(Boolean).join(" / ");
    msg.textContent = ""; btn.disabled = true; btn.textContent = "Sending…";
    call("bookLead", {
      book: BOOK, idToken: idToken, name: f.name.value, email: f.email.value, phone: f.phone.value, source: src.value, sourceOther: f.sourceOther.value,
      certprepx: prep ? prep.value : "", liveSessions: f.liveSessions.checked, updates: f.updates.checked,
      website: f.website.value, utm: utm, referrer: document.referrer
    }).then(function (r) {
      sentView(r.email || f.email.value.trim(), r.again);
    }, function (err) {
      msg.textContent = /fetch|network/i.test(err.message) ? "We couldn't reach the server. Please check your connection and try again." : err.message;
      btn.disabled = false; btn.textContent = label;
    });
  });

  // ICAP: verified Google account, student details and subject questions; the same details let the practice pages start at once.
  function icapSubmit(f) {
    if (!idToken) { msg.textContent = "Please continue with Google first."; return; }
    var phone = f.phone.value.replace(/[\s-]/g, ""), radio = function (n) { var r = form.querySelector("input[name=" + n + "]:checked"); return r ? r.value : ""; };
    var err = f.name.value.trim().length < 3 ? "Please enter your full name."
      : !/^(03\d{9}|\+923\d{9}|\+\d{10,15})$/.test(phone) ? "Please enter a valid mobile number, e.g. 03001234567."
      : !src.value ? "Please tell us how you heard about us."
      : !f.consent.checked ? "Please tick the box to agree to the privacy notice." : "";
    if (err) { msg.textContent = err; return; }
    var utm = ["utm_source", "utm_medium", "utm_campaign"].map(function (k) { return q.get(k); }).filter(Boolean).join(" / ");
    msg.textContent = ""; btn.disabled = true; btn.textContent = "Sending…";
    call("bookLead", { book: BOOK, idToken: idToken, name: f.name.value, phone: phone, city: picked("city"), institute: picked("institute"),
      icapRegNo: f.icapRegNo.value, paper: f.paper.value, attempt: f.attempt.value, useExamPrep: radio("useExamPrep"), recommend: radio("recommend"),
      source: src.value, sourceOther: f.sourceOther.value, updates: f.updates.checked, consent: f.consent.checked,
      website: f.website.value, utm: utm, referrer: document.referrer
    }).then(function (r) {
      btn.disabled = false; btn.textContent = label;
      if (r.profile && user) {   // the exam-prep pages read this, so they open straight into practice
        try { localStorage.setItem("caf3:student", JSON.stringify(Object.assign({}, r.profile, { google: true, id: "G" + user.uid }))); } catch (e) { }
        rememberPaper();
      }
      document.querySelector("#bksent [data-email]").textContent = r.email;
      document.getElementById("bkagain").hidden = !r.again;
      show("bksent");
    }, function (err) {
      msg.textContent = /fetch|network/i.test(err.message) ? "We couldn't reach the server. Please check your connection and try again." : err.message;
      btn.disabled = false; btn.textContent = label;
    });
  }

  var text = dlg.dataset.share || "Free CISA Complete Study Guide (352 pages, 100 practice questions) and a free daily CISA video course: " + PAGE;
  dlg.querySelectorAll("[data-share]").forEach(function (b) {
    b.onclick = function () {
      var k = b.dataset.share;
      if (k === "WhatsApp") window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
      if (k === "LinkedIn") window.open("https://www.linkedin.com/sharing/share-offsite/?url=" + encodeURIComponent(PAGE), "_blank", "noopener");
      if (k === "Copy") { (navigator.clipboard ? navigator.clipboard.writeText(PAGE) : Promise.reject()).then(function () { b.textContent = "Link copied ✓"; }, function () { b.textContent = PAGE; }); }
      track("share" + k);
    };
  });
})();

// Feedback form and approved reviews (#feedback, generated by build_site.py): bookFeedback / bookReviews.
(function () {
  "use strict";
  var box = document.getElementById("feedback");
  if (!box) return;
  var FN = "https://asia-south1-mirakx-35901.cloudfunctions.net/", books = box.dataset.books.split(","), NAMES = { cisa: "CISA Study Guide", cisamock: "CISA Mock Exam 1" };
  function call(name, data) {
    return fetch(FN + name, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: data }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j.error) throw new Error(j.error.message || "Something went wrong. Please try again."); return j.result; });
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

  Promise.all(books.map(function (b) {
    return call("bookReviews", { book: b }).then(function (r) { return (r.items || []).map(function (i) { i.book = b; return i; }); }, function () { return []; });
  })).then(function (all) {
    var items = [].concat.apply([], all).sort(function (a, b) { return new Date(b.at) - new Date(a.at); }).slice(0, 6);
    if (!items.length) return;
    var cards = box.querySelector(".fbk-cards");
    items.forEach(function (i) {
      var c = el("figure", "fbk-card"), n = Math.max(0, Math.min(5, Math.round(i.rating) || 0)), d = new Date(i.at);
      var st = el("div", "fbk-stars", "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n)); st.setAttribute("aria-label", n + " out of 5 stars");
      c.appendChild(st);
      c.appendChild(el("blockquote", "", i.text));
      var who = (i.name || "Reader") + (isNaN(d) ? "" : ", " + d.toLocaleDateString("en", { month: "short", year: "numeric" })) + (books.length > 1 ? " · " + (NAMES[i.book] || "") : "");
      c.appendChild(el("figcaption", "", who));
      cards.appendChild(c);
    });
    box.querySelector(".fbk-say").hidden = false;
  });

  var form = box.querySelector("form"), msg = form.querySelector(".fbk-msg"), btn = form.querySelector("button[type=submit]");
  var labels = form.querySelectorAll(".stars label");
  form.querySelector(".stars").addEventListener("change", function () {
    var v = +form.elements.rating.value;
    labels.forEach(function (l, k) { l.classList.toggle("on", k < v); });
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = form.elements, rating = +f.rating.value;
    var err = !rating ? "Please choose a star rating." : !f.text.value.trim() ? "Please tell us what you liked and what to improve."
      : !f.name.value.trim() ? "Please enter your first name." : f.email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim()) ? "Please enter a valid email address or leave it empty." : "";
    if (err) { msg.textContent = err; return; }
    msg.textContent = ""; btn.disabled = true;
    call("bookFeedback", { book: f.book.value, rating: rating, text: f.text.value.trim(), suggestion: f.suggestion.value.trim(), name: f.name.value.trim(),
      email: f.email.value.trim(), consent: f.consent.checked, website: f.website.value }).then(function () {
      form.reset(); labels.forEach(function (l) { l.classList.remove("on"); });
      btn.disabled = false; msg.className = "fbk-msg ok"; msg.textContent = "Thank you! Your feedback was sent.";
    }, function (er) {
      btn.disabled = false; msg.className = "fbk-msg";
      msg.textContent = /fetch|network/i.test(er.message) ? "We couldn't reach the server. Please check your connection and try again." : er.message;
    });
  });
})();
