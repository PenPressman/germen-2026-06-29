/* Windowsill — browser UI. Renders the plant and persists it to localStorage. */
(function () {
  "use strict";

  var STORE_KEY = "windowsill.plant.v1";
  var G = window.Garden;

  var el = {
    svg: document.getElementById("plant"),
    mood: document.getElementById("mood"),
    stageName: document.getElementById("stage-name"),
    message: document.getElementById("message"),
    healthBar: document.getElementById("health-bar"),
    healthValue: document.getElementById("health-value"),
    age: document.getElementById("age"),
    growth: document.getElementById("growth"),
    watered: document.getElementById("watered"),
    waterBtn: document.getElementById("water"),
    waterHint: document.getElementById("water-hint"),
    resetBtn: document.getElementById("reset")
  };

  function now() { return Date.now(); }

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) return G.normalize(JSON.parse(raw), now());
    } catch (e) { /* ignore corrupt storage */ }
    return G.freshPlant(now());
  }

  function save(plant) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(plant)); }
    catch (e) { /* storage may be unavailable; the scene still works */ }
  }

  var plant = load();
  var lastLeafCount = -1;

  // ---- humane relative-time formatting ----
  function relTime(ms) {
    if (ms < 45 * 1000) return "just now";
    var mins = Math.round(ms / 60000);
    if (mins < 60) return mins + " min" + (mins === 1 ? "" : "s") + " ago";
    var hrs = Math.round(mins / 60);
    if (hrs < 24) return hrs + " hr" + (hrs === 1 ? "" : "s") + " ago";
    var days = Math.round(hrs / 24);
    return days + " day" + (days === 1 ? "" : "s") + " ago";
  }

  function relAge(ms) {
    if (ms < 60 * 1000) return "just now";
    var mins = Math.round(ms / 60000);
    if (mins < 60) return mins + " min";
    var hrs = Math.floor(ms / G.HOUR);
    if (hrs < 24) return hrs + " hr";
    var days = Math.floor(ms / G.DAY);
    return days + " day" + (days === 1 ? "" : "s");
  }

  function durShort(ms) {
    var hrs = Math.floor(ms / G.HOUR);
    if (hrs >= 1) return hrs + "h";
    var mins = Math.max(1, Math.round(ms / 60000));
    return mins + "m";
  }

  // ---- SVG plant rendering ----
  var SVGNS = "http://www.w3.org/2000/svg";

  function svgEl(name, attrs) {
    var node = document.createElementNS(SVGNS, name);
    for (var k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }

  function drawPot() {
    var g = svgEl("g", {});
    // soil
    g.appendChild(svgEl("ellipse", { cx: 100, cy: 168, rx: 40, ry: 8, fill: "#5b4632" }));
    // pot body (trapezoid)
    var pot = svgEl("path", {
      d: "M62 168 L138 168 L130 210 L70 210 Z",
      fill: "#d98c5f", stroke: "#b9714a", "stroke-width": 2
    });
    g.appendChild(pot);
    // pot rim
    g.appendChild(svgEl("rect", {
      x: 58, y: 158, width: 84, height: 14, rx: 4,
      fill: "#e29a6c", stroke: "#b9714a", "stroke-width": 2
    }));
    return g;
  }

  function drawLeaf(x, y, angle, scale, animate) {
    var leaf = svgEl("path", {
      d: "M0 0 C 14 -10 26 -8 30 0 C 26 8 14 10 0 0 Z",
      fill: "var(--leaf)", stroke: "var(--leaf-dark)", "stroke-width": 1.2,
      transform: "translate(" + x + "," + y + ") rotate(" + angle + ") scale(" + scale + ")"
    });
    if (animate) leaf.setAttribute("class", "leaf-pop");
    return leaf;
  }

  function render(state, animateNew) {
    // clear
    while (el.svg.firstChild) el.svg.removeChild(el.svg.firstChild);

    el.svg.appendChild(drawPot());

    var leaves = state.leaves;
    var newLeafIndex = animateNew && leaves > lastLeafCount ? lastLeafCount : -1;

    if (state.stageKey === "seed") {
      // a small mound of soil with a seed peeking out
      el.svg.appendChild(svgEl("circle", { cx: 100, cy: 158, r: 4, fill: "#7a5a3a" }));
    } else {
      // stem height grows with leaf count
      var stemTop = 158 - Math.min(110, 28 + leaves * 8);
      el.svg.appendChild(svgEl("path", {
        d: "M100 162 C 96 130, 104 100, 100 " + stemTop,
        fill: "none", stroke: "var(--leaf-dark)", "stroke-width": 4, "stroke-linecap": "round"
      }));

      // alternate leaves up the stem
      for (var i = 0; i < leaves; i++) {
        var t = (i + 1) / (leaves + 1);
        var ly = 158 - t * (158 - stemTop);
        var side = i % 2 === 0 ? 1 : -1;
        var angle = side === 1 ? -28 : (180 + 28);
        var scale = 0.7 + 0.5 * (1 - Math.abs(t - 0.5));
        var lx = 100 + side * 2;
        el.svg.appendChild(drawLeaf(lx, ly, angle, scale, i === newLeafIndex));
      }

      if (state.isBlooming) {
        // a cheerful flower at the top
        var fy = stemTop - 4;
        for (var p = 0; p < 6; p++) {
          var a = (p / 6) * Math.PI * 2;
          el.svg.appendChild(svgEl("circle", {
            cx: 100 + Math.cos(a) * 9,
            cy: fy + Math.sin(a) * 9,
            r: 6, fill: "#f6b8d0", stroke: "#e58fb0", "stroke-width": 1
          }));
        }
        el.svg.appendChild(svgEl("circle", { cx: 100, cy: fy, r: 6, fill: "#ffd24d" }));
      }
    }

    lastLeafCount = leaves;
  }

  // ---- full UI update ----
  function update(animateNew) {
    var state = G.describe(plant, now());
    plant = state.plant; // advanced plant
    save(plant);

    render(state, animateNew);

    el.mood.textContent = state.moodFace;
    el.stageName.textContent = state.stageName;
    el.message.textContent = state.message;

    el.healthBar.style.width = state.health + "%";
    el.healthBar.style.background = state.health < 30
      ? "linear-gradient(90deg,#e6b07a,#d98c5f)"
      : "linear-gradient(90deg,#9bd6a6,var(--leaf))";
    el.healthValue.textContent = state.health + "%";

    el.age.textContent = relAge(state.ageMs);
    el.growth.textContent = state.growth.toFixed(1);
    el.watered.textContent = relTime(now() - plant.lastWatered);

    el.waterBtn.disabled = !state.canWater;
    el.waterHint.textContent = state.canWater
      ? "Your plant could use a drink."
      : "Soil is still moist — try again in about " + durShort(state.msUntilWater) + ".";
  }

  el.waterBtn.addEventListener("click", function () {
    plant = G.water(plant, now());
    save(plant);
    update(true);
  });

  el.resetBtn.addEventListener("click", function () {
    if (!window.confirm("Start over with a fresh seed?")) return;
    plant = G.freshPlant(now());
    lastLeafCount = -1;
    save(plant);
    update(false);
  });

  update(false);
  // Cozy real-time ticking.
  setInterval(function () { update(false); }, 1000);
})();
