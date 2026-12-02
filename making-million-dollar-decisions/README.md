# Making Million-Dollar Decisions

University of Hartford workshop, December 1, 2026.

- `index.html`: the 10-slide presentation (arrow keys or space to advance, `f` for full screen).
- `activities.html`: the three-part student lab: Part 1 Clarity (dashboards, AI copilot, thinking in reverse), Part 2 Data & optimization (k-means candidates, heuristic vs GLPK MIP, pool points, what-ifs), Part 3 Storytelling (Hero's Journey, Insight and Proof hooks, two-minute timer).
- `flyer.html`: the one-page student flyer.

All data is synthetic and illustrative. The MIP solver loads glpk.js from jsdelivr, so it needs an internet connection; the heuristic runs offline.

**The copilot is switched off** (`const COPILOT_ON=false` near the bottom of `activities.html`) because the API key expired. To turn it back on: put a fresh key on the worker, redeploy it, and set `COPILOT_ON=true`. While it's off, the hidden pool-points lever can't unlock.

The lab has a live AI copilot. It talks to the small proxy in `copilot-worker/`, which keeps the Anthropic API key off the website. See `copilot-worker/README.md` to deploy it, then set `COPILOT_URL` in `activities.html`.

## Part 1 dashboard and data

- `dashboard.html`: the network control tower. One dense page covering 182 stores, 1,500 suppliers and 104 weeks of demand.
- `data/`: the same data as CSVs (`stores.csv`, `suppliers.csv`, `weekly_demand.csv`, `chicago_dc_weekly.csv`), plus `network.js`, which the dashboard and the lab both load.
- `assets/build-data.mjs` regenerates the dataset. It's synthetic data placed on real US cities, seeded so every run gives the same result.

## Lab (activities.html), v4

- **1 · Know the network:** the control tower dashboard plus one AI copilot. For the five Part 1 questions, the copilot coaches first (it names the panel), then gives the answer if asked again.
- **2 · Build your network:** a facility-location optimizer.
  - Levers: candidate sites (k-means clusters), number of new DCs, freight rate, demand horizon (today / year 3 / year 5) and what-ifs.
  - Solvers: a heuristic (instant) or a GLPK MIP. The MIP is deliberately held for about 1.2·k^1.5 seconds of classroom pacing.
  - Model: DC operating cost varies by city, freight rates vary by lane, every DC has a capacity limit, and each store grows at its own rate.
  - The copilot sees the student's network and a stress test, and explains the risk and the trade-offs.
  - Hidden lever: vendor pool points. They unlock only when the copilot reveals them (it sends the token `[[unlock:pool]]`).
