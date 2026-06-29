/*
 * Windowsill — core growth logic.
 *
 * Pure, side-effect-free functions so the same rules drive both the
 * browser UI and the automated tests. Works in the browser (attaches to
 * window.Garden) and in Node (module.exports) without a build step.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.Garden = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var HOUR = 60 * 60 * 1000;
  var DAY = 24 * HOUR;

  // How long a single watering keeps the soil moist.
  var HYDRATION_MS = 20 * HOUR;
  // Once the soil has been dry this long past hydration, the plant wilts.
  var WILT_AFTER_DRY_MS = 28 * HOUR;
  // Watering again has no extra benefit until the soil starts drying out.
  var WATER_COOLDOWN_MS = 16 * HOUR;

  // Growth points gained per millisecond while the soil is moist.
  var GROWTH_PER_MS = 4 / DAY; // ~4 points for a well-watered day.
  // Health lost per millisecond of dryness beyond the moist window.
  var HEALTH_DECAY_PER_MS = 60 / (3 * DAY); // empty in ~3 dry days.
  var WATER_HEALTH_BOOST = 18;

  // Growth thresholds for each life stage.
  var STAGES = [
    { key: "seed", name: "Seed", min: 0, leaves: 0 },
    { key: "sprout", name: "Sprout", min: 1, leaves: 2 },
    { key: "seedling", name: "Seedling", min: 3, leaves: 4 },
    { key: "young", name: "Young plant", min: 7, leaves: 6 },
    { key: "leafy", name: "Leafy", min: 15, leaves: 9 },
    { key: "lush", name: "Lush", min: 30, leaves: 12 },
    { key: "blooming", name: "Blooming", min: 60, leaves: 14 }
  ];

  function clamp(n, lo, hi) {
    return Math.max(lo, Math.min(hi, n));
  }

  // A brand-new plant.
  function freshPlant(now) {
    return {
      plantedAt: now,
      lastWatered: now,
      lastTick: now,
      growth: 0,
      health: 100
    };
  }

  // Trust a stored field only if it's already a finite number; otherwise
  // it's missing or corrupt and we fall back to a default below.
  function num(v) {
    return typeof v === "number" && isFinite(v) ? v : NaN;
  }

  // Defensive copy + repair of a loaded save so bad data never crashes us.
  function normalize(plant, now) {
    if (!plant || typeof plant !== "object") return freshPlant(now);
    var p = {
      plantedAt: num(plant.plantedAt),
      lastWatered: num(plant.lastWatered),
      lastTick: num(plant.lastTick),
      growth: num(plant.growth),
      health: num(plant.health)
    };
    if (!isFinite(p.plantedAt)) p.plantedAt = now;
    if (!isFinite(p.lastWatered)) p.lastWatered = now;
    if (!isFinite(p.lastTick)) p.lastTick = p.lastWatered;
    if (!isFinite(p.growth) || p.growth < 0) p.growth = 0;
    if (!isFinite(p.health)) p.health = 100;
    p.health = clamp(p.health, 0, 100);
    return p;
  }

  // Advance the plant from its last tick up to `now`. Pure: returns a new plant.
  function advance(plant, now) {
    var p = normalize(plant, now);
    if (now <= p.lastTick) return p;

    var elapsed = now - p.lastTick;
    var moistUntil = p.lastWatered + HYDRATION_MS;

    // Time within this span during which the soil was still moist.
    var moistSpan = clamp(moistUntil - p.lastTick, 0, elapsed);
    // Time within this span the soil was dry beyond the moist window.
    var dryStart = Math.max(p.lastTick, moistUntil);
    var drySpan = Math.max(0, now - dryStart);

    var growth = p.growth + moistSpan * GROWTH_PER_MS;
    var health = clamp(p.health - drySpan * HEALTH_DECAY_PER_MS, 0, 100);

    return {
      plantedAt: p.plantedAt,
      lastWatered: p.lastWatered,
      lastTick: now,
      growth: growth,
      health: health
    };
  }

  // Whether watering right now would actually help.
  function canWater(plant, now) {
    var p = normalize(plant, now);
    return now - p.lastWatered >= WATER_COOLDOWN_MS;
  }

  // Water the plant. Refreshes moisture and nudges health up.
  function water(plant, now) {
    var p = advance(plant, now);
    if (!canWater(p, now)) return p; // too soon — no double-dipping.
    return {
      plantedAt: p.plantedAt,
      lastWatered: now,
      lastTick: now,
      growth: p.growth,
      health: clamp(p.health + WATER_HEALTH_BOOST, 0, 100)
    };
  }

  function stageFor(growth) {
    var idx = 0;
    for (var i = 0; i < STAGES.length; i++) {
      if (growth >= STAGES[i].min) idx = i;
    }
    return idx;
  }

  // Everything the UI needs to render, derived from the plant + now.
  function describe(plant, now) {
    var p = advance(plant, now);
    var sinceWater = now - p.lastWatered;
    var moist = sinceWater < HYDRATION_MS;
    var dryFor = Math.max(0, sinceWater - HYDRATION_MS);
    var wilting = dryFor >= WILT_AFTER_DRY_MS || p.health <= 15;

    var stageIdx = stageFor(p.growth);
    // Blooming only holds if the plant is also healthy.
    if (STAGES[stageIdx].key === "blooming" && p.health < 50) {
      stageIdx = STAGES.length - 2;
    }
    var stage = STAGES[stageIdx];

    var mood, moodFace, message;
    if (wilting) {
      mood = "wilting";
      moodFace = "︵";
      message = "Parched and drooping — a good drink would help.";
    } else if (!moist) {
      mood = "thirsty";
      moodFace = "·";
      message = "Getting a little dry. Time for some water?";
    } else if (sinceWater < HOUR) {
      mood = "refreshed";
      moodFace = "◠";
      message = "Freshly watered and happy.";
    } else {
      mood = "content";
      moodFace = "◡";
      message = "Soaking up the sun, content and well-watered.";
    }

    return {
      plant: p,
      ageMs: now - p.plantedAt,
      growth: p.growth,
      health: Math.round(p.health),
      stageIndex: stageIdx,
      stageKey: stage.key,
      stageName: stage.name,
      leaves: wilting ? Math.max(0, stage.leaves - 2) : stage.leaves,
      isBlooming: stage.key === "blooming" && !wilting,
      moist: moist,
      mood: mood,
      moodFace: moodFace,
      message: message,
      canWater: canWater(p, now),
      msUntilWater: Math.max(0, WATER_COOLDOWN_MS - sinceWater)
    };
  }

  return {
    HOUR: HOUR,
    DAY: DAY,
    HYDRATION_MS: HYDRATION_MS,
    WATER_COOLDOWN_MS: WATER_COOLDOWN_MS,
    WILT_AFTER_DRY_MS: WILT_AFTER_DRY_MS,
    STAGES: STAGES,
    freshPlant: freshPlant,
    normalize: normalize,
    advance: advance,
    canWater: canWater,
    water: water,
    stageFor: stageFor,
    describe: describe
  };
});
