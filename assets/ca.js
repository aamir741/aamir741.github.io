/* ca.mirakx.com forms: "Notify me" for coming-soon papers and the teacher account request (public callables, no sign-in). */
(function () {
  "use strict";
  var FN = "https://asia-south1-mirakx-35901.cloudfunctions.net/";
  document.querySelectorAll("form.ca-form").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = f.querySelector(".ca-msg"), btn = f.querySelector("button[type=submit]"), d = {};
      [].forEach.call(f.elements, function (el) {
        if (!el.name || el.type === "submit") return;
        if (el.type === "checkbox") { if (el.checked) (d[el.name] = d[el.name] || []).push(el.value); }
        else d[el.name] = el.value.trim();
      });
      if (f.dataset.paper) d.paper = f.dataset.paper;
      var bad = [].filter.call(f.querySelectorAll("[required]"), function (el) { return !el.value.trim(); })[0];
      if (bad) { msg.className = "ca-msg err"; msg.textContent = "Please fill in " + (bad.getAttribute("aria-label") || bad.name) + "."; bad.focus(); return; }
      btn.disabled = true; msg.className = "ca-msg"; msg.textContent = "Sending…";
      fetch(FN + f.dataset.fn, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: d }) })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (r.error) throw new Error(r.error.message || "Something went wrong.");
          msg.className = "ca-msg ok";
          msg.textContent = f.dataset.fn === "notify" ? "Done. We'll email you once when this paper opens." : "Thank you. We'll email you within two working days.";
          f.querySelectorAll("input,textarea,button").forEach(function (el) { el.disabled = true; });
          if (window.gtag) window.gtag("event", f.dataset.fn === "notify" ? "notify_paper" : "teacher_request", { paper: d.paper || "" });
        })
        .catch(function (err) { msg.className = "ca-msg err"; msg.textContent = err.message || "Something went wrong. Please try again."; btn.disabled = false; });
    });
  });
})();
