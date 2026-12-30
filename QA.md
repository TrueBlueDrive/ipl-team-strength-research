# Reproducibility and verification

Verification date: 28 December 2026 (IST).

- Source snapshot SHA-256 matched the published methodology exactly: `841b98290a08bdf2a063a9f4d6342fb2363ff246491ed3db4c571bddb6ea2a79` (1,243 JSON match files).
- Downloaded the public model script and frozen CSV; Node syntax check passed.
- Re-executed the original standalone model against that source snapshot. Output: **1,243 matches; 166 team-seasons; 19 seasons**.
- Compared generated CSV with the published CSV using `cmp`: **byte-identical**. SHA-256 `f48b6cd79b4377eda573b599bd7785b1650d9f88a9d13afc3abd6ae93a07b94b`.
- Independent CSV audit: 166 unique (team, season) pairs, 19 seasons, 19 champion flags, six champions among top ten, Pearson r = 0.646546613893944. Source and ODC-BY attribution present in all rows. Highest-ranked KKR 2024 (90.9).
- Provider archive downloaded on verification date has a different hash; the source can be updated by Cricsheet. Reproduction was therefore based on the exact archived snapshot specified in the published methodology, not the newly downloaded archive.

## AI model test, 30 December 2026

- `features.mjs` recalculated all 166 published ratings from the same source files with no differences.
- Match results in `model-lab/matches.csv` agree with every league win count in `data/teams.csv` (1,160 decided matches).
- Planted-advantage control recovered; random splits, later-season matches only, and a coin-toss league on the real fixture list gave the same conclusion.
- Club renames (Delhi, Punjab, Bengaluru, Pune) carry their history over.

This verifies the implementation and published results against the frozen source. It does not turn a retrospective model into an out-of-sample predictive model or establish causation.
