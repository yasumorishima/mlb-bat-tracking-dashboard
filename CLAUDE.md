# CLAUDE.md — mlb-bat-tracking-dashboard

Streamlit dashboard (English/Japanese) for MLB bat-tracking metrics: leaderboard, player comparison, WBC 2026 country strength, lineup builder, monthly trend. Live: https://yasumorishima-mlb-bat-tracking.streamlit.app/ . **Dormant**: no work is scheduled.

## Session protocol (cloud)
1. Read this file first. There is nothing scheduled: act only on what the owner asks in this session.
2. Before ending, add a dated line to "Progress log" (and update "Next tasks" if anything changed), then open a PR to `master` from the session branch and merge it yourself; report the merged commit.
3. No `gh` CLI in cloud (use the GitHub MCP tools); `workflow_dispatch` returns 403 from cloud.
4. Reply to the owner in Japanese (です/ます). Do not claim anything you did not run in this session; say where each number was measured.
5. **After a merge that changes a module the app imports** (`wbc_rosters.py`, `mlb_lineups_2025.py`) or `requirements.txt`, tell the owner: 「share.streamlit.io で yasumorishima-mlb-bat-tracking のアプリを Reboot してください」. Streamlit Community Cloud's automatic update re-runs only `streamlit_app.py` and can keep old modules loaded (this left the `mlb-win-probability` app on an `ImportError` screen on 2026-10-16). Cloud cannot press Reboot, so the live app is not verified until the owner has rebooted and looked at it.

## Progress log
- 2026-02-13 – 2026-03-04: app built; data loads on first visit; WBC 2026 rosters updated for the 1 March roster changes.
- 2026-03 – 2026-04-19: a Grafana/BigQuery section was added to README and removed again (`26861cd`, last commit).
- 2026-11-01: this file written for cloud. Nothing run. The app's health endpoint `/~/+/_stcore/health` answered 200 (checked from the owner's PC); that shows the server is up, not that the page renders without an error.
- 2026-11-01 (cloud): cloud can reach the live app — health 200 (`ok`), and Playwright Chromium rendered the start page ("Bat Tracking Powered by savant-extras … Season / Player type / Load Data"); Load Data was not pressed, so FanGraphs-backed parts are still unchecked.
- 2026-12-03 (cloud, owner: 「各レポジトリ、非エンジニアでも分かるように…」): README got a plain-Japanese 「ひと目でわかる」 section (what bat tracking / bat speed / attack angle are, how to use the app, link) with `docs/images/app_demo.gif` (live app driven in Playwright from cloud by `docs/demo/capture.js`: 日本語 → season 2025 → データ読み込み → metric Bat Speed → Attack Angle; assembled with captions by `docs/demo/make_gif.py`) and a Mermaid data-flow block. App code unchanged. **Measured in the same session (live app, Playwright):** the leaderboard works (587 players, 2025), but after loading, the page shows `KeyError: 'Team'` from `streamlit_app.py` line 1243 (`roster_df["Team"]` in the Team Lineup Builder tab): `build_team_roster` falls back to the bat-tracking table without `Team` when `batting_stats` (FanGraphs via pybaseball) fails, so the script stops there and the Team Lineup Builder / Monthly Trend tabs do not render. Fixed later the same day (next line).
- 2026-12-03 (cloud, owner: 「全部気づいたら直すべき」): FanGraphs (pybaseball `batting_stats` / `pitching_stats`) replaced by the MLB Stats API (`mlb_stats.py`: `stats=season` + `stats=sabermetrics`, `playerPool=ALL`, one row per player with the end-of-season team; team abbreviations from `/teams`). Joins are by MLBAM id (were by name). Same filters as before: lineup roster PA ≥ 10, pitcher views IP ≥ 20 (IP from outs). A Stats API failure is shown as a warning / error (no silent empty table) and only skips the Team Lineup Builder's contents (no `st.stop`). pybaseball removed from requirements. Cloud AppTest: old master reproduced `KeyError: 'Team'`; new code: no exception, 5 tabs rendered, 31 team options (30 + all), pitcher mode renders; with the Stats API URL broken: no exception, warning + error shown, all tabs rendered. `tests/test_mlb_stats.py` (offline, 3 mutations caught) + `.github/workflows/tests.yml`. Live app needs the owner's Reboot.
- 2026-12-04 (cloud, after the owner's Reboot): live app in Playwright Chromium from cloud: data loads (587 players, 2025), no `KeyError` / Traceback / Stats API error on the page, 🏟️ MLB Team filter present, Team Lineup Builder draws the all-teams chart (NYY 73.96 … league avg 71.48), Monthly Trend renders its load button.
- 2026-12-04 (cloud, owner: 「全部気づいたら直すべき」): (1) regression from the Stats API switch fixed: `mlb_lineups_2025.py` keys are FanGraphs abbreviations, the Stats API uses AZ / ATH / KC / SD / SF / TB / WSH, so 7 teams lost their opening-day default lineup → `mlb_stats.LINEUP_KEY`; test that all 30 Stats API abbreviations find a lineup (mutation caught); AppTest: ATH defaults = the OAK lineup in 8 of 9 slots (DH Andújar finished the season elsewhere, falls back as before). (2) 2026 selectable (572 batters, Stats API 751 / 868 rows; AppTest with 2026 default: no exception, 5 tabs). (3) `LICENSE` (MIT) added. (4) unused `docs/images/grafana-preview.png` removed.

## Cloud reachability (measured 2026-11-01, cloud session)
| Check | Result | Proof |
|---|---|---|
| `curl --max-time 60 https://yasumorishima-mlb-bat-tracking.streamlit.app/~/+/_stcore/health` | 200, 0.25 s | body `ok` |
| Main page, curl `-L` + cookie jar | 303 → share.streamlit.io auth → 200 | 9,782 B platform shell (not app content) |
| Main page, Playwright Chromium, 25 s wait | 200, renders | text "🇺🇸 English 🇯🇵 日本語 … ⚾ Bat Tracking Powered by savant-extras Season Player type Load Data 🔄 Reset" |
| `https://share.streamlit.io` | 200 | no login attempted (Reboot still needs the owner's browser) |

## What this is
`streamlit_app.py` (single file, ~1,600 lines) loads bat tracking with `savant_extras.bat_tracking` / `bat_tracking_monthly` / `bat_tracking_splits` (Baseball Savant), team names, wRC+ and pitching stats from the MLB Stats API (`mlb_stats.py`, keyless), and static rosters from `wbc_rosters.py` and `mlb_lineups_2025.py`. Seasons offered: 2026, 2025, 2024. Python 3.11 on Streamlit Cloud (`runtime.txt`). The app is kept awake by the 6-hourly keepalive in the `wbc-scouting` repo (`streamlit_apps.txt` lists this URL).

## Non-negotiable discipline
0. **Fix what you notice (owner, 2026-12-03: 「全部気づいたら直すべき」).** A defect found while doing something else is fixed in the same session (by PR, with a check), not only written down.
1. Keep the live URL and the app path (`streamlit_app.py` on `master`) unchanged: the deployment is bound to them.
2. Show the data source in the app and README (Baseball Savant / Hawk-Eye).
3. Errors must not be hidden as empty results when you change a loader; prefer a visible message.

## Next tasks
None scheduled; only act when the owner asks. Candidates noticed on 2026-11-01 (not verified on the live page):
- `requirements.txt` is unpinned (`savant-extras>=0.1.0`), so the next reboot installs the latest savant-extras; untested.

## How to run (cloud, not yet tried there)
```bash
pip install -r requirements.txt
python -c "from streamlit.testing.v1 import AppTest; at = AppTest.from_file('streamlit_app.py', default_timeout=300).run(); print(at.exception)"
```
Needs `baseballsavant.mlb.com` and `statsapi.mlb.com`. Tests: `python -m pytest -q tests` (offline; CI `tests.yml`). An empty `at.exception` means the script ran; it does not prove the live deployment works.

## Credits (keep in README)
Baseball Savant (Hawk-Eye, MLB Advanced Media); MLB Stats API (MLB Advanced Media); savant-extras; Streamlit; matplotlib + matplotlib-fontja.
