# Windowsill

A cozy virtual desk plant that grows in real time. Water it now and then,
and over the days it sprouts new leaves, gains health, and — if you keep up
with it — eventually blooms. Forget about it for too long and it gets
thirsty, then starts to wilt. Low stakes, calming, a once-a-day check-in.

Everything is rendered as a hand-drawn SVG plant on a sunny windowsill, and
your plant is saved in the browser, so it keeps growing between visits.

## How it works

- **Water** refreshes the soil. The soil stays moist for about 20 hours.
- The plant only **grows** while the soil is moist, so consistent watering
  is what moves it through its life stages: Seed → Sprout → Seedling →
  Young plant → Leafy → Lush → Blooming.
- If the soil dries out and stays dry, **health** drops and the plant
  starts to wilt. Watering brings its health back up.
- The watering button has a gentle cooldown — once the soil is moist there's
  no benefit to watering again until it begins to dry out.

Progress is stored in `localStorage`, so the plant keeps its age, growth,
and health when you reopen the page.

## How to run it

No build step and no dependencies. Just open the page:

```
# from the project directory
open index.html        # macOS
xdg-open index.html    # Linux
# or simply double-click index.html in your file manager
```

Then click **💧 Water** to tend your plant, and leave the tab open to watch
it sway. Use **Start over** to plant a fresh seed.

## How to run the tests

Requires Node.js (no packages to install):

```
node test.js
```

## What "working correctly" looks like

- `node test.js` prints `All 10 tests passed.` and exits with status `0`.
- Opening `index.html` shows a potted plant on a windowsill with a Health
  bar at 100%, stage "Seed", and an enabled **Water** button.
- Clicking **Water** raises health toward 100%, disables the button with a
  "soil is still moist" hint, and updates "Last watered" to "just now".
- The plant visibly progresses through stages as it stays watered: a seed
  becomes a sprout, then grows more leaves, and a well-tended plant
  eventually shows a flower. (The included tests fast-forward this with
  simulated time so you can confirm the full Seed → Blooming path without
  waiting days.)
