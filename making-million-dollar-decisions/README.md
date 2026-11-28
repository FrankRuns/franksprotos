# Making Million-Dollar Decisions

University of Hartford workshop, December 1, 2026.

- `index.html`: the 10-slide presentation (arrow keys or space to advance, `f` for full screen).
- `activities.html`: the three-part student lab: Part 1 Clarity (dashboards, AI copilot, thinking in reverse), Part 2 Data, optimization & AI (k-means candidates, heuristic vs GLPK MIP, pool points, what-ifs), Part 3 Storytelling (Hero's Journey, Insight and Proof hooks, two-minute timer).
- `flyer.html`: the one-page student flyer.

All data is synthetic and illustrative. The MIP solver loads glpk.js from jsdelivr, so it needs an internet connection; the heuristic runs offline.

The lab has a live AI copilot. It talks to the small proxy in `copilot-worker/`, which keeps the Anthropic API key off the website. See `copilot-worker/README.md` to deploy it, then set `COPILOT_URL` in `activities.html`.
