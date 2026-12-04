# CLAUDE.md — mlb-bat-tracking-dashboard

Dashboard (English/Japanese) for MLB bat-tracking metrics: leaderboard, player comparison, WBC 2026 country strength, lineup builder, monthly trend. **Public site: GitHub Pages** https://yasumorishima.github.io/mlb-bat-tracking-dashboard/ (static, since 2026-12-04; owner: 「全部 Pages、Streamlit 廃止」). `streamlit_app.py` stays for local use; its Streamlit Cloud deployment (https://yasumorishima-mlb-bat-tracking.streamlit.app/) is no longer the public site and is removed by the owner at share.streamlit.io. **Dormant**: no work is scheduled.

## Session protocol (cloud)
1. Read this file first. There is nothing scheduled: act only on what the owner asks in this session.
2. Before ending, add a dated line to "Progress log" (and update "Next tasks" if anything changed), then open a PR to `master` from the session branch and merge it yourself; report the merged commit.
3. GitHub from cloud: `gh api` REST only (no `gh pr` / GraphQL; the GitHub MCP tools are retired); `workflow_dispatch` and the Pages settings API return 403 from cloud.
4. Reply to the owner in Japanese (です/ます). Do not claim anything you did not run in this session; say where each number was measured.
5. **The public site is GitHub Pages** (`.github/workflows/pages.yml`): a merge to `master` that touches `site/**`, `site_build/**`, `bat_core.py`, `mlb_stats.py`, `wbc_rosters.py`, `mlb_lineups_2025.py` or `requirements.txt` runs the tests, rebuilds the data and redeploys by itself; it also runs every Monday 06:41 UTC. Nothing to Reboot. After such a merge, read the Pages run, then open the Pages URL in Playwright from cloud and check it.

## Progress log
- 2026-02-13 – 2026-03-04: app built; data loads on first visit; WBC 2026 rosters updated for the 1 March roster changes.
- 2026-03 – 2026-04-19: a Grafana/BigQuery section was added to README and removed again (`26861cd`, last commit).
- 2026-11-01: this file written for cloud. Nothing run. The app's health endpoint `/~/+/_stcore/health` answered 200 (checked from the owner's PC); that shows the server is up, not that the page renders without an error.
- 2026-11-01 (cloud): cloud can reach the live app — health 200 (`ok`), and Playwright Chromium rendered the start page ("Bat Tracking Powered by savant-extras … Season / Player type / Load Data"); Load Data was not pressed, so FanGraphs-backed parts are still unchecked.
- 2026-12-03 (cloud, owner: 「各レポジトリ、非エンジニアでも分かるように…」): README got a plain-Japanese 「ひと目でわかる」 section (what bat tracking / bat speed / attack angle are, how to use the app, link) with `docs/images/app_demo.gif` (live app driven in Playwright from cloud by `docs/demo/capture.js`: 日本語 → season 2025 → データ読み込み → metric Bat Speed → Attack Angle; assembled with captions by `docs/demo/make_gif.py`) and a Mermaid data-flow block. App code unchanged. **Measured in the same session (live app, Playwright):** the leaderboard works (587 players, 2025), but after loading, the page shows `KeyError: 'Team'` from `streamlit_app.py` line 1243 (`roster_df["Team"]` in the Team Lineup Builder tab): `build_team_roster` falls back to the bat-tracking table without `Team` when `batting_stats` (FanGraphs via pybaseball) fails, so the script stops there and the Team Lineup Builder / Monthly Trend tabs do not render. Fixed later the same day (next line).
- 2026-12-03 (cloud, owner: 「全部気づいたら直すべき」): FanGraphs (pybaseball `batting_stats` / `pitching_stats`) replaced by the MLB Stats API (`mlb_stats.py`: `stats=season` + `stats=sabermetrics`, `playerPool=ALL`, one row per player with the end-of-season team; team abbreviations from `/teams`). Joins are by MLBAM id (were by name). Same filters as before: lineup roster PA ≥ 10, pitcher views IP ≥ 20 (IP from outs). A Stats API failure is shown as a warning / error (no silent empty table) and only skips the Team Lineup Builder's contents (no `st.stop`). pybaseball removed from requirements. Cloud AppTest: old master reproduced `KeyError: 'Team'`; new code: no exception, 5 tabs rendered, 31 team options (30 + all), pitcher mode renders; with the Stats API URL broken: no exception, warning + error shown, all tabs rendered. `tests/test_mlb_stats.py` (offline, 3 mutations caught) + `.github/workflows/tests.yml`. Live app needs the owner's Reboot.
- 2026-12-04 (cloud, after the owner's Reboot): live app in Playwright Chromium from cloud: data loads (587 players, 2025), no `KeyError` / Traceback / Stats API error on the page, 🏟️ MLB Team filter present, Team Lineup Builder draws the all-teams chart (NYY 73.96 … league avg 71.48), Monthly Trend renders its load button.
- 2026-12-04 (cloud, owner: 「全部気づいたら直すべき」): (1) regression from the Stats API switch fixed: `mlb_lineups_2025.py` keys are FanGraphs abbreviations, the Stats API uses AZ / ATH / KC / SD / SF / TB / WSH, so 7 teams lost their opening-day default lineup → `mlb_stats.LINEUP_KEY`; test that all 30 Stats API abbreviations find a lineup (mutation caught); AppTest: ATH defaults = the OAK lineup in 8 of 9 slots (DH Andújar finished the season elsewhere, falls back as before). (2) 2026 selectable (572 batters, Stats API 751 / 868 rows; AppTest with 2026 default: no exception, 5 tabs). (3) `LICENSE` (MIT) added. (4) unused `docs/images/grafana-preview.png` removed.
- 2026-12-04 (cloud, owner: 「全部 Pages、Streamlit 廃止」): static GitHub Pages site replaces the Streamlit app as the public page. `site/` (5 tabs, EN/JA, all filters, multiselects, WBC auto/manual, team compare/build, monthly overlay; matplotlib → Plotly), `site_build/build.py` (3 seasons in ~38 s in cloud: 2026 572 batters / 539 pitchers / 2,852 monthly rows, 2025 587 / 542 / 2,850, 2024 561 / 541 / 2,833; ~265 KB JSON per season), app's pure parts moved to `bat_core.py` (app imports them; AppTest on real 2026 data: no exception, same metrics as before: 572 / 71.82 / Caminero). Checks in cloud: `tests/test_site_data.py` 8 tests (app tables vs JSON, Node calc.js vs precomputed, lineup defaults, size gate) — 4 planted defects caught (WBC score normalisation, team top-10, ERA not inverted, hard-coded lineup ignored); real 2026 data: WBC full table and team batting scores from the running app equal the JSON (max diff 0, 18 countries / 30 teams). Playwright (local server, cloud): every tab × EN/JA × batter/pitcher at 1280 and 390 px, 0 console errors, no horizontal scroll; site 2025 team compare NYY 73.96 / league 71.48 = the live Streamlit app's numbers of 2026-12-04. Fixed on the way: pitcher leaderboard crashed on a WBC/team filter with no pitchers (empty chart → now a warning), team tables labelled 'Country' in EN (→ `col_team`), `team_label` lacked the Stats API abbreviations (AZ/ATH/CWS/KC/SD/SF/TB/WSH), unused imports, `savant-extras` pinned to 0.6.1, `tests.yml` installs requirements. README GIF re-recorded from the site (local server). The Pages-enable API was refused to cloud (403), but Pages was already set to GitHub Actions: PR #6 merged (`4edc2c3`), Pages run 47252534385 success (tests → build: 2026 572 / 539 / 2,852, 2025 587 / 542 / 2,850, 2024 561 / 541 / 2,833 → deploy). Live site checked from cloud in Playwright: every tab × EN/JA × batter/pitcher at 1280 and 390 px, 0 console errors, no horizontal scroll, first chart 0.8-1.1 s; team build ATH 2026 bat speed 71.95 (+0.13 vs league), same as the local build.

## Cloud reachability (measured 2026-11-01, cloud session; the Streamlit app is no longer the public site)
| Check | Result | Proof |
|---|---|---|
| `curl --max-time 60 https://yasumorishima-mlb-bat-tracking.streamlit.app/~/+/_stcore/health` | 200, 0.25 s | body `ok` |
| Main page, curl `-L` + cookie jar | 303 → share.streamlit.io auth → 200 | 9,782 B platform shell (not app content) |
| Main page, Playwright Chromium, 25 s wait | 200, renders | text "🇺🇸 English 🇯🇵 日本語 … ⚾ Bat Tracking Powered by savant-extras Season Player type Load Data 🔄 Reset" |
| `https://share.streamlit.io` | 200 | no login attempted (Reboot still needs the owner's browser) |

## What this is
- **Static site (public):** `site/` (`index.html`, `app.js` = the UI port of the five tabs, `calc.js` = selection-dependent formulas shared with the Node check, `style.css`; vanilla JS + Plotly 2.35.0 from cdnjs, EN/JA). Data: `site_build/build.py` (`python -m site_build.build --out _site/data`) fetches each season from the same sources as the app and writes `data/<year>.json` (~265 KB, ~100 KB gzipped) + `data/common.json` (texts `bat_core.T`, WBC rosters, lineups); season-only tables (WBC auto scores, all-team comparison) are computed with the app's functions in `bat_core.py`. A fetch error or a table below `MIN_ROWS` stops the build. `tests/test_site_data.py`: AppTest of the app on a synthetic season (`tests/site_fixture.py`) vs the exported JSON, and `tests/site_calc_check.js` (Node) vs the precomputed tables. `_site/` is git-ignored.
- `bat_core.py`: constants, translations `T`, `compute_batting_score` / `compute_pitching_score`, `pitching_table`, `team_roster` — imported by both the app and the build.
- `streamlit_app.py` (local use) loads bat tracking with `savant_extras.bat_tracking` / `bat_tracking_monthly` (Baseball Savant), team names, wRC+ and pitching stats from the MLB Stats API (`mlb_stats.py`, keyless), and static rosters from `wbc_rosters.py` and `mlb_lineups_2025.py`. Seasons offered: 2026, 2025, 2024. `runtime.txt` (Python 3.11) was for Streamlit Cloud. The `wbc-scouting` keepalive still lists the Streamlit URL until the owner retires that deployment (remove it there then).

## Non-negotiable discipline
0. **Fix what you notice (owner, 2026-12-03: 「全部気づいたら直すべき」).** A defect found while doing something else is fixed in the same session (by PR, with a check), not only written down.
1. Keep the Pages URL working: `site/` is published at the root of the Pages site.
2. Show the data source in the app and README (Baseball Savant / Hawk-Eye).
3. Errors must not be hidden as empty results when you change a loader; prefer a visible message.

## Next tasks
None scheduled; only act when the owner asks.
- (Owner) Delete the Streamlit Cloud app at share.streamlit.io; then drop its URL from `wbc-scouting/streamlit_apps.txt` (keepalive) in that repo.
- `savant-extras` is pinned to 0.6.1 (2026-12-04); bump it deliberately and check the build.

## How to run (cloud)
```bash
pip install -r requirements.txt pytest
python -m site_build.build --out _site/data && cp -r site/. _site/ && (cd _site && python -m http.server 8791)   # ~40 s, then Playwright on localhost:8791
python -m pytest -q tests                                                                                      # needs node for tests/site_calc_check.js
python -c "from streamlit.testing.v1 import AppTest; at = AppTest.from_file('streamlit_app.py', default_timeout=300).run(); print(at.exception)"
```
Needs `baseballsavant.mlb.com` and `statsapi.mlb.com`. Tests are offline (CI `tests.yml`, and `pages.yml` before every build). An empty `at.exception` means the script ran; it does not prove the live deployment works.

## Credits (keep in README)
Baseball Savant (Hawk-Eye, MLB Advanced Media); MLB Stats API (MLB Advanced Media); savant-extras; Plotly (site); Streamlit; matplotlib + matplotlib-fontja (local app). The site footer carries the same credits.
