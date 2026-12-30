CRICKETDREAM | IPL MODEL LAB, 30 December 2026
Companion to the IPL team-strength research, model p14-1
https://www.cricketdream.in/blog/strongest-ipl-teams-ever-14-0

Contains information from Cricsheet match data, made available under the Open Data Commons Attribution License
(ODC-BY) v1.0. https://cricsheet.org/downloads/ | https://opendatacommons.org/licenses/by/1-0/
matches.csv holds derived match-level values only and is available under ODC-BY 1.0. Keep the attribution.

Questions
1. Can a machine-learning model call IPL league matches from earlier scorecards?
2. How likely is a 14-0 league season?
3. Does the p14-1 rating forecast results, or only describe them?

Files
features.mjs   builds matches.csv from the same source files as reproduce.mjs (Node.js 18+, no packages)
matches.csv    1,160 decided league matches, 2008 to 31 May 2026
model-lab.py   trains and tests the models (Python; run with numpy 1.26 and scikit-learn 1.9)
results.json   every number quoted in the article

Retrospective held-out season test
Inputs: earlier IPL batting and bowling of each actual scorecard-listed participant (older matches count a
little less), a running team score that carries over between seasons and club renames, and the toss. Actual lists
may include Impact substitutes selected during play from 2023; no pre-announced lineup timestamp is used.
Earlier matches are ordered by date and match number, not verified result-completion timestamps. Models:
logistic regression, random forest, boosted trees and a small neural network, with settings fixed in the script and
not tuned to the results. For each season from 2012 to 2026 the models train on earlier seasons only. 927 matches.
Ranges are 95% bootstrap intervals over matches. Held-out outcomes were not used to fit these four models,
but the participant-list limitation prevents a genuine pre-match forecasting claim.

14-0 estimate
Each side's p14-1 rating is recalculated without the match in question in its season performance totals.
Other same-season matches, including later fixtures, remain. The keeper-role eligibility signal (global stumping
counts in features.mjs) is calculated from the full archive, including the target match; it is not fully isolated.
A logistic model turns the rating gap into a win chance, with a hidden quality for each team-season in case the
rating misses something; its size is learned from the results and comes out close to zero. The chance of 14-0 is the
average over 40,000 parameter draws: match probabilities are combined as a geometric mean and raised to 14,
standardising seasons of another length to 14 decided matches. These are rough retrospective scenario estimates,
not betting odds or validated future probabilities. The sum across teams yields an expected count, not an exact
probability of at least one perfect season. Small probability changes compound over 14 matches.

Checks
A planted advantage in the same data is recovered by the model, so the set-up can learn. The rating picks more
winners when its match-performance totals already include the match, which is why those totals are omitted. A league decided by coin tosses on
the real fixture list produces a similar spread of win records.

Limits
Scorecards only: no pitch, weather, injury, team news or tactics. Finding no edge here does not prove that none
exists. Strict future validation requires time-stamped starting XIs, historical-only role eligibility, and frozen
features and models before the target match. This clarification changes no results, code or data.
