/* mirakx.com admin panel: owner + helpers sign in with Google. Reads Firestore directly (security rules allow staff only);
   every change goes through a Cloud Function (setAccess, reviewMarks, createAssignment, closeAssignment, setAdmin). */
(function () {
  "use strict";
  var CONFIG = { apiKey: "AIzaSyAA-ddrw3baU8EGPIZgSay0gOFqQi1ScOs", authDomain: "mirakx-35901.firebaseapp.com", projectId: "mirakx-35901",
    storageBucket: "mirakx-35901.firebasestorage.app", messagingSenderId: "513880017632", appId: "1:513880017632:web:42705981297f201b26de85" };
  var OWNERS = ["aamir741@gmail.com"];   // keep in step with firebase/functions/config.js
  var TEST_EMAILS = OWNERS.concat(["aamir@mirakx.com"]);   // owner's own test requests: left out of book numbers
  var SUBJECTS = {
    "icap-caf3-dsr": { name: "ICAP CAF-3 Data, Systems & Risks", short: "CAF-3", chapters: [
      [1, "Types of Data & Sources"], [2, "Data Governance & Management"], [3, "Introduction to Data Analytics"], [4, "Big Data"],
      [5, "Database Management Systems"], [6, "Database Normalization & Data Warehousing"], [7, "Information Systems Architecture"],
      [8, "Enterprise Resource Planning (ERP) Systems"], [9, "Emerging Technologies"], [10, "Artificial Intelligence & Automation"],
      [11, "Cloud Computing"], [12, "Blockchain and Fintech"], [13, "Impact of Digital Disruption on Business & Accountancy"],
      [14, "IT Risk Management and Security"], [15, "Cybersecurity and Information Security Risks"], [16, "IT General Controls for Managing Risk"],
      [17, "ICT's Role in Risk Management"]] },
    "icap-prc1": { name: "ICAP PRC-1 Fundamentals of Accounting", short: "PRC-1", prc: true, chapters: [
      [1, "Accounting basics"], [2, "Books of prime entry"], [3, "Ledgers and trial balance"], [4, "Accruals and prepayments"],
      [5, "Bad and doubtful debts"], [6, "Property, plant and equipment"], [7, "Inventories"], [8, "Correction of errors"],
      [9, "Bank reconciliations"], [10, "Preparation of financial statements"]] },
    "icap-caf1": { name: "ICAP CAF-1 Financial Accounting and Reporting", short: "CAF-1", chapters: [
      [1, "IAS 20 Government Grants"], [2, "IAS 23 Borrowing Costs"], [3, "IAS 16 Property, Plant and Equipment"], [4, "IAS 40 Investment Property"],
      [5, "IAS 36 Impairment of Assets"], [6, "Interpretation of Financial Statements"], [7, "IAS 41 Agriculture"], [8, "Statement of Changes in Equity"],
      [9, "Conceptual and Regulatory Framework"], [10, "IAS 8 Policies, Estimates and Errors"], [11, "IAS 1 Presentation of Financial Statements"],
      [12, "Not-for-Profit Organisations"], [13, "IAS 7 Statement of Cash Flows"]] },
    "icap-caf7": { name: "ICAP CAF-7 Business Insights and Analysis", short: "CAF-7", chapters: [[1, "PESTEL analysis (I): political, economic and social environment"], [2, "PESTEL analysis (II): technological, ecological and legal environment"], [3, "PESTEL analysis (III): case studies"], [4, "Competitive Forces"], [5, "Internal Analysis"], [6, "Ethical Decision Making Models"], [7, "Introduction to Sustainability"], [8, "Sources of Finance"], [9, "Cost of Finance"], [10, "Financial Risk Management"], [11, "Budgeting"], [12, "Working Capital Management"], [13, "Introduction to Project Appraisal"]] },
    "icap-caf8": { name: "ICAP CAF-8 Audit and Assurance Essentials", short: "CAF-8", chapters: [[1, "Concept and Need for Audit"], [2, "Obtaining an Engagement"], [3, "Planning and Risk Assessment"], [4, "Evidence and Sampling"], [5, "Internal Control"], [6, "Tests of Controls"], [7, "Introduction to Substantive Procedures"], [8, "Substantive Procedures: Non-current Assets"], [9, "Substantive Procedures: Current Assets"], [10, "Substantive Procedures: Other Areas"], [11, "Related Party Transactions"], [12, "Reliance on Others"], [13, "Professional Ethics and Code of Conduct"], [14, "Audit Finalisation - Reporting"], [15, "Audit Finalisation - Final Evaluation"], [16, "Review and Assurance Engagements"]] },
    "icap-caf5": { name: "ICAP CAF-5 Management Accounting", short: "CAF-5", chapters: [[1, "Inventory Valuation"], [2, "Overheads"], [3, "Activity Based Costing"], [4, "Labour Costing"], [5, "Cost Flow in Production"], [6, "Job and Service Costing"], [7, "Process Costing"], [8, "Joint and By-Product Costing"], [9, "Marginal Costing and Absorption Costing"], [10, "Standard Costing"], [11, "Variance Analysis"], [12, "Target Costing"], [13, "Cost-Volume-Profit (CVP) Analysis"], [14, "Relevant Costs"], [15, "Decision Making Techniques"], [16, "Inventory Management"]] },
    "icap-caf6": { name: "ICAP CAF-6 Corporate Reporting", short: "CAF-6", chapters: [[1, "IAS 10, IAS 37 and IFRIC 1"], [2, "Financial Instruments"], [3, "IFRS 16 Leases"], [4, "IAS 21 Foreign Currency Transactions"], [5, "IFRS 15 Revenue from Contracts with Customers"], [6, "IFRS 8 Operating Segments"], [7, "IAS 12 Income Taxes"], [8, "Regulatory Framework in Pakistan"], [9, "Consolidation"], [10, "Investment in Associate"], [11, "IAS 33 Earnings per Share"], [12, "IAS 38 Intangible Assets"], [13, "Ethical Issues in Financial Reporting"], [14, "ESG and Sustainability"]] },
    "icap-caf4": { name: "ICAP CAF-4 Business Law Dynamics", short: "CAF-4", chapters: [[1, "Introduction to the Legal System"], [2, "Offer, Acceptance and Revocation"], [3, "Validity of Contracts and Agreements"], [4, "Free Consent and Void Agreements"], [5, "Performance of Contracts"], [6, "Consequences of Breach of Contract"], [7, "Special Types of Contracts"], [8, "Partnership"], [9, "Negotiable Instruments"], [10, "Anti-money Laundering and Arbitration"], [11, "Introduction and Types of Companies"], [12, "Memorandum and Articles"], [13, "Directors"], [14, "Chief Executive and Other Officers"], [15, "Share Capital and Commencement of Business"], [16, "Mortgages and Charges"], [17, "Meetings and Resolutions"], [18, "Distribution of Profits"], [19, "Investments and Disclosure of Interest"], [20, "Accounts and Annual Return"]] },
    "icap-caf2": { name: "ICAP CAF-2 Taxation Principles and Compliance", short: "CAF-2", chapters: [
      [1, "System of taxation in Pakistan"], [2, "Constitutional provisions on taxes"], [3, "Ethics"], [4, "Basic concepts of income tax law"],
      [5, "Salary income"], [6, "Income from property"], [7, "Income from business (1)"], [8, "Income from business (2)"], [9, "Capital gains"],
      [10, "Income from other sources"], [11, "Losses, allowances, credits and exemptions"], [12, "Individuals and AOPs"], [13, "Foreign source income"],
      [14, "Returns"], [15, "Assessment, records and audit"], [16, "Appeals, references and petitions"], [17, "Sales tax: scope and registration"],
      [18, "Sales tax liability"], [19, "Sales tax returns and records"]] },
    "icap-prc2": { name: "ICAP PRC-2 Quantitative Analysis for Business", short: "PRC-2", prc: true, chapters: [
      [1, "Linear and quadratic equations"], [2, "Coordinate system and its application"], [3, "Mathematical progression"],
      [4, "Linear programming"], [5, "Financial mathematics"], [6, "Discounted cash flows"], [7, "Data collection and representation"],
      [8, "Statistical measures of data"], [9, "Indices"], [10, "Correlation and regression"], [11, "Probability concepts"],
      [12, "Probability distributions"]] },
    "icap-prc3": { name: "ICAP PRC-3 Business and Economic Insights", short: "PRC-3", prc: true, chapters: [
      [1, "Nature of business"], [2, "Ownership of business"], [3, "Organisation of business"], [4, "Sources of business finance"],
      [5, "Information systems"], [6, "Business ethics"], [7, "Branding and marketing"], [8, "Human resource strategies"],
      [9, "Nature and scope of economics"], [10, "Demand, supply and market equilibrium"], [11, "Elasticity of demand and supply"],
      [12, "Theory of the firm"], [13, "National income and its determination"], [14, "Consumption, saving and investment"],
      [15, "Multiplier and accelerator"], [16, "Public finance"], [17, "Money"], [18, "Inflation and unemployment"],
      [19, "Monetary policy"], [20, "Balance of trade and payments"]] }
  };

  firebase.initializeApp(CONFIG);
  var auth = firebase.auth(), db = firebase.firestore(), fns = firebase.app().functions("asia-south1");
  var app = document.getElementById("app"), me = null, role = null, MYSUBS = [];   // MYSUBS: subjects this staff member may see
  // ICAP order everywhere: level (PRC, CAF, CFAP, MSA) then paper number, so a new paper slots into place on its own
  var LEVELS = ["PRC", "CAF", "CFAP", "MSA"];
  function rank(k) { var m = /^([A-Z]+)-?(\d+)/.exec(SUBJECTS[k].short) || []; var l = LEVELS.indexOf(m[1]); return (l < 0 ? 99 : l) * 1000 + (+m[2] || 0); }
  function ordered(keys) { return keys.slice().sort(function (a, b) { return rank(a) - rank(b); }); }
  var SUBJECT_KEYS = ordered(Object.keys(SUBJECTS));
  var subject = SUBJECTS[localStorage.getItem("mxaSubject")] ? localStorage.getItem("mxaSubject") : SUBJECT_KEYS[0];
  var DS = {}, D = null;   // loaded exam-prep data per subject; D = the current subject's
  var REQ = null;          // access requests across all subjects
  // Free books: leads at bookLeads/{email} (cisa) or {email}__{book}; daily counters in bookStats/{PKT day}, "{book}_x" except cisa.
  var BOOKS = [
    { key: "cisa", name: "CISA Study Guide", page: "cisa.mirakx.com" },
    { key: "cisamock", name: "CISA Mock Exam 1", page: "cisa.mirakx.com" },
    { key: "cisacheat", name: "CISA Cheat Sheet", page: "cisa.mirakx.com/cheat-sheet" },
    { key: "caf3", name: "CAF-3 Study Guide", page: "ca.mirakx.com/caf3", icap: true, subject: "icap-caf3-dsr" },
    { key: "prc1", name: "PRC-1 Revision Notes", page: "ca.mirakx.com/prc1", icap: true, subject: "icap-prc1" },
    { key: "prc2", name: "PRC-2 Revision Notes", page: "ca.mirakx.com/prc2", icap: true, subject: "icap-prc2" },
    { key: "prc3", name: "PRC-3 Revision Notes", page: "ca.mirakx.com/prc3", icap: true, subject: "icap-prc3" },
    { key: "caf1", name: "CAF-1 Revision Notes", page: "ca.mirakx.com/caf1", icap: true, subject: "icap-caf1" },
    { key: "caf2", name: "CAF-2 Revision Notes", page: "ca.mirakx.com/caf2", icap: true, subject: "icap-caf2" },
    { key: "caf7", name: "CAF-7 Revision Notes", page: "ca.mirakx.com/caf7", icap: true, subject: "icap-caf7" }];
  BOOKS.sort(function (a, b) { return (a.icap ? 1 : 0) - (b.icap ? 1 : 0) || (a.icap ? rank(a.subject) - rank(b.subject) : 0); });   // CISA first, then ICAP in paper order
  var BK = {}; BOOKS.forEach(function (b) { BK[b.key] = b; });
  var bookFilter = "";   // "" = all books
  var ws = "ca";         // workspace on screen: ca | cisa | money

  // ---------------------------------------------------------------- helpers
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function ts(v) { if (!v) return null; if (v.toDate) return v.toDate(); if (typeof v === "number") return new Date(v); return new Date(v); }
  function fmt(v) { var d = ts(v); return d && !isNaN(d) ? d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"; }
  var PKT = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" });
  function pkt(ms) { return PKT.format(new Date(ms)); }   // yyyy-mm-dd in Pakistan time, like the server's daily counters
  function day(v) { var d = ts(v); return d && !isNaN(d) ? pkt(d.getTime()) : ""; }
  function last30() { var a = []; for (var i = 29; i >= 0; i--) a.push(pkt(Date.now() - i * 864e5)); return a; }
  function call(name, data) {
    return fns.httpsCallable(name)(data).then(function (r) { return r.data; }, function (e) { throw new Error(e.message || "Failed"); });
  }
  function pill(a) { return '<span class="pill ' + esc(a) + '">' + esc(a || "free") + "</span>"; }
  function csv(rows, name) {
    var text = rows.map(function (r) {
      return r.map(function (c) {
        c = String(c == null ? "" : c);
        if (/^[=+\-@\t\r]/.test(c)) c = "'" + c;   // visitors type names: never let Excel run them as formulas
        return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
      }).join(",");
    }).join("\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv" }));
    a.download = name;
    a.click();
  }
  function closeDrawer() { var d = $(".drawer"); if (d) d.remove(); }
  function kpi(v, l) { return '<div class="kpi"><b>' + v + "</b><span>" + l + "</span></div>"; }
  function hbars(rows) {   // [[label, n]] -> horizontal bars, biggest first
    rows = rows.sort(function (a, b) { return b[1] - a[1]; });
    var m = rows.length ? rows[0][1] : 1;
    return rows.map(function (r) { return '<div class="hbar"><span>' + esc(r[0]) + '</span><i style="width:' + r[1] / m * 100 + '%"></i><b>' + r[1] + "</b></div>"; }).join("") || '<p class="muted">No data yet.</p>';
  }
  function bars30(dates) {   // dates -> a 30-day bar chart (Pakistan days), same look as "Attempts per day"
    var days = last30(), c = {};
    dates.forEach(function (v) { var x = day(v); if (x) c[x] = (c[x] || 0) + 1; });
    var max = Math.max.apply(null, days.map(function (x) { return c[x] || 0; }).concat([1]));
    return '<div class="bars">' + days.map(function (x) { var n = c[x] || 0; return '<div style="height:' + Math.max(1, n / max * 100) + '%" title="' + x + ": " + n + '" data-t="' + x.slice(5) + ": " + n + '"></div>'; }).join("") + "</div>";
  }
  function countBy(list, fn) { var g = {}; list.forEach(function (x) { var v = fn(x) || "—"; g[v] = (g[v] || 0) + 1; }); return hbars(Object.keys(g).map(function (k) { return [k, g[k]]; })); }

  // ---------------------------------------------------------------- sign-in and role
  function signInScreen(msg) {
    document.getElementById("tabs").hidden = true;
    document.getElementById("mainnav").hidden = true;
    app.innerHTML = '<div class="card" style="max-width:460px;margin:60px auto;text-align:center"><h2>MirakX Staff sign-in</h2>' +
      '<p class="muted">For MirakX admins and teachers. Sign in with the Google account your invitation was sent to.</p>' + (msg ? '<p class="err">' + esc(msg) + "</p>" : "") +
      '<p style="margin-top:18px"><button class="btn primary" id="gin">Continue with Google</button></p></div>';
    $("#gin").onclick = function () {
      var p = new firebase.auth.GoogleAuthProvider();
      p.setCustomParameters({ prompt: "select_account" });
      auth.signInWithPopup(p).catch(function (e) { if (e.code !== "auth/popup-closed-by-user") signInScreen(e.message); });
    };
  }

  auth.onAuthStateChanged(function (u) {
    if (!u) { role = null; DS = {}; D = null; REQ = null; B = null; closeDrawer(); $("#who").innerHTML = ""; document.getElementById("welcome").hidden = true; return signInScreen(); }
    me = u.email.toLowerCase();
    $("#who").innerHTML = esc(me) + ' <button class="btn" id="out">Sign out</button>';
    $("#out").onclick = function () { auth.signOut(); };
    var isOwner = OWNERS.indexOf(me) >= 0;
    (isOwner ? Promise.resolve(null) : db.collection("admins").doc(me).get()).then(function (doc) {   // rules: a helper reads only their own entry
      if (!isOwner && !doc.exists) return signInScreen(me + " does not have staff access. Ask the MirakX admin to add you as a teacher.");
      role = isOwner ? "owner" : "helper";
      MYSUBS = isOwner ? SUBJECT_KEYS : ordered((doc.data().subjects || []).filter(function (k) { return SUBJECTS[k]; }));
      if (!MYSUBS.length) return signInScreen("No subjects have been given to " + me + " yet. Ask the owner to tick your subjects.");
      if (MYSUBS.indexOf(subject) < 0) subject = MYSUBS[0];
      if (!isOwner) BOOKS = BOOKS.filter(function (b) { return b.subject && MYSUBS.indexOf(b.subject) >= 0; });   // helpers: their papers' books only
      subjEl.innerHTML = MYSUBS.map(function (k) { return '<button data-s="' + k + '">' + SUBJECTS[k].short + "</button>"; }).join("");
      document.querySelectorAll("[data-owner]").forEach(function (a) { a.hidden = role !== "owner"; });
      document.getElementById("mainnav").hidden = false;
      document.getElementById("welcome").hidden = isOwner;   // teachers only
      route();
    }, function (e) {
      signInScreen(e.code === "permission-denied" ? me + " does not have staff access. Ask the MirakX admin to add you as a teacher." : e.message);
    });
  });

  var subjEl = document.getElementById("subj");
  subjEl.onclick = function (e) {
    var k = e.target.dataset && e.target.dataset.s;
    if (!k || k === subject) return;
    subject = k; localStorage.setItem("mxaSubject", k); D = DS[k] || null;
    closeDrawer(); route();
  };
  document.getElementById("prepref").onclick = function () { DS = {}; D = null; REQ = null; OV = null; route(); };

  // ---------------------------------------------------------------- data
  function all(q) { return q.get().then(function (s) { return s.docs.map(function (d) { var x = d.data(); x._id = d.id; return x; }); }); }
  // helpers may read only the profiles of students enrolled in their subjects, one document at a time
  function usersOf(s) {
    return all(db.collection("enrollments").where("subject", "==", s)).then(function (ens) {
      return Promise.all(ens.map(function (e) { return db.collection("users").doc(e.email).get().then(function (d) { var x = d.data() || {}; x._id = d.id; return x; }, function () { return { _id: e.email }; }); }));
    });
  }
  function loadAll() {
    app.innerHTML = '<p class="mxa-msg">Loading data…</p>';
    var s = subject;
    return Promise.all([
      all(db.collection("enrollments").where("subject", "==", s)),
      role === "owner" ? all(db.collection("users")) : usersOf(s),
      all(db.collection("attempts").where("subject", "==", s).orderBy("t", "desc").limit(3000)),
      all(db.collection("gradings").where("subject", "==", s)),
      all(db.collection("assignments").where("subject", "==", s)),
      all(db.collection("submissions").where("subject", "==", s)),
      role === "owner" ? all(db.collection("admins")) : Promise.resolve([]),
      all(db.collection("bookLeads").where("subject", "==", s)),
      all(db.collection("tasks").where("subject", "==", s)),
      Promise.all(MYSUBS.map(function (k) { return all(db.collection("enrollments").where("subject", "==", k).where("access", "==", "requested")); }))
        .then(function (a) { return [].concat.apply([], a); }),
      loadAreas()
    ]).then(function (r) {
      var users = {};
      r[1].forEach(function (u) { users[u._id] = u; });
      var x = { en: r[0], users: users, attempts: r[2], gradings: r[3], assignments: r[4], submissions: r[5], admins: r[6], book: {} };
      r[7].forEach(function (l) { x.book[l.email] = l; });
      x.tasks = r[8];
      x.students = x.en.map(function (e) { var u = users[e.email] || {}; return Object.assign({}, u, { email: e.email, en: e }); });
      DS[s] = x;
      if (s === subject) D = x;
      REQ = r[9];
      badges();
    });
  }
  function badges() {
    $("#markn").textContent = D ? D.gradings.filter(function (g) { return !g.review; }).length + D.submissions.filter(function (s) { return s.secb && !s.review; }).length || "" : "";
  }

  // ---------------------------------------------------------------- router: #ca/<section>, #cisa/<section>, #money (owner-only: cisa, money, ca/signups, ca/helpers)
  window.onhashchange = function () { closeDrawer(); route(); };
  var CA_TABS = { overview: 1, dashboard: 1, students: 1, marking: 1, mocks: 1, books: 1, signups: 1, helpers: 1 };
  function route() {
    if (!role) return;   // not signed in yet
    var own = role === "owner", h = (location.hash || "#ca").slice(1), p = h.split("/");
    var bk = { "book": "cisa", "cisa-book": "cisa", "caf3-book": "caf3", "prc1-book": "prc1" }[h];   // links from before the merge
    if (bk) { bookFilter = bk; p = [BK[bk].icap ? "ca" : "cisa", "books"]; }
    else if (["ca", "cisa", "money"].indexOf(p[0]) < 0) p = [p[0] === "books" && own ? "cisa" : "ca", p[0]];   // old flat hashes: #books, #signups, #dashboard...
    ws = own ? p[0] : "ca";
    var tab = ws === "ca" ? (CA_TABS[p[1]] && (own || (p[1] !== "signups" && p[1] !== "helpers")) ? p[1] : "overview") : ws === "cisa" ? (p[1] === "links" ? "links" : "books") : "";
    var canon = "#" + ws + (tab ? "/" + tab : "");
    if (location.hash !== canon) history.replaceState(null, "", canon);
    document.querySelectorAll("#mainnav a").forEach(function (a) { a.classList.toggle("on", a.dataset.w === ws); });
    document.getElementById("tabs").hidden = ws === "money";
    document.querySelectorAll(".mxa-tabs a").forEach(function (a) {
      a.hidden = a.dataset.ws !== ws || (a.hasAttribute("data-owner") && !own);
      a.classList.toggle("on", a.getAttribute("href") === canon);
    });
    subjEl.hidden = ws !== "ca" || ["overview", "books", "signups", "helpers"].indexOf(tab) >= 0;   // these pages are not per-subject
    if (ws === "money") return money();
    if (ws === "cisa") return tab === "links" ? cisaLinks() : books();
    if (tab === "books") return books();
    if (tab === "signups") return signups();
    if (tab === "overview") return overview();
    subjEl.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.dataset.s === subject); });
    if (!D) return loadAll().then(route, function (e) { app.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; });
    badges();   // the marking badge belongs to the subject now shown
    ({ dashboard: dashboard, students: students, marking: marking, mocks: mocks, helpers: helpers }[tab])();
  }
  function linkCard(title, note, links) {
    return '<div class="card"><h3 style="margin-top:0">' + title + "</h3>" + (note ? '<p class="muted">' + note + "</p>" : "") + '<p style="margin-top:10px">' +
      links.map(function (l) { return '<a class="btn" target="_blank" rel="noopener" href="' + l[1] + '">' + esc(l[0]) + "</a> "; }).join("") + "</p></div>";
  }
  function cisaLinks() {
    app.innerHTML = "<h2>CISA · Quick links</h2>" + linkCard("CISA channel and tools", "", [["YouTube Studio", "https://studio.youtube.com/"], ["CertPrepX", "https://certprepx.com/"]]);
  }
  function money() {   // shell only: MirakX Money data lives in its own Firebase project, so nothing is read from it here
    app.innerHTML = "<h2>Money</h2>" + linkCard("MirakX Money", "User stats coming soon.", [["Open the app", "https://money.mirakx.com/"],
      ["Firebase console", "https://console.firebase.google.com/project/mirakx-money"], ["Play Console", "https://play.google.com/console"]]);
  }
  function reload() { DS[subject] = D = null; return loadAll().then(route); }

  // ---------------------------------------------------------------- Sign-ups (owner): "Notify me" for coming CAF papers, teacher requests
  var PAPER_NAMES = { caf1: "CAF-1", caf2: "CAF-2", caf4: "CAF-4", caf5: "CAF-5", caf6: "CAF-6", caf7: "CAF-7", caf8: "CAF-8" };
  var PAPER_SUBJECT = { prc1: "icap-prc1", prc2: "icap-prc2", prc3: "icap-prc3", caf3: "icap-caf3-dsr", caf1: "icap-caf1", caf2: "icap-caf2" , caf7: "icap-caf7", caf8: "icap-caf8", caf5: "icap-caf5", caf6: "icap-caf6", caf4: "icap-caf4"};
  function signups() {
    app.innerHTML = '<p class="mxa-msg">Loading sign-ups…</p>';
    Promise.all([all(db.collection("notifyList")), all(db.collection("teacherRequests"))]).then(function (r) {
      var nl = r[0].sort(function (a, b) { return (ts(b.at) || 0) - (ts(a.at) || 0); });
      var tr = r[1].sort(function (a, b) { return (ts(b.at) || 0) - (ts(a.at) || 0); });
      var open = tr.filter(function (t) { return t.status === "new"; }).length;
      $("#signn").textContent = open || "";
      var per = {}; nl.forEach(function (n) { per[n.paper] = (per[n.paper] || 0) + 1; });
      app.innerHTML = "<h2>Sign-ups</h2>" +
        '<div class="card"><h3 style="margin-top:0">Teacher requests' + (open ? ' <span class="badge">' + open + " new</span>" : "") + "</h3>" +
        '<p class="muted">From the "For teachers" form on ca.mirakx.com. <b>Add as teacher</b> gives them the papers they ticked (change it later under Teachers) and emails them that their account is ready.</p>' +
        (tr.length ? "<table><tr><th>When</th><th>Teacher</th><th>Institute</th><th>Papers</th><th>Message</th><th>Status</th><th></th></tr>" + tr.map(function (t) {
          return "<tr><td>" + fmt(t.at) + "</td><td><b>" + esc(t.name) + "</b><br>" + esc(t.email) + "<br>" + esc(t.phone) + "</td><td>" + esc(t.institute) + "<br>" + esc(t.city) +
            "</td><td>" + esc((t.papers || []).join(", ").toUpperCase()) + "</td><td>" + esc(t.message) + "</td><td>" + pill(t.status === "new" ? "requested" : t.status === "added" ? "approved" : "blocked").replace(/>[a-z]+</, ">" + esc(t.status) + "<") +
            '</td><td style="white-space:nowrap">' + (t.status === "new" ? '<button class="btn primary" data-add="' + esc(t._id) + '">Add as teacher</button> <button class="btn red" data-dec="' + esc(t._id) + '">Decline</button>' : "") + "</td></tr>";
        }).join("") + "</table>" : '<p class="muted">No teacher requests yet.</p>') + "</div>" +
        '<div class="card"><h3 style="margin-top:0">Notify me: coming CAF papers</h3><p class="muted">Students who asked for one email when a paper opens. Busiest first: a hint for which CAF paper to build next.</p>' +
        hbars(Object.keys(per).map(function (k) { return [PAPER_NAMES[k] || k, per[k]]; })) +
        (nl.length ? '<p style="margin-top:14px"><button class="btn" id="nlcsv">Export CSV</button></p><table><tr><th>When</th><th>Paper</th><th>Email</th></tr>' +
          nl.slice(0, 300).map(function (n) { return "<tr><td>" + fmt(n.at) + "</td><td>" + esc(PAPER_NAMES[n.paper] || n.paper) + "</td><td>" + esc(n.email) + "</td></tr>"; }).join("") + "</table>" : "") + "</div>";
      if ($("#nlcsv")) $("#nlcsv").onclick = function () {
        csv([["Paper", "Email", "Name", "When"]].concat(nl.map(function (n) { return [PAPER_NAMES[n.paper] || n.paper, n.email, n.name, fmt(n.at)]; })), "notify-me.csv");
      };
      app.querySelectorAll("[data-add]").forEach(function (b) {
        b.onclick = function () {
          var t = tr.filter(function (x) { return x._id === b.dataset.add; })[0];
          var subs = (t.papers || []).map(function (p) { return PAPER_SUBJECT[p]; }).filter(Boolean);
          if (!subs.length) return alertBox("This request has no papers ticked. Add the teacher under Teachers and tick their papers there.");
          if (!confirmBox("Add " + t.email + " as a teacher for " + t.papers.join(", ").toUpperCase() + " and email them?")) return;
          b.disabled = true;
          call("setAdmin", { email: t.email, role: "helper", subjects: subs })
            .then(function () { return call("setTeacherRequest", { id: t._id, status: "added" }); })
            .then(function () { DS = {}; D = null; signups(); }, function (e) { alertBox(e.message); b.disabled = false; });
        };
      });
      app.querySelectorAll("[data-dec]").forEach(function (b) {
        b.onclick = function () {
          if (!confirmBox("Decline this request? No email is sent.")) return;
          call("setTeacherRequest", { id: b.dataset.dec, status: "declined" }).then(signups, function (e) { alertBox(e.message); });
        };
      });
    }, function (e) { app.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; });
  }

  // ---------------------------------------------------------------- overview: every paper this staff member can see, at one glance (CA only)
  var OV = null;   // [{k, en, att}] per paper
  function overview() {
    if (!OV) {
      app.innerHTML = '<p class="mxa-msg">Loading all papers…</p>';
      return Promise.all(MYSUBS.map(function (k) {
        return Promise.all([all(db.collection("enrollments").where("subject", "==", k)),
          all(db.collection("attempts").where("subject", "==", k).orderBy("t", "desc").limit(3000))]).then(function (r) { return { k: k, en: r[0], att: r[1] }; });
      })).then(function (rows) { OV = rows; overview(); }, function (e) { app.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; });
    }
    var now = Date.now(), d7 = now - 7 * 864e5, d30 = now - 30 * 864e5;
    var since = function (v, t) { var x = ts(v); return x && x >= t; };
    var rows = OV.map(function (o) {
      var active = {}, scored = o.att.filter(function (a) { return typeof a.pct === "number"; });
      o.att.forEach(function (a) { if (since(a.t, d7)) active[a.email] = 1; });
      var recent = o.att.filter(function (a) { return since(a.t, d30); });
      return { k: o.k, students: o.en.length, active: Object.keys(active).length, fresh: o.en.filter(function (e) { return since(e.created, d30); }).length,
        att: recent.length, daily: recent.filter(function (a) { return a.kind === "Daily challenge"; }).length,
        avg: scored.length ? Math.round(scored.reduce(function (s, a) { return s + a.pct; }, 0) / scored.length) + "%" : "—" };
    });
    var sum = function (f) { return rows.reduce(function (s, r) { return s + r[f]; }, 0); };
    var created = [].concat.apply([], OV.map(function (o) { return o.en.map(function (e) { return e.created; }); }));
    app.innerHTML = "<h2>Overview · all papers</h2>" +
      '<div class="kpis">' + kpi(sum("students"), "paper enrolments") + kpi(sum("active"), "active in last 7 days") + kpi(sum("fresh"), "new in last 30 days") +
      kpi(sum("att"), "attempts, last 30 days") + kpi(sum("daily"), "daily challenges, last 30 days") + "</div>" +
      '<div class="card"><table><tr><th>Paper</th><th>Students</th><th>Active 7d</th><th>New 30d</th><th>Attempts 30d</th><th>Daily challenge 30d</th><th>Average score</th></tr>' +
      rows.map(function (r) {
        return '<tr><td><a href="#ca/dashboard" data-go="' + r.k + '">' + esc(SUBJECTS[r.k].short) + "</a></td><td>" + r.students + "</td><td>" + r.active + "</td><td>" + r.fresh +
          "</td><td>" + r.att + "</td><td>" + r.daily + "</td><td>" + r.avg + "</td></tr>";
      }).join("") + "</table></div>" +
      '<div class="grid2"><div class="card"><h3 style="margin-top:0">New sign-ups per day (last 30 days, all papers)</h3>' + bars30(created) + "</div>" +
      '<div class="card"><h3 style="margin-top:0">Daily challenge attempts by paper (last 30 days)</h3>' +
      hbars(rows.filter(function (r) { return r.daily; }).map(function (r) { return [SUBJECTS[r.k].short, r.daily]; })) + "</div></div>";
    app.querySelectorAll("[data-go]").forEach(function (a) {   // open that paper's dashboard
      a.onclick = function () { subject = a.dataset.go; localStorage.setItem("mxaSubject", subject); D = DS[subject] || null; };
    });
  }

  // ---------------------------------------------------------------- dashboard
  function dashboard() {
    var now = Date.now(), d7 = now - 7 * 864e5, d30 = now - 30 * 864e5;
    var att = D.attempts, recent = att.filter(function (a) { var t = ts(a.t); return t && t >= d30; });
    var scored = att.filter(function (a) { return typeof a.pct === "number"; });
    var avg = scored.length ? Math.round(scored.reduce(function (s, a) { return s + a.pct; }, 0) / scored.length) : 0;
    var active7 = {}; att.forEach(function (a) { var t = ts(a.t); if (t && t >= d7) active7[a.email] = 1; });
    var newUsers = D.students.filter(function (s) { var t = ts(s.created); return t && t >= d30; }).length;
    // inactive: latest of last attempt, last activity and enrolment is 14+ days ago (attempts are newest first)
    var lastAtt = {}; att.forEach(function (a) { var t = ts(a.t); if (t && !lastAtt[a.email]) lastAtt[a.email] = t.getTime(); });
    var idle = D.students.map(function (s) {
      var last = Math.max(lastAtt[s.email] || 0, (ts(s.en.lastActive) || 0) * 1, (ts(s.en.created) || 0) * 1);
      return { s: s, last: last || null, days: last ? Math.floor((now - last) / 864e5) : null };
    }).filter(function (x) { return x.last && x.days >= 14; }).sort(function (a, b) { return a.last - b.last; });
    // attempts per day, last 30 days (Pakistan time)
    var days = last30(), counts = {};
    recent.forEach(function (a) { var x = day(a.t); counts[x] = (counts[x] || 0) + 1; });
    var max = Math.max.apply(null, days.map(function (x) { return counts[x] || 0; }).concat([1]));
    var bars = days.map(function (x) { var c = counts[x] || 0; return '<div style="height:' + Math.max(1, c / max * 100) + '%" title="' + x + ": " + c + '" data-t="' + x.slice(5) + ": " + c + '"></div>'; }).join("");
    // chapter performance from practice attempts
    var ch = {};
    att.forEach(function (a) {
      if (!a.chapters || String(a.chapters).indexOf(",") >= 0 || typeof a.pct !== "number" || !/practice/i.test(a.kind || "")) return;
      var c = ch[a.chapters] = ch[a.chapters] || [0, 0]; c[0] += a.pct; c[1] += 1;
    });
    var titles = {}; SUBJECTS[subject].chapters.forEach(function (c) { titles[c[0]] = c[1]; });
    var chRows = Object.keys(ch).map(function (c) { return [c, Math.round(ch[c][0] / ch[c][1]), ch[c][1]]; }).sort(function (a, b) { return a[1] - b[1]; });
    var group = function (key) {
      var g = {}, label = {}; D.students.forEach(function (s) { var raw = (s[key] || "").trim().replace(/\s+/g, " ").replace(/^--.*--$/, "") || "—";
        if (key === "institute" && /skans/i.test(raw)) raw = "SKANS School of Accountancy";   // typed six different ways
        var v = raw.toLowerCase().replace(/[^a-z0-9 ]/g, ""); label[v] = label[v] || raw; g[v] = (g[v] || 0) + 1; });   // "Skans" / "SKANS" / "skans" count together
      return hbars(Object.keys(g).map(function (x) { return [label[x], g[x]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 10));
    };
    app.innerHTML = "<h2>Dashboard · " + esc(SUBJECTS[subject].name) + "</h2>" +
      '<div class="kpis">' + kpi(D.students.length, "students") + kpi(D.en.filter(function (e) { return e.access === "approved"; }).length, "full access") +
      kpi(D.en.filter(function (e) { return e.daily && e.daily.last; }).length, "took a daily challenge") + kpi(Object.keys(active7).length, "active in last 7 days") +
      kpi(newUsers, "new in last 30 days") + kpi(recent.length, "attempts, last 30 days") + kpi(avg + "%", "average score") + kpi(D.gradings.length, "AI-graded papers") + "</div>" +
      '<div class="grid2"><div class="card"><h3 style="margin-top:0">Attempts per day (last 30 days)</h3><div class="bars">' + bars + "</div></div>" +
      '<div class="card"><h3 style="margin-top:0">New sign-ups per day (last 30 days)</h3>' + bars30(D.en.map(function (e) { return e.created; })) + "</div></div>" +
      '<div class="grid2"><div class="card"><h3 style="margin-top:0">Chapters by average practice score (weakest first)</h3>' +
      (chRows.length ? chRows.map(function (r) {
        return '<div class="hbar"><span>Ch ' + r[0] + " " + esc(titles[r[0]] || "") + '</span><i class="' + (r[1] < 50 ? "bad" : r[1] < 70 ? "mid" : "") +
          '" style="width:' + r[1] + '%"></i><b>' + r[1] + "%</b></div>";
      }).join("") : '<p class="muted">No practice attempts yet.</p>') + "</div>" +
      '<div class="card"><h3 style="margin-top:0">Institutes</h3>' + group("institute") + '<h3>Cities</h3>' + group("city") + "</div></div>" +
      '<div class="card"><h3 style="margin-top:0">Inactive students (no activity for 14+ days): ' + idle.length + "</h3>" +
      (idle.length ? '<p><button class="btn" id="idlecsv">Export CSV</button></p><table><tr><th>Name</th><th>Email</th><th>Institute</th><th>Last activity</th><th>Days</th></tr>' +
        idle.slice(0, 300).map(function (x) { return "<tr><td>" + esc(x.s.name || "") + "</td><td>" + esc(x.s.email) + "</td><td>" + esc(x.s.institute || "") + "</td><td>" + fmt(x.last) + "</td><td>" + x.days + "</td></tr>"; }).join("") + "</table>"
        : '<p class="muted">Everyone has been active in the last 14 days.</p>') + "</div>";
    if ($("#idlecsv")) $("#idlecsv").onclick = function () {
      csv([["Name", "Email", "Mobile", "Institute", "City", "Last activity", "Days"]].concat(idle.map(function (x) {
        return [x.s.name || "", x.s.email, x.s.phone || "", x.s.institute || "", x.s.city || "", fmt(x.last), x.days]; })), "inactive-" + subject + ".csv");
    };
  }

  // ---------------------------------------------------------------- Books: every free book on one page
  var B = null;
  function loadBooks() {
    app.innerHTML = '<p class="mxa-msg">Loading book data…</p>';
    var leads = role === "owner" ? all(db.collection("bookLeads")) : Promise.all(MYSUBS.map(function (k) { return all(db.collection("bookLeads").where("subject", "==", k)); }))
      .then(function (a) { return [].concat.apply([], a); });
    Promise.all([leads, all(db.collection("bookStats")), (role === "owner" ? all(db.collection("bookFeedback")) : Promise.all(BOOKS.map(function (b) { return all(db.collection("bookFeedback").where("book", "==", b.key)); }))
      .then(function (a) { return [].concat.apply([], a); })).catch(function () { return []; })]).then(function (r) {
      B = { leads: r[0].filter(function (l) { return BK[bookOf(l)] && TEST_EMAILS.indexOf(l.email) < 0; }).sort(function (a, b) { return (ts(b.lastAt) || 0) - (ts(a.lastAt) || 0); }), stats: r[1],
        feedback: r[2].sort(function (a, b) { return (ts(b.at) || 0) - (ts(a.at) || 0); }) };
      route();
    }, function (e) { app.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; });
  }
  function bookOf(l) { return l.book || "cisa"; }
  function sk(b, f) { return b === "cisa" ? f : b + "_" + f; }
  function sentN(l) { return (l.mails || 0) + (l.downloads || 0); }
  function google(l) { return l.method === "Google"; }
  function books() {
    if (!B) return loadBooks();
    var LIST = BOOKS.filter(function (b) { return !!b.icap === (ws === "ca"); });   // CA workspace: ICAP books; CISA workspace: CISA books
    if (bookFilter && !LIST.some(function (b) { return b.key === bookFilter; })) bookFilter = "";
    var keys = bookFilter ? [bookFilter] : LIST.map(function (b) { return b.key; });
    var d30 = pkt(Date.now() - 29 * 864e5), t30 = Date.now() - 30 * 864e5;
    var S = function (f, since, ks) { return B.stats.reduce(function (n, s) { return n + (!since || s._id >= since ? ks.reduce(function (m, b) { return m + (s[sk(b, f)] || 0); }, 0) : 0); }, 0); };
    var leadsOf = function (ks) { return B.leads.filter(function (l) { return ks.indexOf(bookOf(l)) >= 0; }); };
    var td = function (v, cls) { return '<td class="n' + (cls ? " " + cls : "") + '">' + v + "</td>"; };
    var row = function (label, sub, ks, cls, key) {
      var L = leadsOf(ks), fo = S("formOpen", null, ks), failed = L.filter(function (l) { return l.mailError; }).length;
      return '<tr class="' + cls + '"' + (key ? ' data-b="' + key + '"' : "") + "><td><b>" + label + "</b>" + (sub ? '<br><span class="muted">' + sub + "</span>" : "") + "</td>" +
        td(S("visit", d30, ks)) + td(S("visit", null, ks), "hide-sm") + td(fo, "hide-sm") + td(L.length) +
        td(L.filter(function (l) { var t = ts(l.firstAt); return t && t >= t30; }).length) + td(L.reduce(function (n, l) { return n + sentN(l); }, 0)) +
        td(failed ? '<span class="err">' + failed + "</span>" : "0") + td(fo ? Math.round(L.length / fo * 100) + "%" : "—", "hide-sm") +
        td(S("shareWhatsApp", null, ks) + S("shareLinkedIn", null, ks) + S("shareCopy", null, ks), "hide-sm") + "</tr>";
    };
    var allKeys = LIST.map(function (b) { return b.key; });
    var summary = '<div class="card"><table><tr><th>Book</th><th class="n">Visits, 30 days</th><th class="n hide-sm">Visits, all time</th><th class="n hide-sm">Form opened</th>' +
      '<th class="n">People</th><th class="n">New, 30 days</th><th class="n">Emails delivered</th><th class="n">Failed</th><th class="n hide-sm">Opened → requested</th><th class="n hide-sm">Shares</th></tr>' +
      LIST.map(function (b) { return row(esc(b.name), esc(b.page), [b.key], "click", b.key); }).join("") + row("All books", "", allKeys, "tot") + "</table>" +
      '<p class="muted" style="margin-top:8px">' + (ws === "cisa" ? "The CISA guide and the CISA mock share one page, so its visits are counted under the guide. " : "") + 'Click a book to see only its details.</p></div>';
    // visits per day for the chosen book(s), with books emailed in green
    var st = {}; B.stats.forEach(function (s) { st[s._id] = s; });
    var days = last30(), V = function (x, f) { var s = st[x] || {}; return keys.reduce(function (n, b) { return n + (s[sk(b, f)] || 0); }, 0); };
    var max = Math.max.apply(null, days.map(function (x) { return V(x, "visit"); }).concat([1]));
    var bars = days.map(function (x) {
      var v = V(x, "visit"), dl = V(x, "mailed") + V(x, "download"), tip = x.slice(5) + ": " + v + " visits, " + dl + " books sent";
      return '<div style="height:' + Math.max(1, Math.max(v, dl) / max * 100) + '%;position:relative" title="' + tip + '" data-t="' + tip + '">' +
        '<i style="position:absolute;left:0;right:0;bottom:0;height:' + (Math.max(v, dl) ? Math.min(100, dl / Math.max(v, dl) * 100) : 0) + '%;background:#9CD20C"></i></div>';
    }).join("");
    var L = leadsOf(keys), b1 = bookFilter && BK[bookFilter];
    var details = !b1 ?
      '<div class="grid2"><div class="card"><h3 style="margin-top:0">People per book</h3>' + countBy(L, function (l) { return BK[bookOf(l)].name; }) +
      '</div><div class="card"><h3 style="margin-top:0">How they heard about us</h3>' + countBy(L, function (l) { return l.source; }) + "</div></div>" :
      b1.icap ?
      '<div class="grid2"><div class="card"><h3 style="margin-top:0">Preparing for</h3>' + countBy(L, function (l) { return l.paper; }) + "<h3>Next attempt</h3>" + countBy(L, function (l) { return l.attempt; }) +
      "<h3>How they heard about us</h3>" + countBy(L, function (l) { return l.source; }) + '</div><div class="card"><h3 style="margin-top:0">Will use the exam prep</h3>' + countBy(L, function (l) { return l.useExamPrep; }) +
      "<h3>Would recommend us</h3>" + countBy(L, function (l) { return l.recommend; }) + "<h3>City</h3>" + countBy(L, function (l) { return (l.city || "").trim().replace(/^--.*--$/, "").toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }) + "</div></div>" :
      '<div class="grid2"><div class="card"><h3 style="margin-top:0">How they heard about us</h3>' + countBy(L, function (l) { return l.source; }) +
      "<h3>Will they use CertPrepX?</h3>" + countBy(L, function (l) { return l.certprepx; }) + '</div><div class="card"><h3 style="margin-top:0">Live supervised sessions</h3>' +
      countBy(L, function (l) { return l.liveSessions ? "Interested" : "Not ticked"; }) + "<h3>Study updates</h3>" + countBy(L, function (l) { return l.updates ? "Opted in" : "Not ticked"; }) + "</div></div>";
    // reader feedback for the chosen book(s); approved ones show on that book's page
    var FB = B.feedback.filter(function (f) { return keys.indexOf(f.book) >= 0; }), rated = FB.filter(function (f) { return f.rating; });
    var fresh = FB.filter(function (f) { return f.status === "new"; }).length;
    var feedback = '<div class="card"><h3 style="margin-top:0">Reader feedback · ' + esc(b1 ? b1.name : "all books") + ' <span class="badge">' + (fresh || "") + "</span>" +
      (rated.length ? ' <span class="muted" style="font-weight:400">' + (rated.reduce(function (n, f) { return n + f.rating; }, 0) / rated.length).toFixed(1) + "★ average from " + rated.length + "</span>" : "") + "</h3>" +
      (FB.length ? "<table><tr><th>When</th><th>Book</th><th>Rating</th><th>Reader</th><th>Feedback</th><th>On site?</th><th></th></tr>" + FB.map(function (f) {
        return "<tr><td>" + fmt(f.at) + "</td><td>" + esc((BK[f.book] || {}).name || f.book) + "</td><td>" + "★★★★★".slice(0, f.rating || 0) + "</td><td><b>" + esc(f.name) + "</b><br><span class=muted>" + esc(f.email || "") +
          "</span></td><td>" + esc(f.text) + (f.suggestion ? '<br><span class="muted">Suggestion: ' + esc(f.suggestion) + "</span>" : "") + "</td><td>" +
          (f.status === "approved" ? '<span class="ok">shown</span>' : f.status === "hidden" ? '<span class="muted">hidden</span>' : '<span class="err">new</span>') +
          (f.consent ? "" : '<br><span class="muted">no permission to show</span>') + '</td><td style="white-space:nowrap">' +
          (f.consent && f.status !== "approved" ? '<button class="btn primary" data-fb="approved" data-id="' + esc(f._id) + '">Show on site</button>' : "") +
          (f.status !== "hidden" ? '<button class="btn" data-fb="hidden" data-id="' + esc(f._id) + '">' + (f.status === "approved" ? "Remove from site" : "Hide") + "</button>" : "") + "</td></tr>";
      }).join("") + "</table>" : '<p class="muted">No feedback yet.</p>') + "</div>";
    var campaign = "";   // the old mock campaign card is merged into the CISA catch-up email
    // CISA Cheat Sheet launch email (CISA track only; owner only): one person, a test, or everyone who requested CISA material once
    // one CISA catch-up email: each reader gets only the free CISA items they have not had (guide, mock, cheat sheet) + YouTube + feedback
    var cheat = role === "owner" && ws === "cisa" ?
      '<div class="card"><h3 style="margin-top:0">CISA catch-up email</h3><p class="muted">One detailed email per CISA reader, offering only what they have not had yet: the cheat sheet (personal download link), the mock exam and the study guide (the request form sends them at once to a known reader), plus the YouTube course, channel, CertPrepX and feedback buttons. Each item is offered once; ICAP students are never included.</p>' +
      '<div class="tools" style="margin-top:10px;flex-wrap:wrap"><input type="email" id="csto" placeholder="Send to one person: email"><input id="csname" placeholder="Their name (optional)"><button class="btn" id="csone">Send to this person</button></div>' +
      '<p style="margin-top:10px"><button class="btn" id="csdry">Check who is missing something</button> <button class="btn" id="cstest">Send a test to me</button> <button class="btn primary" id="csgo" disabled>Send to everyone listed</button></p><div id="csres"></div></div>' : "";
    app.innerHTML = "<h2>" + (ws === "cisa" ? "CISA books" : "ICAP books") + "</h2>" + summary +
      '<div class="chipbar" id="bchips"><button data-b="">All books</button>' + LIST.map(function (b) { return '<button data-b="' + b.key + '">' + esc(b.name) + "</button>"; }).join("") + "</div>" +
      '<div class="card"><h3 style="margin-top:0">Visits per day, last 30 days · ' + esc(b1 ? b1.name : "all books") + ' <span class="muted" style="font-weight:400">(green = books emailed)</span></h3><div class="bars">' + bars + "</div></div>" +
      details + feedback + cheat +
      '<h3>People · ' + esc(b1 ? b1.name : "all books") + '</h3><div class="tools"><input type="search" id="bq" placeholder="Search name, email, phone, city, institute, source">' +
      '<select id="bf"><option value="">Everyone</option><option value="failed">Email failed</option><option value="google">Signed in with Google</option><option value="typed">Typed their email</option>' +
      '<option value="upd">Opted in to updates</option><option value="live">Interested in live sessions (CISA)</option><option value="cpx">Will use CertPrepX (CISA)</option></select>' +
      '<button class="btn" id="bexp">Export CSV</button><span class="muted" id="bcnt"></span><button class="btn" id="bref">Refresh</button></div><div class="card"><table id="btbl"></table></div>';
    $("#bchips").querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.dataset.b === bookFilter); });
    $("#bchips").onclick = function (e) { if (e.target.dataset.b != null) { bookFilter = e.target.dataset.b; books(); } };
    app.querySelectorAll("tr[data-b]").forEach(function (tr) { tr.onclick = function () { bookFilter = tr.dataset.b; books(); }; });
    app.querySelectorAll("[data-fb]").forEach(function (b) {
      b.onclick = function () {
        b.disabled = true;
        call("setFeedbackStatus", { id: b.dataset.id, status: b.dataset.fb }).then(function () {
          B.feedback.forEach(function (f) { if (f._id === b.dataset.id) f.status = b.dataset.fb; });
          books();
        }, function (e) { b.disabled = false; alertBox(e.message); });
      };
    });
    if (cheat) {
      var ITEM = { cheat: "cheat sheet", mock: "mock exam", guide: "study guide" };
      var cres = $("#csres"), clisted = 0, cerr = function (e) { cres.innerHTML = '<span class="err">' + esc(e.message) + "</span>"; };
      $("#csone").onclick = function () {
        var to = $("#csto").value.trim();
        if (!to) return cerr({ message: "Enter an email address." });
        call("cisaCatchup", { to: to, name: $("#csname").value.trim() }).then(function (r) { cres.innerHTML = '<span class="ok">Queued to ' + esc(to) + " (" + r.missing.map(function (k) { return ITEM[k]; }).join(", ") + ").</span>"; }, cerr);
      };
      $("#csdry").onclick = function () {
        cres.textContent = "Checking…";
        call("cisaCatchup", { dryRun: true }).then(function (r) {
          clisted = r.count;
          cres.innerHTML = "<p><b>" + r.count + "</b> " + (r.count === 1 ? "person is" : "people are") + " missing something:</p><p class=muted>" +
            r.people.map(function (p) { return esc(p.name || p.email) + " &lt;" + esc(p.email) + "&gt; · " + p.missing.map(function (k) { return ITEM[k]; }).join(", "); }).join("<br>") + "</p>";
          $("#csgo").disabled = !r.count;
          $("#csgo").textContent = "Send to " + r.count + " " + (r.count === 1 ? "person" : "people");
        }, cerr);
      };
      $("#cstest").onclick = function () {
        call("cisaCatchup", { testTo: me }).then(function () { cres.innerHTML = '<span class="ok">Test queued to ' + esc(me) + ". Check your inbox in a minute.</span>"; }, cerr);
      };
      $("#csgo").onclick = function () {
        if (!confirmBox("Send the CISA catch-up email to " + clisted + " people now? Each gets only what they are missing, once.")) return;
        var btn = this; btn.disabled = true;
        call("cisaCatchup", {}).then(function (r) {
          cres.innerHTML = '<span class="ok">Queued for ' + r.queued + " people." + (r.remaining ? " " + r.remaining + " more tomorrow (daily limit): press the button again then." : "") + "</span>";
        }, function (e) { btn.disabled = false; cerr(e); });
      };
    }
    if (campaign) {
      var mres = $("#mcres"), listed = 0;
      $("#mcdry").onclick = function () {
        mres.textContent = "Checking…";
        call("mockCampaign", { dryRun: true }).then(function (r) {
          listed = r.count;
          mres.innerHTML = "<p><b>" + r.count + "</b> " + (r.count === 1 ? "person has" : "people have") + " not had the mock yet:</p><p class=muted>" +
            r.people.map(function (p) { return esc(p.name || p.email) + " &lt;" + esc(p.email) + "&gt;"; }).join("<br>") + "</p>";
          $("#mcgo").disabled = !r.count;
          $("#mcgo").textContent = "Send to " + r.count + " " + (r.count === 1 ? "person" : "people");
        }, function (e) { mres.innerHTML = '<span class="err">' + esc(e.message) + "</span>"; });
      };
      $("#mctest").onclick = function () {
        call("mockCampaign", { testTo: me }).then(function () { mres.innerHTML = '<span class="ok">Test queued to ' + esc(me) + ". Check your inbox in a minute.</span>"; },
          function (e) { mres.innerHTML = '<span class="err">' + esc(e.message) + "</span>"; });
      };
      $("#mcgo").onclick = function () {
        if (!confirmBox("Email the CISA mock to " + listed + " CISA guide readers now? Each person gets it once.")) return;
        var btn = this; btn.disabled = true;
        call("mockCampaign", {}).then(function (r) {
          mres.innerHTML = '<span class="ok">Queued for ' + r.queued + " people." + (r.remaining ? " " + r.remaining + " more tomorrow (daily limit): press the button again then." : "") + "</span>";
        }, function (e) { btn.disabled = false; mres.innerHTML = '<span class="err">' + esc(e.message) + "</span>"; });
      };
    }
    function filtered() {
      var q = $("#bq").value.toLowerCase().trim(), f = $("#bf").value;
      return L.filter(function (l) {
        if (f === "failed" && !l.mailError) return false;
        if (f === "google" && !google(l)) return false;
        if (f === "typed" && google(l)) return false;
        if (f === "upd" && !l.updates) return false;
        if (f === "live" && !l.liveSessions) return false;
        if (f === "cpx" && !/^(Yes|Maybe)$/.test(l.certprepx || "")) return false;
        return !q || [l.name, l.email, l.phone, l.city, l.institute, l.icapRegNo, l.source, l.sourceOther].join(" ").toLowerCase().indexOf(q) >= 0;
      });
    }
    function info(l) {
      return BK[bookOf(l)].icap ? [l.institute, l.city, l.paper, l.attempt].filter(Boolean).map(esc).join(" · ") :
        [l.certprepx ? "CertPrepX: " + esc(l.certprepx) : "", l.liveSessions ? "Live sessions ✅" : "", l.updates ? "Updates ✅" : ""].filter(Boolean).join(" · ");
    }
    function status(l) {
      if (l.mailError) return '<span class="err" title="' + esc(l.mailError) + '">❌ not sent</span><br><button class="btn" data-rs="' + esc(l._id) + '">Resend</button>';
      var n = sentN(l);
      return (n ? "📧 sent" + (n > 1 ? " ×" + n : "") : '<span class="muted">sending…</span>') + (l.followups ? "<br>🎁 mock bonus sent" : "") +
        (l.followupError ? '<br><span class="err" title="' + esc(l.followupError) + '">mock bonus failed</span>' : "") + (google(l) ? "<br>✅ Google" : "");
    }
    function draw() {
      var rows = filtered();
      $("#bcnt").textContent = rows.length + " people";
      $("#btbl").innerHTML = '<tr><th>Last request</th><th>Book</th><th>Name</th><th>Email / phone</th><th>Email</th><th class="hide-sm">Heard via</th><th class="hide-sm">Details</th></tr>' +
        rows.map(function (l) {
          return "<tr><td>" + fmt(l.lastAt) + "</td><td>" + esc(BK[bookOf(l)].name) + "</td><td><b>" + esc(l.name) + "</b></td><td>" + esc(l.email) + "<br>" + esc(l.phone) + "</td><td>" + status(l) +
            '</td><td class="hide-sm">' + esc(l.source || "—") + (l.sourceOther ? "<br><span class=muted>" + esc(l.sourceOther) + "</span>" : "") + '</td><td class="hide-sm">' + info(l) + "</td></tr>";
        }).join("");
      $("#btbl").querySelectorAll("[data-rs]").forEach(function (b) {
        b.onclick = function () {
          b.disabled = true;
          call("resendBook", { id: b.dataset.rs }).then(function () { b.outerHTML = '<span class="ok">Resending… refresh in a minute</span>'; },
            function (e) { b.disabled = false; alertBox(e.message); });
        };
      });
    }
    $("#bq").oninput = draw; $("#bf").onchange = draw;
    $("#bref").onclick = function () { B = null; books(); };
    $("#bexp").onclick = function () {
      csv([["Book", "First request", "Last request", "Name", "Email", "Phone", "Signed in with", "Books sent", "Email error", "Heard via", "Other source", "CertPrepX", "Live sessions",
        "Updates", "City", "Institute", "ICAP reg. no.", "Paper", "Attempt", "Exam prep", "Recommend", "Campaign", "Referrer"]]
        .concat(filtered().map(function (l) {
          return [BK[bookOf(l)].name, fmt(l.firstAt), fmt(l.lastAt), l.name, l.email, l.phone, google(l) ? "Google" : "Typed email", sentN(l), l.mailError || "", l.source, l.sourceOther,
            l.certprepx, l.liveSessions ? "Yes" : "", l.updates ? "Yes" : "", l.city, l.institute, l.icapRegNo, l.paper, l.attempt, l.useExamPrep, l.recommend, l.utm, l.referrer];
        })), "book-leads-" + (bookFilter || "all") + "-" + pkt(Date.now()) + ".csv");
    };
    draw();
  }

  // ---------------------------------------------------------------- access
  // Updates the loaded data in place instead of reloading everything, so the page keeps its place.
  function setAccess(email, access, btn, subj) {
    subj = subj || subject;
    if (btn) btn.disabled = true;
    return call("setAccess", { email: email, subject: subj, access: access }).then(function (r) {
      (DS[subj] ? DS[subj].en : []).concat(REQ || []).forEach(function (e) {
        if (e.email === email && (e.subject || subj) === subj) { e.access = access; if (access === "approved") { e.approvedAt = e.approvedAt || Date.now(); e.approvedBy = e.approvedBy || me; } }
      });
      REQ = (REQ || []).filter(function (e) { return e.access === "requested"; });
      closeDrawer(); badges(); route();
      if (r && r.mailed === false) alertBox("Approved, but the email telling " + email + " failed. Please let them know yourself.");
    }, function (e) { alertBox(e.message); if (btn) btn.disabled = false; });
  }
  function alertBox(msg) { var p = document.createElement("p"); p.className = "err"; p.textContent = msg; app.prepend(p); }
  function accessButtons(s) {
    var a = s.en.access || "free", b = [], at = ' data-email="' + esc(s.email) + '" data-subj="' + esc(s.en.subject || subject) + '"';
    if (a !== "approved") b.push('<button class="btn primary" data-set="approved"' + at + ">" + (a === "blocked" ? "Unblock + approve" : "Approve") + "</button>");
    if (a === "requested") b.push('<button class="btn" data-set="free"' + at + ">Reject</button>");
    if (a === "approved") b.push('<button class="btn" data-set="free"' + at + ">Revoke</button>");
    if (a !== "blocked") b.push('<button class="btn red" data-set="blocked"' + at + ">Block</button>");
    return b.join("");
  }
  function wireAccess(root) {
    root.querySelectorAll("[data-set]").forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        if (b.dataset.set === "blocked" && !confirmBox("Block " + b.dataset.email + "? They will not be able to practise.")) return;
        setAccess(b.dataset.email, b.dataset.set, b, b.dataset.subj);
      };
    });
  }
  function confirmBox(msg) { return window.confirm(msg); }

  function requests() {   // every subject's requests on one list
    var rows = (REQ || []).filter(function (e) { return SUBJECTS[e.subject]; })
      .map(function (e) { return Object.assign({}, D.users[e.email] || {}, { email: e.email, en: e }); })
      .sort(function (a, b) { return (ts(a.en.requestedAt) || 0) - (ts(b.en.requestedAt) || 0); });
    app.innerHTML = "<h2>Access requests · all subjects</h2>" + (rows.length ? '<div class="card"><table><tr><th>Requested</th><th>Subject</th><th>Student</th><th>Institute / city</th>' +
      "<th>ICAP reg. no.</th><th>Free use</th><th>Note</th><th></th></tr>" + rows.map(function (s) {
        return '<tr><td>' + fmt(s.en.requestedAt) + "</td><td>" + esc(SUBJECTS[s.en.subject].short) + "</td><td><b>" + esc(s.name) + "</b><br>" + esc(s.email) + "<br>" + esc(s.phone) +
          "</td><td>" + esc(s.institute) + "<br>" + esc(s.city) + "</td><td>" + esc(s.icapRegNo || "—") + "</td><td>" + (s.en.mcqsUsed || (s.en.seenM || []).length || 0) +
          " MCQs<br>" + (s.en.mockPapers || 0) + " mocks</td><td>" + esc(s.en.note) + '</td><td style="white-space:nowrap">' + accessButtons(s) + "</td></tr>";
      }).join("") + "</table></div>" : '<p class="mxa-msg">No requests waiting. 🎉</p>');
    wireAccess(app);
  }

  // ---------------------------------------------------------------- students
  // ---- preparation: the same readiness formula as the student's Progress page (analyse() in caf3.js)
  var AREAS_BY = null;   // {subject: [{name, range, w, chs}]} from /assets/ca-areas.json (written by build_site.py)
  function loadAreas() {
    if (AREAS_BY) return Promise.resolve(AREAS_BY);
    return fetch("/assets/ca-areas.json").then(function (r) { return r.ok ? r.json() : {}; }, function () { return {}; }).then(function (j) { return (AREAS_BY = j || {}); });
  }
  function analyse(hist, nch, areasDef) {
    var st = {}, mcqTotal = 0, mcqRight = 0;
    for (var c = 1; c <= nch; c++) st[c] = { mc: 0, mn: 0, sm: 0, sx: 0, sp: 0, all: 0, allR: 0 };
    hist.forEach(function (a) {
      var d = a.detail || {}, mcq = d.mcq;
      if (!mcq && /^Chapter practice/.test(a.kind || "") && +a.chapters) { mcq = {}; mcq[+a.chapters] = [+a.correct || 0, +a.questions || 0]; }
      Object.keys(mcq || {}).forEach(function (ch) {
        var s = st[ch], v = mcq[ch];
        mcqTotal += v[1]; mcqRight += v[0];
        if (!s) return;
        s.all += v[1]; s.allR += v[0];
        if (s.mn < 60) { s.mc += v[0]; s.mn += v[1]; }
      });
      Object.keys(d.secb || {}).forEach(function (ch) {
        var s = st[ch], v = d.secb[ch];
        if (s && s.sp < 3) { s.sm += v[0]; s.sx += v[1]; s.sp++; }
      });
    });
    var chapters = Object.keys(st).map(function (ch) {
      var s = st[ch], mcq = s.mn ? s.mc / s.mn : null, sb = s.sx ? s.sm / s.sx : null;
      var mastery = mcq != null && sb != null ? 0.6 * mcq + 0.4 * sb : mcq != null ? mcq : sb != null ? sb : 0;
      var conf = Math.min(1, (s.mn + s.sp * 10) / 20);
      return { ch: +ch, answered: s.all, mcq: mcq, sb: sb, mastery: mastery, eff: mastery * conf, started: s.all > 0 || s.sp > 0, enough: s.mn + s.sp * 10 >= 20 };
    });
    var defs = areasDef && areasDef.length ? areasDef : [{ name: "All chapters", range: "", w: 1, chs: chapters.map(function (c) { return c.ch; }) }];
    var areas = defs.map(function (A) {
      var v = chapters.filter(function (c) { return A.chs.indexOf(c.ch) >= 0; });
      return { name: A.name, range: A.range, w: A.w, score: v.length ? v.reduce(function (t, c) { return t + c.eff; }, 0) / v.length : 0 };
    });
    var wsum = areas.reduce(function (t, a) { return t + a.w; }, 0) || 1;
    return { chapters: chapters, areas: areas, readiness: Math.round(100 * areas.reduce(function (t, a) { return t + a.w * a.score; }, 0) / wsum),
      mcqTotal: mcqTotal, mcqPct: mcqTotal ? Math.round(100 * mcqRight / mcqTotal) : null };
  }
  function chStatus(c) {
    if (!c.started) return ["Not started", "blocked"];
    if (c.mastery < 0.5) return ["Weak", "blocked"];
    if (c.mastery >= 0.7 && c.enough) return ["Ready", "approved"];
    return ["Building", "requested"];
  }
  var MOCK_RE = /^(MCQ-only mock|PRC mock|Mock Q1|Mock total|Assigned mock)/;
  // everything the table and the status page show for one student, worked out once per load
  function prep(s) {
    D._prep = D._prep || {};
    if (D._prep[s.email]) return D._prep[s.email];
    var S = SUBJECTS[subject], att = D.attempts.filter(function (a) { return a.email === s.email; });
    var an = analyse(att, S.chapters.length, (AREAS_BY || {})[subject]);
    var papers = {};   // one row per mock paper: the marked total wins over its MCQ part
    att.forEach(function (a) {
      if (!MOCK_RE.test(a.kind || "")) return;
      var code = /^Assigned mock/.test(a.kind) ? a.kind : a.kind.split(" ").pop(), cur = papers[code], total = /^(Mock total|Assigned|MCQ-only|PRC)/.test(a.kind);
      if (!cur || (total && !cur.total)) papers[code] = { t: ts(a.t), pct: a.pct, kind: a.kind, total: total, code: code };
    });
    var mockList = Object.keys(papers).map(function (k) { return papers[k]; }).sort(function (a, b) { return (b.t || 0) - (a.t || 0); });
    var d30 = Date.now() - 30 * 864e5, daily = att.filter(function (a) { return a.kind === "Daily challenge"; });
    var daily30 = daily.filter(function (a) { var t = ts(a.t); return t && t >= d30; });
    var dl = s.en.daily || {}, today = pkt(Date.now()), yday = pkt(Date.now() - 864e5);
    var last = att.length ? ts(att[0].t) : null;
    return (D._prep[s.email] = { an: an, att: att, mocks: mockList, daily: daily, daily30: daily30.length,
      dailyAvg: daily.length ? Math.round(daily.reduce(function (t, a) { return t + (a.pct || 0); }, 0) / daily.length) : null,
      streak: dl.last === today || dl.last === yday ? dl.streak || 0 : 0, bestStreak: dl.best || 0, last: last,
      notStarted: an.chapters.filter(function (c) { return !c.started; }).length });
  }
  function ranks() {   // rank by readiness among students who have practised at least once
    if (D._rank) return D._rank;
    var list = D.students.filter(function (s) { return prep(s).att.length; }).sort(function (a, b) { return prep(b).an.readiness - prep(a).an.readiness; });
    var r = { n: list.length, of: {} };
    list.forEach(function (s, i) { r.of[s.email] = i > 0 && prep(list[i - 1]).an.readiness === prep(s).an.readiness ? r.of[list[i - 1].email] : i + 1; });
    return (D._rank = r);
  }
  function bar(p) { var cls = p >= 70 ? "" : p >= 50 ? "mid" : "bad"; return '<span class="rbar"><i class="' + cls + '" style="width:' + Math.max(2, p) + '%"></i></span> ' + p + "%"; }
  function pct(v) { return v == null ? "—" : Math.round(v * 100) + "%"; }

  function students() {
    if (!AREAS_BY) return loadAreas().then(students);
    var R = ranks(), sortKey = "last", sortDir = -1, picked = {};
    app.innerHTML = '<h2>Students</h2><div class="tools"><input type="search" id="q" placeholder="Search name, email, phone, ICAP no., institute, city">' +
      '<select id="fa"><option value="">All access</option><option>approved</option><option>requested</option><option>free</option><option>blocked</option>' +
      '<option value="idle">Never practised</option><option value="idle14">No practice in 14 days</option><option value="weak">Readiness under 50%</option></select>' +
      '<button class="btn" id="exp">Export CSV</button><span class="muted" id="cnt"></span></div>' +
      '<div class="tools" id="selbar"><span id="seln" class="muted">Tick students to message them or assign work.</span> <button class="btn" id="selmsg" disabled>✉ Message selected</button> <button class="btn" id="selasg" disabled>📝 Assign to selected</button></div>' +
      '<div class="card" style="overflow-x:auto"><table id="tbl"></table></div>';
    var COLS = [["name", "Student"], ["ready", "Readiness"], ["rank", "Rank"], ["mcq", "MCQs"], ["mock", "Mocks"], ["daily", "Daily challenge"], ["ns", "Chapters not started"], ["access", "Access"], ["last", "Last practice"]];
    var val = {
      name: function (s) { return (s.name || s.email).toLowerCase(); }, ready: function (s) { return prep(s).an.readiness; },
      rank: function (s) { return -(R.of[s.email] || 1e9); }, mcq: function (s) { return prep(s).an.mcqTotal; }, mock: function (s) { return prep(s).mocks.length; },
      daily: function (s) { return prep(s).daily30; }, ns: function (s) { return prep(s).notStarted; }, access: function (s) { return s.en.access || "free"; },
      last: function (s) { return prep(s).last ? prep(s).last.getTime() : 0; }
    };
    function filtered() {
      var q = $("#q").value.toLowerCase().trim(), fa = $("#fa").value;
      return D.students.filter(function (s) {
        var P = prep(s);
        if (fa === "idle") { if (P.last) return false; }
        else if (fa === "idle14") { if (P.last && P.last >= Date.now() - 14 * 864e5) return false; }
        else if (fa === "weak") { if (!P.last || P.an.readiness >= 50) return false; }
        else if (fa && (s.en.access || "free") !== fa) return false;
        return !q || [s.name, s.email, s.phone, s.icapRegNo, s.institute, s.city].join(" ").toLowerCase().indexOf(q) >= 0;
      }).sort(function (a, b) { var x = val[sortKey](a), y = val[sortKey](b); return (x < y ? -1 : x > y ? 1 : 0) * sortDir; });
    }
    function selbar() {
      var n = Object.keys(picked).length;
      $("#seln").textContent = n ? n + " selected" : "Tick students to message them or assign work.";
      $("#selmsg").disabled = $("#selasg").disabled = !n;
    }
    function draw() {
      var rows = filtered();
      $("#cnt").textContent = rows.length + " students";
      $("#tbl").innerHTML = '<tr><th><input type="checkbox" id="all" title="Select all shown"></th>' + COLS.map(function (c) {
        return '<th class="sort" data-k="' + c[0] + '">' + c[1] + (sortKey === c[0] ? (sortDir > 0 ? " ▲" : " ▼") : "") + "</th>"; }).join("") + "</tr>" +
        rows.map(function (s) {
          var P = prep(s), m = P.mocks[0];
          return '<tr class="click" data-e="' + esc(s.email) + '"><td><input type="checkbox" class="pick" value="' + esc(s.email) + '"' + (picked[s.email] ? " checked" : "") + "></td>" +
            "<td><b>" + esc(s.name) + "</b><br><span class=muted>" + esc(s.email) + "<br>" + esc([s.institute, s.city].filter(Boolean).join(" · ")) + "</span></td>" +
            '<td style="white-space:nowrap">' + (P.last ? bar(P.an.readiness) : '<span class="muted">—</span>') + "</td>" +
            "<td>" + (R.of[s.email] ? "#" + R.of[s.email] + ' <span class="muted">of ' + R.n + "</span>" : "—") + "</td>" +
            "<td>" + P.an.mcqTotal + (P.an.mcqPct != null ? '<br><span class="muted">' + P.an.mcqPct + "% right</span>" : "") + "</td>" +
            "<td>" + P.mocks.length + (m && m.pct != null ? '<br><span class="muted">last ' + m.pct + "%</span>" : "") + "</td>" +
            "<td>" + P.daily30 + ' <span class="muted">of last 30 days</span>' + (P.streak ? "<br>🔥 " + P.streak + "-day streak" : "") + "</td>" +
            "<td>" + P.notStarted + ' <span class="muted">of ' + P.an.chapters.length + "</span></td>" +
            "<td>" + pill(s.en.access) + "</td><td>" + fmt(P.last) + "</td></tr>";
        }).join("");
      $("#all").checked = rows.length > 0 && rows.every(function (s) { return picked[s.email]; });
      $("#all").onclick = function (e) { e.stopPropagation(); var on = this.checked; rows.forEach(function (s) { if (on) picked[s.email] = 1; else delete picked[s.email]; }); draw(); selbar(); };
      document.querySelectorAll("#tbl th.sort").forEach(function (th) {
        th.onclick = function () { var k = th.dataset.k; sortDir = sortKey === k ? -sortDir : (k === "name" ? 1 : -1); sortKey = k; draw(); };
      });
      document.querySelectorAll("#tbl .pick").forEach(function (cb) {
        cb.onclick = function (e) { e.stopPropagation(); if (cb.checked) picked[cb.value] = 1; else delete picked[cb.value]; selbar(); };
      });
      document.querySelectorAll("#tbl tr.click").forEach(function (tr) { tr.onclick = function () { profile(tr.dataset.e); }; });
    }
    $("#q").oninput = draw;
    $("#fa").onchange = draw;
    $("#selmsg").onclick = function () { messageMany(Object.keys(picked)); };
    $("#selasg").onclick = function () { assignWork(Object.keys(picked)); };
    $("#exp").onclick = function () {
      csv([["Name", "Email", "Phone", "ICAP reg. no.", "Institute", "City", "Heard via", "Study guide", "Access", "Readiness %", "Rank", "MCQs answered", "MCQ % right",
        "Mock papers", "Last mock %", "Daily challenges (30 days)", "Streak", "Chapters not started", "Last practice"]].concat(filtered().map(function (s) {
        var P = prep(s);
        return [s.name, s.email, s.phone, s.icapRegNo, s.institute, s.city, s.source || (D.book[s.email] || {}).source || "", D.book[s.email] ? "Yes" : "", s.en.access,
          P.last ? P.an.readiness : "", R.of[s.email] || "", P.an.mcqTotal, P.an.mcqPct == null ? "" : P.an.mcqPct, P.mocks.length, P.mocks[0] && P.mocks[0].pct != null ? P.mocks[0].pct : "",
          P.daily30, P.streak, P.notStarted, P.last ? P.last.toISOString() : ""];
      })), "students-" + subject + ".csv");
    };
    draw();
  }

  function drawer(html) {
    var d = $(".drawer") || document.body.appendChild(Object.assign(document.createElement("div"), { className: "drawer" }));
    d.innerHTML = '<button class="btn x">Close ✕</button>' + html;
    $(".x", d).onclick = function () { d.remove(); };
    return d;
  }

  function profile(email) {
    if (!AREAS_BY) return loadAreas().then(function () { profile(email); });
    var s = D.students.filter(function (x) { return x.email === email; })[0];
    if (!s) return;
    var S = SUBJECTS[subject], P = prep(s), R = ranks(), att = P.att, names = {};
    S.chapters.forEach(function (c) { names[c[0]] = c[1]; });
    var gr = D.gradings.filter(function (g) { return g.email === email; });
    var sub = D.submissions.filter(function (x) { return x.email === email; });
    var tasks = (D.tasks || []).filter(function (t) { return (t.emails || []).indexOf(email) >= 0; }).sort(function (a, b) { return b.created - a.created; });
    var titles = {}; D.assignments.forEach(function (a) { titles[a._id] = a.title; });
    var hist = att.map(function (a) { return { t: (ts(a.t) || new Date(0)).getTime(), kind: a.kind, chapters: a.chapters, questions: a.questions, detail: a.detail }; });
    var groups = { "Not started": [], Weak: [], Building: [], Ready: [] };
    P.an.chapters.forEach(function (c) { groups[chStatus(c)[0]].push(c.ch); });
    var d = drawer("<h2>" + esc(s.name) + "</h2><p>" + esc(email) + " · " + esc(s.phone) + "<br>" + esc(s.institute) + " · " + esc(s.city) +
      "<br>ICAP reg. no.: <b>" + esc(s.icapRegNo || "not given") + "</b></p><p style=\"margin:10px 0\">" + pill(s.en.access) +
      (s.en.approvedAt ? ' <span class="muted">approved ' + fmt(s.en.approvedAt) + (s.en.approvedBy ? " by " + esc(s.en.approvedBy) : "") + "</span>" : "") + "</p>" +
      '<p><button class="btn primary" id="asg1">📝 Assign work</button> <button class="btn" id="msg1">✉ Message this student</button> ' + accessButtons(s) + "</p>" +
      "<h3>Preparation status</h3>" +
      '<div class="kpis">' + kpi(P.last ? P.an.readiness + "%" : "—", "Readiness") + kpi(R.of[email] ? "#" + R.of[email] + " of " + R.n : "—", "Rank in " + esc(S.short)) +
        kpi(P.an.mcqTotal, "MCQs answered") + kpi(P.an.mcqPct == null ? "—" : P.an.mcqPct + "%", "MCQs right") + kpi(P.mocks.length, "Mock papers") +
        kpi(P.daily.length, "Daily challenges") + kpi(P.streak, "Day streak") + kpi(fmt(P.last) || "never", "Last practice") + "</div>" +
      '<p class="muted">Same score the student sees on their Progress page: recent MCQ and written results per chapter, weighted by syllabus area. A chapter needs about 20 answers to count fully.</p>' +
      P.an.areas.map(function (a) { return '<div class="hbar"><span>' + esc(a.name) + (a.range ? " (" + esc(a.range) + ")" : "") + "</span><i class=\"" + (a.score >= 0.7 ? "" : a.score >= 0.5 ? "mid" : "bad") +
        '" style="width:' + Math.max(1, a.score * 100) + '%"></i><b>' + Math.round(a.score * 100) + "%</b></div>"; }).join("") +
      '<p style="margin-top:10px">' + ["Not started", "Weak", "Building", "Ready"].map(function (k) {
        return "<b>" + k + ":</b> " + (groups[k].length ? "Ch " + groups[k].join(", ") : "none"); }).join("<br>") + "</p>" +
      "<table><tr><th>Chapter</th><th>MCQs answered</th><th>MCQs right</th><th>Written</th><th>Status</th></tr>" + P.an.chapters.map(function (c) {
        var st = chStatus(c);
        return "<tr><td>" + c.ch + ". " + esc(names[c.ch] || "") + "</td><td>" + c.answered + "</td><td>" + pct(c.mcq) + "</td><td>" + pct(c.sb) + '</td><td><span class="pill ' + st[1] + '">' + st[0] + "</span></td></tr>";
      }).join("") + "</table>" +
      "<h3>Work assigned</h3>" + (tasks.length || sub.length ? "<table><tr><th>Work</th><th>Set</th><th>Deadline</th><th>Progress</th><th></th></tr>" +
        tasks.map(function (t) {
          var pr = taskProgressOf(t, hist), done = t.chapters.every(function (c) { return (pr[c] || 0) >= t.n; });
          return "<tr><td><b>Practice:</b> " + t.n + " MCQs · Ch " + t.chapters.join(", ") + (t.note ? '<br><span class="muted">' + esc(t.note) + "</span>" : "") + "</td><td>" + fmt(t.created) + "<br><span class=muted>" + esc(t.createdBy) + "</span></td><td>" + fmt(t.deadline) +
            "</td><td>" + (done ? '<span class="pill approved">Done</span>' : t.chapters.map(function (c) { return "Ch " + c + ": " + Math.min(pr[c] || 0, t.n) + "/" + t.n; }).join("<br>")) +
            "</td><td>" + (t.active ? '<button class="btn" data-tclose="' + t._id + '">Close</button>' : '<span class="muted">closed</span>') + "</td></tr>";
        }).join("") +
        sub.map(function (x) {
          return "<tr><td><b>Mock:</b> " + esc(titles[x.assignment] || x.assignment) + "</td><td></td><td></td><td>" + (x.submitted ? (x.max ? x.total + "/" + x.max + " (" + x.pct + "%)" : "submitted") : "started, not submitted") + "</td><td></td></tr>";
        }).join("") + "</table>" : '<p class="muted">Nothing assigned yet.</p>') +
      ((s.en.messages || []).length ? "<h3>Messages sent</h3><ul style=\"margin:0 0 0 18px\">" + s.en.messages.slice(-5).reverse().map(function (m) {
        return "<li>" + fmt(m.at) + " · " + esc(m.by) + "<br><span class=muted>" + esc(m.text) + "</span></li>"; }).join("") + "</ul>" : "") +
      "<h3>Mock papers</h3>" + (P.mocks.length ? "<table><tr><th>When</th><th>Paper</th><th>Score</th></tr>" + P.mocks.map(function (m) {
        return "<tr><td>" + fmt(m.t) + "</td><td>" + esc(m.kind) + "</td><td>" + (m.pct == null ? "—" : m.pct + "%") + "</td></tr>"; }).join("") + "</table>" : '<p class="muted">None.</p>') +
      "<h3>Daily challenge</h3><p>" + P.daily.length + " done · " + P.daily30 + " in the last 30 days · current streak " + P.streak + " · best " + P.bestStreak +
        (P.dailyAvg != null ? " · average " + P.dailyAvg + "%" : "") + "</p>" +
      "<h3>AI-graded papers</h3>" + (gr.length ? "<table><tr><th>When</th><th>Paper</th><th>Marks</th><th></th></tr>" + gr.map(function (g) {
        return "<tr><td>" + fmt(g.created) + "</td><td>" + esc(g.paper) + "</td><td>" + g.marks + "/" + g.max + '</td><td><button class="btn" data-g="' + g._id + '">Review</button></td></tr>';
      }).join("") + "</table>" : '<p class="muted">None.</p>') +
      "<h3>All attempts</h3>" + (att.length ? "<table><tr><th>When</th><th>Type</th><th>Chapters</th><th>Mode</th><th>Score</th></tr>" + att.slice(0, 200).map(function (a) {
        return "<tr><td>" + fmt(a.t) + "</td><td>" + esc(a.kind) + "</td><td>" + esc(a.chapters) + "</td><td>" + esc(a.mode) + "</td><td>" +
          (a.questions ? a.correct + "/" + a.questions + " (" + a.pct + "%)" : "—") + "</td></tr>";
      }).join("") + "</table>" : '<p class="muted">None.</p>'));
    wireAccess(d);
    $("#msg1", d).onclick = function () { messageOne(email); };
    $("#asg1", d).onclick = function () { assignWork([email], groups["Not started"].concat(groups.Weak)); };
    d.querySelectorAll("[data-g]").forEach(function (b) { b.onclick = function () { review("grading", b.dataset.g); }; });
    d.querySelectorAll("[data-tclose]").forEach(function (b) {
      b.onclick = function () {
        if (!confirmBox("Close this task? The student will no longer see it.")) return;
        b.disabled = true;
        call("closeTask", { id: b.dataset.tclose }).then(function () { return reload(); }).then(function () { profile(email); }, function (e) { alertBox(e.message); b.disabled = false; });
      };
    });
  }

  // MCQs answered per task chapter since the task was set (same rule as taskProgress() in firebase/functions/logic.js)
  function taskProgressOf(task, hist) {
    var out = {};
    task.chapters.forEach(function (c) { out[c] = 0; });
    hist.forEach(function (a) {
      if (!(a.t >= task.created)) return;
      var mcq = (a.detail || {}).mcq;
      if (!mcq && /^Chapter practice/.test(a.kind || "") && +a.chapters) { mcq = {}; mcq[+a.chapters] = [0, +a.questions || 0]; }
      Object.keys(mcq || {}).forEach(function (ch) { if (ch in out) out[ch] += +(mcq[ch] || [])[1] || 0; });
    });
    return out;
  }

  function nameList(emails) {
    return emails.map(function (e) { var s = D.students.filter(function (x) { return x.email === e; })[0]; return esc((s && s.name) || e); }).join(", ");
  }

  // one message to several chosen students: emailed (BCC) and shown on each student's Progress page
  function messageMany(emails) {
    if (emails.length === 1) return messageOne(emails[0]);
    var d = drawer("<h2>Message " + emails.length + " students</h2><p class=muted>" + nameList(emails) + " · " + esc(SUBJECTS[subject].short) + "</p>" +
      '<textarea id="mmt2" rows="7" maxlength="1500" style="width:100%" placeholder="Write your message"></textarea>' +
      '<p class="muted">Sent by email (students do not see each other\'s addresses) and shown under "From your teacher" on their Progress page.</p>' +
      '<p><button class="btn primary" id="mms2">Send</button> <span id="mmr2"></span></p>');
    $("#mms2", d).onclick = function () {
      var btn = this, text = $("#mmt2", d).value.trim();
      if (!text) return ($("#mmr2", d).innerHTML = '<span class="err">Write a message.</span>');
      btn.disabled = true;
      call("messageStudents", { subject: subject, emails: emails, text: text }).then(function (r) {
        $("#mmr2", d).innerHTML = '<span class="ok">Saved for ' + r.saved + " students · emailed " + r.sent + ".</span>";
        D.students.forEach(function (s) { if (emails.indexOf(s.email) >= 0) (s.en.messages = s.en.messages || []).push({ at: Date.now(), by: me, text: text }); });
      }, function (er) { $("#mmr2", d).innerHTML = '<span class="err">' + esc(er.message) + "</span>"; btn.disabled = false; });
    };
  }

  // assign a practice task (n MCQs per chapter) or a mock paper to one or more chosen students
  function assignWork(emails, tick) {
    var S = SUBJECTS[subject], def = new Date(Date.now() + 7 * 864e5); def.setHours(23, 59, 0, 0);
    var local = new Date(def.getTime() - def.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    tick = tick || [];
    var d = drawer("<h2>Assign work</h2><p class=muted>To " + (emails.length === 1 ? nameList(emails) : emails.length + " students: " + nameList(emails)) + " · " + esc(S.short) + "</p><div class=\"form\">" +
      '<label>Type<select id="awt"><option value="task">Practice task: MCQs in each chapter</option><option value="mcq">Mock paper: MCQs only</option><option value="full">Mock paper: ' +
        (S.prc ? "PRC exam pattern" : "full ICAP paper (MCQs + written, AI-marked)") + "</option></select></label>" +
      '<label id="awnw">MCQs per chapter<input id="awn" type="number" min="5" max="200" value="20"></label>' +
      '<label id="awmw" hidden>Number of MCQs<input id="awm" type="number" min="5" max="100" value="30"></label>' +
      '<label id="awtw" hidden>Mock title<input id="awti" maxlength="120" placeholder="e.g. Revision test: weak chapters"></label>' +
      '<label>Deadline<input id="awd" type="datetime-local" value="' + local + '"></label>' +
      '<label id="awnotew">Note for the student (optional)<input id="awnote" maxlength="500" placeholder="e.g. Read the chapter summary first"></label></div>' +
      '<h3>Chapters</h3>' + (tick.length ? '<p class="muted">Weak and not-started chapters are ticked for you.</p>' : "") + '<div class="chips" id="awch">' + S.chapters.map(function (c) {
        return '<label><input type="checkbox" value="' + c[0] + '"' + (tick.indexOf(c[0]) >= 0 ? " checked" : "") + "> Ch " + c[0] + " " + esc(c[1]) + "</label>"; }).join("") + "</div>" +
      '<p style="margin-top:14px"><button class="btn primary" id="awgo">Assign and email</button> <span id="awr"></span></p>');
    $("#awt", d).onchange = function () {
      var task = this.value === "task";
      $("#awnw", d).hidden = $("#awnotew", d).hidden = !task; $("#awtw", d).hidden = task; $("#awmw", d).hidden = this.value !== "mcq";
    };
    $("#awgo", d).onclick = function () {
      var type = $("#awt", d).value, chs = [].map.call(d.querySelectorAll("#awch input:checked"), function (i) { return +i.value; });
      var dl = new Date($("#awd", d).value).getTime(), out = $("#awr", d), btn = this;
      if (!chs.length) return (out.innerHTML = '<span class="err">Tick at least one chapter.</span>');
      if (!(dl > Date.now())) return (out.innerHTML = '<span class="err">The deadline must be in the future.</span>');
      if (type !== "task" && !$("#awti", d).value.trim()) return (out.innerHTML = '<span class="err">Add a title.</span>');
      btn.disabled = true;
      var job = type === "task"
        ? call("createTask", { subject: subject, emails: emails, chapters: chs, n: +$("#awn", d).value, note: $("#awnote", d).value.trim(), deadline: dl })
            .then(function (r) { return "Task set for " + r.students + " student" + (r.students === 1 ? "" : "s") + " · emailed " + r.sent + "."; })
        : call("createAssignment", { subject: subject, title: $("#awti", d).value.trim(), type: type, n: +$("#awm", d).value, chapters: chs, target: { kind: "emails", emails: emails }, deadline: dl })
            .then(function (r) { return "Mock assigned · emailed " + r.emailed + "."; });
      job.then(function (msg) { return reload().then(function () { out.innerHTML = '<span class="ok">' + esc(msg) + "</span>"; }); },
        function (e) { out.innerHTML = '<span class="err">' + esc(e.message) + "</span>"; btn.disabled = false; });
    };
  }

  // an email to one student in the current subject (owner and helpers); replies go to the owner's inbox
  function messageOne(email) {
    var s = D.students.filter(function (x) { return x.email === email; })[0] || { email: email };
    var d = drawer("<h2>Message " + esc(s.name || email) + "</h2><p class=muted>" + esc(email) + " · " + esc(SUBJECTS[subject].short) + "</p>" +
      '<textarea id="m1t" rows="7" maxlength="1500" style="width:100%" placeholder="Write your message"></textarea>' +
      '<p><button class="btn primary" id="m1s">Send email</button> <button class="btn" id="m1b">Back to profile</button> <span id="m1r"></span></p>');
    $("#m1b", d).onclick = function () { profile(email); };
    $("#m1s", d).onclick = function () {
      var btn = this, text = $("#m1t", d).value.trim();
      if (!text) return ($("#m1r", d).innerHTML = '<span class="err">Write a message.</span>');
      btn.disabled = true;
      call("messageStudent", { email: email, subject: subject, text: text }).then(function () {
        $("#m1r", d).innerHTML = '<span class="ok">Sent.</span>';
        if (s.en) (s.en.messages = s.en.messages || []).push({ at: Date.now(), by: me, text: text });
      }, function (er) { $("#m1r", d).innerHTML = '<span class="err">' + esc(er.message) + "</span>"; btn.disabled = false; });
    };
  }

  // the assigned paper with answers and model answers: staff only, fetched from the server (the bank is never readable here)
  function viewPaper(a) {
    var d = drawer("<h2>" + esc(a.title) + '</h2><p class="muted">Loading the paper…</p>');
    var tbl = function (t) {
      return '<table><caption style="text-align:left;font-weight:600">' + esc(t.caption || "") + "</caption><tr>" + (t.headers || []).map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") + "</tr>" +
        (t.rows || []).map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table>";
    };
    call("assignmentPaper", { id: a._id }).then(function (r) {
      var p = r.paper, ok = function (q, i) { return Array.isArray(q.answer) ? q.answer.indexOf(i) >= 0 : q.answer === i; };
      d.innerHTML = '<button class="btn x">Close ✕</button><h2>' + esc(p.title) + '</h2><p class="muted">Staff only: answers and model answers are never shown to students. Ch ' +
        p.chapters.join(", ") + " · deadline " + fmt(p.deadline) + ' <button class="btn" id="pprint">Print</button></p>' +
        (p.mcq.length ? "<h3>MCQs (" + p.mcq.length + ")</h3>" + p.mcq.map(function (q, n) {
          return '<div style="margin:14px 0;padding-bottom:10px;border-bottom:1px solid #eee"><p><b>' + (n + 1) + ".</b> " + esc(q.q) + (q.marks ? " <span class=muted>(" + q.marks + " marks)</span>" : "") + "</p>" +
            (q.table ? tbl(q.table) : "") + (q.figure ? '<img src="' + esc(q.figure) + '" alt="" style="max-width:100%">' : "") +
            '<ol type="A" style="margin:6px 0 6px 22px">' + q.options.map(function (o, i) {
              return "<li" + (ok(q, i) ? ' style="color:#0F7A4A;font-weight:600"' : "") + ">" + esc(o) + (ok(q, i) ? " ✔" : "") + "</li>"; }).join("") + "</ol>" +
            (q.explain ? '<p class="muted">' + esc(q.explain) + "</p>" : "") + "</div>";
        }).join("") : "") +
        p.secb.map(function (q, n) {
          return "<h3>Question " + (n + 2) + " · " + esc(q.topic || "") + " (" + q.marks + " marks)</h3>" + (q.scenario ? "<p>" + esc(q.scenario) + "</p>" : "") + (q.tables || []).map(tbl).join("") +
            q.parts.map(function (pt) {
              return "<p><b>(" + esc(pt.label) + ")</b> " + esc(pt.text) + " <span class=muted>[" + pt.marks + ' marks]</span></p><p style="background:#F1F8F4;padding:8px 12px;border-radius:6px"><b>Suggested answer:</b> ' +
                esc(pt.answer).replace(/\n/g, "<br>") + "</p>";
            }).join("");
        }).join("") +
        p.fs.map(function (q) {
          return "<h3>" + esc(q.title || "Structured question") + " (" + q.marks + " marks)</h3>" + (q.scenario ? "<p>" + esc(q.scenario) + "</p>" : "") + (q.tables || []).map(tbl).join("") +
            "<table><tr><th>Line</th><th>Answer</th><th>Marks</th></tr>" + q.lines.map(function (l) {
              return "<tr><td>" + esc(l.label) + "</td><td><b>" + esc(l.choices ? l.choices[l.answer] : Number(l.answer).toLocaleString("en-US")) + "</b></td><td>" + l.marks + "</td></tr>"; }).join("") + "</table>";
        }).join("");
      $(".x", d).onclick = function () { d.remove(); };
      $("#pprint", d).onclick = function () {
        var w = window.open("", "_blank");
        w.document.write("<!doctype html><title>" + esc(p.title) + "</title><body style=\"font:14px Arial;max-width:800px;margin:auto\">" + d.innerHTML.replace(/<button[^>]*>.*?<\/button>/g, "") + "</body>");
        w.document.close(); w.print();
      };
    }, function (er) { d.innerHTML = '<button class="btn x">Close ✕</button><p class="err">' + esc(er.message) + "</p>"; $(".x", d).onclick = function () { d.remove(); }; });
  }

  // ---------------------------------------------------------------- AI marking review
  function marking() {
    var titles = {}; D.assignments.forEach(function (a) { titles[a._id] = a.title; });
    var items = D.gradings.map(function (g) { return { kind: "grading", id: g._id, t: g.created, email: g.email, what: "Self-built mock " + g.paper, marks: g.marks, max: g.max, reviewed: g.review }; })
      .concat(D.submissions.filter(function (s) { return s.secb; }).map(function (s) {
        return { kind: "submission", id: s._id, t: s.submitted, email: s.email, what: "Assigned: " + (titles[s.assignment] || s.assignment), marks: s.secb.total, max: s.secb.max, reviewed: s.review };
      })).sort(function (a, b) { return (ts(b.t) || 0) - (ts(a.t) || 0); });
    var todo = items.filter(function (x) { return !x.reviewed; }).length;
    app.innerHTML = "<h2>AI marking</h2>" + (items.length ? '<div class="tools"><select id="mf"><option value="">All papers (' + items.length + ")</option>" +
      '<option value="todo"' + (todo ? " selected" : "") + ">Not reviewed yet (" + todo + ")</option></select></div>" +
      '<div class="card"><table id="mtbl"></table></div>' : '<p class="mxa-msg">No AI-marked papers yet.' + (SUBJECTS[subject].prc ? " AI marking is used for CAF papers." : "") + "</p>");
    function draw() {
      var only = $("#mf").value === "todo";
      $("#mtbl").innerHTML = "<tr><th>When</th><th>Student</th><th>Paper</th><th>Q2–Q7 marks</th><th>Reviewed</th></tr>" +
        items.filter(function (x) { return !only || !x.reviewed; }).map(function (x) {
          var u = D.users[x.email] || {};
          return '<tr class="click" data-k="' + x.kind + '" data-id="' + esc(x.id) + '"><td>' + fmt(x.t) + "</td><td>" + esc(u.name || x.email) + "</td><td>" + esc(x.what) +
            "</td><td>" + x.marks + "/" + x.max + (x.max ? ' <span class="muted">(' + Math.round(x.marks / x.max * 100) + "%)</span>" : "") + "</td><td>" +
            (x.reviewed ? '<span class="ok">✔ ' + esc(x.reviewed.by) + "</span>" : '<span class="muted">not yet</span>') + "</td></tr>";
        }).join("");
      app.querySelectorAll("tr.click").forEach(function (tr) { tr.onclick = function () { review(tr.dataset.k, tr.dataset.id); }; });
    }
    if (items.length) { $("#mf").onchange = draw; draw(); }
  }

  function review(kind, id) {
    var doc = (kind === "grading" ? D.gradings : D.submissions).filter(function (x) { return x._id === id; })[0];
    if (!doc) return;
    var perQ = (kind === "grading" ? doc.detail : (doc.secb || {}).perQ) || [], u = D.users[doc.email] || {};
    var d = drawer("<h2>Review marks</h2><p><b>" + esc(u.name || doc.email) + "</b> · " + esc(doc.email) + "<br>" + (kind === "grading" ? "Paper " + esc(doc.paper) : "Assigned mock") +
      " · " + fmt(kind === "grading" ? doc.created : doc.submitted) + (doc.model ? ' · <span class="muted">' + esc(doc.model) + "</span>" : "") + "</p>" +
      '<p class="files" id="files"></p>' + (doc.overall || (doc.secb && doc.secb.overall) ? "<h3>AI summary</h3><p>" + esc(doc.overall || doc.secb.overall) + "</p>" : "") +
      perQ.map(function (q) {
        return "<h3>Question " + q.number + " · " + esc(q.topic || "") + " (" + q.marks + "/" + q.max + ')</h3><table class="parts"><tr><th>Part</th><th>Marks</th><th>AI feedback</th></tr>' +
          q.parts.map(function (p) {
            return "<tr><td>(" + esc(p.label) + ')</td><td><input type="number" step="0.5" min="0" max="' + p.max + '" value="' + p.awarded + '" data-q="' + esc(q.id) +
              '" data-p="' + esc(p.label) + '"> / ' + p.max + "</td><td>" + esc(p.feedback) + "</td></tr>";
          }).join("") + "</table>";
      }).join("") + '<p style="margin-top:16px"><button class="btn primary" id="saveMarks">Save marks</button> <span id="sv"></span></p>');
    var files = $("#files", d);
    if (doc.driveFolder) files.innerHTML = '<a href="' + esc(doc.driveFolder) + '" target="_blank" rel="noopener">Answer sheets (Google Drive) ↗</a>';
    (doc.files || []).forEach(function (path, i) {
      firebase.storage().ref(path).getDownloadURL().then(function (url) {
        files.insertAdjacentHTML("beforeend", '<a href="' + url + '" target="_blank" rel="noopener">Page ' + (i + 1) + " ↗</a>");
      });
    });
    $("#saveMarks", d).onclick = function () {
      var parts = {};
      d.querySelectorAll("input[data-q]").forEach(function (i) { (parts[i.dataset.q] = parts[i.dataset.q] || {})[i.dataset.p] = Number(i.value); });
      this.disabled = true;
      call("reviewMarks", { kind: kind, id: id, parts: parts }).then(function (r) {
        $("#sv", d).innerHTML = '<span class="ok">Saved. New Q2–Q7 total: ' + r.total + "</span>";
        reload();   // the drawer stays open; the list behind it shows "reviewed"
      }, function (e) { $("#sv", d).innerHTML = '<span class="err">' + esc(e.message) + "</span>"; $("#saveMarks", d).disabled = false; });
    };
  }

  // ---------------------------------------------------------------- assigned mocks (owner)
  function mocks() {
    var S = SUBJECTS[subject], inst = {};
    D.students.forEach(function (s) { if (s.institute) inst[s.institute.trim()] = 1; });
    var subs = {}; D.submissions.forEach(function (s) { (subs[s.assignment] = subs[s.assignment] || []).push(s); });
    var def = new Date(Date.now() + 7 * 864e5); def.setHours(23, 59, 0, 0);
    var local = new Date(def.getTime() - def.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    app.innerHTML = "<h2>Assigned mocks</h2><div class=\"card\"><h3 style=\"margin-top:0\">Create a mock</h3><div class=\"form\">" +
      '<label>Title<input id="mt" maxlength="120" placeholder="e.g. Week 3 test: Chapters 1-5"></label>' +
      '<label>Type<select id="mty"><option value="full">' + (SUBJECTS[subject].prc ? (subject === "icap-prc1" ? "PRC exam pattern (40 MCQs + structured question)" : "PRC exam pattern (50 MCQs)") : "Full ICAP paper (15 MCQs + Q2–Q7, AI-marked)") + '</option><option value="mcq">MCQs only</option></select></label>' +
      '<label id="mnw" hidden>Number of MCQs<input id="mn" type="number" min="5" max="100" value="30"></label>' +
      '<label>Deadline<input id="md" type="datetime-local" value="' + local + '"></label>' +
      '<label>Send to<select id="mtg"><option value="all">All approved students</option><option value="institute">One institute</option><option value="emails">Chosen students</option></select></label>' +
      '<label id="miw" hidden>Institute<select id="mi">' + Object.keys(inst).sort().map(function (i) { return "<option>" + esc(i) + "</option>"; }).join("") + "</select></label></div>" +
      '<div id="mew" hidden><h3>Choose students</h3><div class="chips">' + D.students.filter(function (s) { return s.en.access === "approved"; }).map(function (s) {
        return '<label><input type="checkbox" value="' + esc(s.email) + '">' + esc(s.name || s.email) + "</label>";
      }).join("") + "</div></div>" +
      '<h3>Chapters</h3><div class="chips" id="mch">' + S.chapters.map(function (c) { return '<label><input type="checkbox" value="' + c[0] + '"> Ch ' + c[0] + " " + esc(c[1]) + "</label>"; }).join("") +
      '</div><p style="margin-top:14px"><button class="btn primary" id="mgo">Create and assign</button> <span id="mres"></span></p></div>' +
      "<h3>Mocks</h3>" + (D.assignments.length ? '<div class="card"><table><tr><th>Mock</th><th>Sent to</th><th>Deadline</th><th>Submitted</th><th>Average</th><th></th></tr>' +
        D.assignments.sort(function (a, b) { return (ts(b.created) || 0) - (ts(a.created) || 0); }).map(function (a) {
          var s = (subs[a._id] || []).filter(function (x) { return x.submitted; }), avg = s.length ? Math.round(s.reduce(function (t, x) { return t + (x.pct || 0); }, 0) / s.length) : null;
          var to = a.target.kind === "all" ? "All approved" : a.target.kind === "institute" ? esc(a.target.institute) : (a.target.emails || []).length + " students";
          return '<tr class="click" data-a="' + a._id + '"><td><b>' + esc(a.title) + "</b><br><span class=muted>" + (a.type === "mcq" ? a.mcq.length + " MCQs" : a.type === "prc" ? a.mcq.length + " MCQs + structured" : "15 MCQs + Q2–Q7") +
            " · Ch " + a.chapters.join(", ") + "</span></td><td>" + to + "</td><td>" + fmt(a.deadline) + "</td><td>" + s.length + "</td><td>" + (avg == null ? "—" : avg + "%") +
            '</td><td style="white-space:nowrap"><button class="btn" data-paper="' + a._id + '">Paper</button> ' + (a.active ? '<button class="btn" data-msg="' + a._id + '">Message</button> ' +
              '<button class="btn red" data-close="' + a._id + '">Close</button>' : '<span class="muted">closed</span>') + "</td></tr>";
        }).join("") + "</table></div>" : '<p class="muted">No mocks yet.</p>');
    $("#mty").onchange = function () { $("#mnw").hidden = this.value !== "mcq"; };
    $("#mtg").onchange = function () { $("#miw").hidden = this.value !== "institute"; $("#mew").hidden = this.value !== "emails"; };
    $("#mgo").onclick = function () {
      var chs = [].map.call(document.querySelectorAll("#mch input:checked"), function (i) { return +i.value; });
      var tg = $("#mtg").value, target = { kind: tg };
      if (tg === "institute") target.institute = $("#mi").value;
      if (tg === "emails") target.emails = [].map.call(document.querySelectorAll("#mew input:checked"), function (i) { return i.value; });
      var dl = new Date($("#md").value).getTime();
      if (!$("#mt").value.trim()) return ($("#mres").innerHTML = '<span class="err">Add a title.</span>');
      if (!chs.length) return ($("#mres").innerHTML = '<span class="err">Tick at least one chapter.</span>');
      if (tg === "emails" && !target.emails.length) return ($("#mres").innerHTML = '<span class="err">Choose at least one student.</span>');
      var btn = this; btn.disabled = true;
      call("createAssignment", { subject: subject, title: $("#mt").value.trim(), type: $("#mty").value, n: +$("#mn").value, chapters: chs, target: target, deadline: dl })
        .then(function (r) { return reload().then(function () { $("#mres").innerHTML = '<span class="ok">Mock assigned and emailed to ' + r.emailed + " student" + (r.emailed === 1 ? "" : "s") + ".</span>"; }); },
          function (e) { $("#mres").innerHTML = '<span class="err">' + esc(e.message) + "</span>"; btn.disabled = false; });
    };
    // short message or reminder to the mock's students (owner and helpers)
    app.querySelectorAll("[data-msg]").forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        var a = D.assignments.filter(function (x) { return x._id === b.dataset.msg; })[0];
        var sentBefore = (a.messages || []).slice(-5).reverse().map(function (m) { return "<li>" + fmt(m.at) + " · " + esc(m.by) + " · sent to " + m.sent + "<br><span class=muted>" + esc(m.text) + "</span></li>"; }).join("");
        var d = drawer("<h2>Message: " + esc(a.title) + "</h2>" + (sentBefore ? '<h3>Already sent</h3><ul style="margin:0 0 14px 18px">' + sentBefore + "</ul>" : "") +
          '<textarea id="mmt" rows="5" maxlength="500" style="width:100%">Reminder: please complete "' + esc(a.title) + '" before ' + fmt(a.deadline) + ".</textarea>" +
          '<p><label><input type="checkbox" id="mmp" checked> Only students who have not submitted yet</label></p>' +
          '<p><button class="btn primary" id="mms">Send email</button> <span id="mmr"></span></p>');
        $("#mms", d).onclick = function () {
          var btn = this; btn.disabled = true;
          call("messageAssignment", { id: a._id, text: $("#mmt", d).value, onlyPending: $("#mmp", d).checked }).then(function (r) {
            $("#mmr", d).innerHTML = '<span class="ok">Sent to ' + r.sent + " student" + (r.sent === 1 ? "" : "s") + ".</span>";
          }, function (er) { $("#mmr", d).innerHTML = '<span class="err">' + esc(er.message) + "</span>"; btn.disabled = false; });
        };
      };
    });
    app.querySelectorAll("[data-paper]").forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); viewPaper(D.assignments.filter(function (x) { return x._id === b.dataset.paper; })[0]); };
    });
    app.querySelectorAll("[data-close]").forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        if (!confirmBox("Close this mock? Students will no longer be able to start or submit it.")) return;
        call("closeAssignment", { id: b.dataset.close }).then(reload, function (er) { alertBox(er.message); });
      };
    });
    app.querySelectorAll("tr[data-a]").forEach(function (tr) {
      tr.onclick = function () {
        var a = D.assignments.filter(function (x) { return x._id === tr.dataset.a; })[0], s = subs[a._id] || [];
        var d = drawer("<h2>" + esc(a.title) + "</h2><p>Deadline " + fmt(a.deadline) + " · created by " + esc(a.createdBy) + " <button class=\"btn\" id=\"dpaper\">View paper with answers</button></p><table><tr><th>Student</th><th>Submitted</th><th>MCQs</th><th>Q2–Q7</th><th>Total</th><th></th></tr>" +
          (s.length ? s.map(function (x) {
            var u = D.users[x.email] || {};
            return "<tr><td>" + esc(u.name || x.email) + "</td><td>" + (x.submitted ? fmt(x.submitted) + (x.submittedLate ? " (late)" : "") : "started") + "</td><td>" +
              (x.mcq ? x.mcq.correct + "/" + x.mcq.total : "—") + "</td><td>" + (x.secb ? x.secb.total + "/" + x.secb.max : "—") + "</td><td>" + (x.max ? x.total + "/" + x.max + " (" + x.pct + "%)" : "—") +
              "</td><td style=\"white-space:nowrap\">" + (x.secb ? '<button class="btn" data-s="' + esc(x._id) + '">Review</button> ' : "") + '<button class="btn" data-m1="' + esc(x.email) + '">Message</button></td></tr>';
          }).join("") : '<tr><td colspan="6" class="muted">No submissions yet.</td></tr>') + "</table>");
        d.querySelectorAll("[data-s]").forEach(function (b) { b.onclick = function () { review("submission", b.dataset.s); }; });
        d.querySelectorAll("[data-m1]").forEach(function (b) { b.onclick = function () { messageOne(b.dataset.m1); }; });
        $("#dpaper", d).onclick = function () { viewPaper(a); };
      };
    });
  }

  // ---------------------------------------------------------------- teachers (owner; stored role name "helper")
  function helpers() {
    var ticks = function (name, have) {
      return SUBJECT_KEYS.map(function (k) { return '<label style="margin-right:10px;white-space:nowrap"><input type="checkbox" name="' + name + '" value="' + k + '"' +
        (have.indexOf(k) >= 0 ? " checked" : "") + "> " + SUBJECTS[k].short + "</label>"; }).join("");
    };
    var picked = function (name) { return [].map.call(app.querySelectorAll('input[name="' + name + '"]:checked'), function (c) { return c.value; }); };
    app.innerHTML = '<h2>Teachers</h2><div class="card"><p class="muted">A teacher sees and works only in the subjects you tick, with everything in this panel: ' +
      "approve or block access, students and reports, create and close mocks, see papers with answers, review AI marks, message students, and those papers' books and feedback. " +
      "Only you can add or remove teachers. A teacher given PRC papers is emailed those PRC notes (PDF).</p>" +
      '<div class="tools" style="margin-top:12px;flex-wrap:wrap"><input type="email" id="he" placeholder="teacher\'s Google email"><span>' + ticks("hnew", []) + "</span>" +
      '<button class="btn primary" id="hadd">Add teacher</button><span id="hres"></span></div><table><tr><th>Email</th><th>Subjects</th><th></th></tr>' +
      OWNERS.map(function (o) { return "<tr><td>" + esc(o) + "</td><td>owner: all subjects</td><td></td></tr>"; }).join("") +
      D.admins.map(function (a, i) {
        var has = a.subjects || [];
        return "<tr><td>" + esc(a._id) + "</td><td>" + (has.length ? "" : '<span class="err">No subjects yet: tick to give access</span><br>') + ticks("h" + i, has) +
          ' <button class="btn" data-save="' + i + '">Save</button></td><td><button class="btn red" data-rm="' + esc(a._id) + '">Remove</button></td></tr>';
      }).join("") + "</table></div>";
    $("#hadd").onclick = function () {
      var e = $("#he").value.trim(), subs = picked("hnew");
      if (!subs.length) return ($("#hres").innerHTML = '<span class="err">Tick at least one subject.</span>');
      call("setAdmin", { email: e, role: "helper", subjects: subs }).then(reload, function (er) { $("#hres").innerHTML = '<span class="err">' + esc(er.message) + "</span>"; });
    };
    app.querySelectorAll("[data-save]").forEach(function (b) {
      b.onclick = function () {
        var a = D.admins[+b.dataset.save], subs = picked("h" + b.dataset.save);
        if (!subs.length) return alertBox("Tick at least one subject, or press Remove.");
        call("setAdmin", { email: a._id, role: "helper", subjects: subs }).then(reload, function (er) { alertBox(er.message); });
      };
    });
    app.querySelectorAll("[data-rm]").forEach(function (b) {
      b.onclick = function () { if (confirmBox("Remove " + b.dataset.rm + " as a teacher?")) call("setAdmin", { email: b.dataset.rm, role: null }).then(reload, function (er) { alertBox(er.message); }); };
    });
  }
})();
