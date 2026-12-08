/*
 * app-tour.js — guided tour engine: rail rendering, step flow, start/finish
 *
 * Prove It UI module, split from the monolithic index.html inline script
 * (reference/index_monolith.html). Shared UI state crosses files ONLY
 * through window.ProveItApp; forward references are late-bound as
 * App.<name>. Behavior is unchanged.
 */
(function () {
"use strict";
var App = window.ProveItApp = window.ProveItApp || {};
var state = App.state, $ = App.$, el = App.el;

var STEPS = App.tourSteps1.concat(App.tourSteps2);

function renderRail() {
  var rail = $("guided-rail");
  rail.innerHTML = "";
  STEPS.forEach(function (s, i) {
    var li = el("li");
    if (!state.guided.active) li.className = "locked";
    else if (i < state.guided.idx) li.className = "done";
    else if (i === state.guided.idx) li.className = "now";
    else li.className = "locked";
    if (li.className === "done") li.appendChild(el("span", "tick", "ok"));
    li.appendChild(document.createTextNode(
      String(i + 1).padStart(2, "0") + " — " + s.title));
    rail.appendChild(li);
  });
}

function showStep() {
  var i = state.guided.idx;
  var s = STEPS[i];
  $("guided-out").innerHTML = "";
  $("guided-narration").textContent = s.narration;
  var actions = $("guided-actions");
  actions.innerHTML = "";
  var go = el("button", "btn-mint", s.cta);
  go.addEventListener("click", function () {
    go.disabled = true;
    var out = $("guided-out");
    Promise.resolve(s.run(out)).then(function () {
      state.guided.idx++;
      if (state.guided.idx >= STEPS.length) { finishGuided(); }
      else { renderRail(); showStep(); }
    }).catch(function (e) {
      out.appendChild(el("p", "verdict-note", "Step failed honestly: " + String(e && e.message || e)));
      go.disabled = false;
    });
  });
  actions.appendChild(go);
  var skip = el("button", "btn-ghost btn-small", "Skip to the sandbox");
  skip.addEventListener("click", function () { App.switchMode("sandbox"); });
  actions.appendChild(skip);
  renderRail();
}

function finishGuided() {
  state.guided.active = false;
  $("guided-narration").textContent =
    "Tour complete. You watched denial, approval, offline verification, tamper detection, " +
    "missing evidence, durability, malformed input, the trust anchor, and the report — without a server.";
  var actions = $("guided-actions");
  actions.innerHTML = "";
  var sb = el("button", "btn-mint", "Open the sandbox");
  sb.addEventListener("click", function () { App.switchMode("sandbox"); });
  actions.appendChild(sb);
  renderRail();
}

function startGuided() {
  App.switchMode("guided");
  state.guided = { active: true, idx: 0 };
  $("step-log").innerHTML = ""; $("step-log").hidden = true;
  showStep();
  document.getElementById("tour").scrollIntoView({ behavior: "smooth", block: "start" });
}
$("guided-start").addEventListener("click", function () {
  state.guided = { active: true, idx: 0 };
  $("step-log").innerHTML = ""; $("step-log").hidden = true;
  showStep();
});
$("guided-skip").addEventListener("click", function () { App.switchMode("sandbox"); });

App.renderRail = renderRail; App.startGuided = startGuided;

})();
