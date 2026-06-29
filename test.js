/*
 * Windowsill — automated tests. Run with: node test.js
 *
 * Covers the pure growth logic (deterministic via injected timestamps)
 * plus a smoke check that index.html loads its key pieces.
 */
"use strict";

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var G = require("./garden.js");

var passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("  ok - " + name);
}

var HOUR = G.HOUR;
var DAY = G.DAY;
var T0 = 1_700_000_000_000; // fixed reference time

console.log("growth logic:");

test("a fresh plant starts as a seed at full health", function () {
  var s = G.describe(G.freshPlant(T0), T0);
  assert.strictEqual(s.stageKey, "seed");
  assert.strictEqual(s.health, 100);
  assert.strictEqual(s.growth, 0);
  assert.strictEqual(s.mood, "refreshed");
});

test("a well-watered plant accumulates growth over time", function () {
  var p = G.freshPlant(T0);
  var s = G.describe(p, T0 + 12 * HOUR); // within the moist window
  assert.ok(s.growth > 0, "expected growth to accrue while moist");
  assert.ok(s.stageIndex >= 1, "expected it to leave the seed stage");
});

test("growth only accrues while the soil is moist", function () {
  var p = G.freshPlant(T0);
  // Let three full days pass with no water at all.
  var dry = G.describe(p, T0 + 3 * DAY);
  // Growth is capped at the single moist window (~20h worth), not 3 days.
  var capped = G.describe(p, T0 + G.HYDRATION_MS);
  assert.ok(Math.abs(dry.growth - capped.growth) < 1e-6,
    "growth should stop once the soil dries out");
});

test("health decays when the plant is left dry", function () {
  var p = G.freshPlant(T0);
  var s = G.describe(p, T0 + 3 * DAY);
  assert.ok(s.health < 100, "health should drop after days without water");
  assert.strictEqual(s.mood, "wilting");
});

test("watering refreshes moisture and restores some health", function () {
  var p = G.freshPlant(T0);
  // Two dry days lowers health and mood.
  var dryState = G.describe(p, T0 + 2 * DAY);
  assert.ok(dryState.health < 100);
  // Now water it.
  var watered = G.water(p, T0 + 2 * DAY);
  var after = G.describe(watered, T0 + 2 * DAY);
  assert.ok(after.health > dryState.health, "watering should boost health");
  assert.strictEqual(after.mood, "refreshed");
  assert.ok(after.canWater === false, "should be on cooldown right after watering");
});

test("watering is on cooldown until the soil starts drying", function () {
  var p = G.freshPlant(T0);
  assert.strictEqual(G.canWater(p, T0 + HOUR), false);
  assert.strictEqual(G.canWater(p, T0 + G.WATER_COOLDOWN_MS + 1), true);
});

test("consistent daily care grows the plant to blooming", function () {
  var p = G.freshPlant(T0);
  var t = T0;
  // Water once a day for three weeks.
  for (var d = 0; d < 21; d++) {
    t += DAY;
    p = G.water(p, t);
  }
  var s = G.describe(p, t);
  assert.strictEqual(s.stageKey, "blooming");
  assert.strictEqual(s.isBlooming, true);
  assert.ok(s.leaves > 10);
});

test("corrupt save data is repaired, not fatal", function () {
  var s = G.describe({ growth: "???", health: null, plantedAt: NaN }, T0);
  assert.strictEqual(s.stageKey, "seed");
  assert.strictEqual(s.health, 100);
});

console.log("page smoke test:");

test("index.html loads and contains the key elements", function () {
  var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  assert.ok(/<title>\s*Windowsill\s*<\/title>/.test(html), "has a title");
  assert.ok(html.indexOf('id="plant"') !== -1, "has the plant svg");
  assert.ok(html.indexOf('id="water"') !== -1, "has the water button");
  assert.ok(html.indexOf('src="garden.js"') !== -1, "loads garden.js");
  assert.ok(html.indexOf('src="app.js"') !== -1, "loads app.js");
});

test("supporting files are present", function () {
  ["garden.js", "app.js", "styles.css"].forEach(function (f) {
    assert.ok(fs.existsSync(path.join(__dirname, f)), f + " exists");
  });
});

console.log("\nAll " + passed + " tests passed.");
