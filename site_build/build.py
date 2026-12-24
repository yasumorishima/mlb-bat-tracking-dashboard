"""Build the data of the static site (site/, GitHub Pages).

    python -m site_build.build --out _site/data [--years 2026 2025 2024]

Fetches, per season, the same sources as streamlit_app.py (Baseball Savant via savant-extras:
bat_tracking (batters) and bat_tracking_monthly; MLB Stats API via mlb_stats) and writes
one JSON per season (data/<year>.json) plus data/common.json (texts, WBC rosters, default
lineups). Tables that depend only on the season (WBC auto scores, all-team comparison) are
computed here with the app's own functions (bat_core); the browser composes only what depends on a
selection (players to compare, a manual WBC lineup, a team's 9 slots).

Any fetch error, or a table smaller than a season normally has, stops the build (exit 1): the
workflow then fails instead of publishing empty or partial data.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
import warnings
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import bat_core  # noqa: E402
import mlb_stats  # noqa: E402
from bat_core import compute_batting_score, compute_pitching_score, normalize_name  # noqa: E402
from mlb_lineups_2025 import MLB_LINEUPS_2025  # noqa: E402
from wbc_rosters import WBC_ROSTERS  # noqa: E402

YEARS = [2026, 2025, 2024]          # the app's season choices, same order
METRICS = list(bat_core.BATTING_METRICS)   # avg_bat_speed, attack_angle, ideal_attack_angle_rate, swing_tilt
# where the batter stands and where the bat meets the ball (inches), for the 3D swing (site/swing.js)
PLACE = {"attack_direction": "attack_direction", "stand_x": "avg_batter_x_position", "stand_y": "avg_batter_y_position", "contact_y": "avg_intercept_y_vs_plate"}
P_METRICS = list(bat_core.PITCHING_METRICS)  # ERA, FIP, K/9, BB/9

# Smallest table a finished season has had (measured 2026-12-04 on 2024-2026: batters 561-587,
# monthly 2,833-2,852 rows, hitters 742-765, pitchers IP >= 20 539-542).
MIN_ROWS = {"bat": 300, "monthly": 1500, "hitting": 500, "pitching": 300}


# ── Fetch (same calls and arguments as streamlit_app.py) ─────────────────────
def fetch(year: int) -> dict[str, pd.DataFrame]:
    from savant_extras import bat_tracking, bat_tracking_monthly
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")  # empty October month is reported as a warning
        raw = {
            "bat": bat_tracking(f"{year}-03-01", f"{year}-11-01", player_type="batter", min_swings=50),
            "monthly": bat_tracking_monthly(year, player_type="batter"),
        }
    raw["hitting"] = mlb_stats.hitting(year)
    raw["pitching_stats"] = mlb_stats.pitching(year)
    return raw


def check_sizes(year: int, raw: dict[str, pd.DataFrame]) -> None:
    sizes = {"bat": len(raw["bat"]),
             "monthly": len(raw["monthly"]), "hitting": len(raw["hitting"]),
             "pitching": int((raw["pitching_stats"]["IP"] >= 20).sum())}
    bad = {k: v for k, v in sizes.items() if v < MIN_ROWS[k]}
    if bad:
        raise SystemExit(f"{year}: tables smaller than a season has: {bad} (minimum {MIN_ROWS})")
    months = set(raw["monthly"]["month"].unique())
    if not months <= {4, 5, 6, 7, 8, 9, 10}:
        raise SystemExit(f"{year}: unexpected months in monthly data: {sorted(months)}")


# ── Helpers ──────────────────────────────────────────────────────────────────
def _num(v):
    """JSON number or null (NaN / None)."""
    if v is None:
        return None
    if isinstance(v, (np.integer,)):
        return int(v)
    v = float(v)
    return None if math.isnan(v) else v


def _table(df: pd.DataFrame, cols: list[str]) -> dict:
    rows = []
    for rec in df[cols].itertuples(index=False):
        rows.append([x if isinstance(x, str) else _num(x) for x in rec])
    return {"cols": cols, "rows": rows}


def team_lookup(hitting: pd.DataFrame, pitching_stats: pd.DataFrame) -> dict[int, str]:
    """streamlit_app.load_team_lookup: MLBAM id -> team (end of season)."""
    combined = pd.concat([hitting[["id", "Team"]], pitching_stats[["id", "Team"]]]).drop_duplicates("id")
    return dict(zip(combined["id"], combined["Team"]))


# ── Season tables (the app's tab code, season-only parts) ────────────────────
def wbc_tables(df_batter: pd.DataFrame, df_pitch: pd.DataFrame) -> dict:
    """Tab 3 in Auto mode: full score table, batting and pitching detail tables."""
    country_batting, country_pitching = {}, {}
    for country, roster in WBC_ROSTERS.items():
        country_batting[country] = df_batter[bat_core.on_roster(df_batter, roster)]
        if not df_pitch.empty:
            country_pitching[country] = df_pitch[bat_core.on_roster(df_pitch, roster, "name_lf")]
    rows = []
    for country in WBC_ROSTERS:
        bat = country_batting.get(country, pd.DataFrame())
        pit = country_pitching.get(country, pd.DataFrame())
        b_score = compute_batting_score(bat, df_batter) if not bat.empty else None
        p_score = compute_pitching_score(pit, df_pitch) if not pit.empty and not df_pitch.empty else None
        rows.append({
            "country": country,
            "batting_score": b_score,
            "pitching_score": p_score,
            "avg_bat_speed": bat["avg_bat_speed"].mean() if not bat.empty else None,
            "n_batters": len(bat),
            "n_pitchers": len(pit),
            "batter_names": ", ".join(bat["name"].apply(normalize_name).tolist()) if not bat.empty else "—",
        })
    df_scores = pd.DataFrame(rows).dropna(subset=["batting_score"])
    df_scores["overall_score"] = df_scores[["batting_score", "pitching_score"]].mean(axis=1)
    df_scores = df_scores.sort_values("overall_score", ascending=False)
    full = [{k: (v if isinstance(v, str) else int(v) if k.startswith("n_") else _num(v))
             for k, v in r.items()} for r in df_scores.to_dict("records")]

    bat_rows, pit_rows = [], []
    for country in WBC_ROSTERS:
        bat = country_batting.get(country, pd.DataFrame())
        if not bat.empty:
            bat_rows.append({"country": country, "n": len(bat),
                             **{m: _num(bat[m].mean()) for m in METRICS},
                             "bat_score": _num(compute_batting_score(bat, df_batter))})
        pit = country_pitching.get(country, pd.DataFrame())
        if not pit.empty:
            pit_rows.append({"country": country, "n": len(pit),
                             **{m: _num(pit[m].mean()) for m in P_METRICS},
                             "pit_score": _num(compute_pitching_score(pit, df_pitch))})
    bat_rows.sort(key=lambda r: -r["bat_score"])
    pit_rows.sort(key=lambda r: -r["pit_score"])
    ids = {c: {"bat": [int(i) for i in country_batting[c]["id"]],
               "pit": [int(i) for i in country_pitching[c]["id"]] if c in country_pitching else []}
           for c in WBC_ROSTERS}
    return {"full": full, "bat": bat_rows, "pit": pit_rows, "ids": ids}


def team_tables(roster_df: pd.DataFrame, df_pitch: pd.DataFrame) -> list[dict]:
    """Tab 4 'Compare all teams': one row per team (top 9 by wRC+), as the app's team_scores."""
    out = []
    for team in sorted(roster_df["Team"].unique().tolist()):
        tp = roster_df[roster_df["Team"] == team].sort_values("wRC+", ascending=False).head(9)
        if len(tp) == 0:
            continue
        pit_team = df_pitch[df_pitch["Team"] == team] if not df_pitch.empty else pd.DataFrame()
        p_score = compute_pitching_score(pit_team, df_pitch) if not pit_team.empty else None
        b_score = compute_batting_score(tp, roster_df)
        out.append({
            "team": team,
            "n": len(tp),
            "values": {m: _num(tp[m].mean()) for m in METRICS},
            "bat_score": _num(b_score),
            "pit_score": _num(p_score),
            "overall_score": _num(np.mean([s for s in [b_score, p_score] if s is not None])),
            "n_pitchers": len(pit_team),
            "era": _num(pit_team["ERA"].mean()) if not pit_team.empty else None,
            "fip": _num(pit_team["FIP"].mean()) if not pit_team.empty else None,
            "k9": _num(pit_team["K/9"].mean()) if not pit_team.empty else None,
            "bb9": _num(pit_team["BB/9"].mean()) if not pit_team.empty else None,
        })
    return out


def season_data(year: int, raw: dict[str, pd.DataFrame]) -> dict:
    lookup = team_lookup(raw["hitting"], raw["pitching_stats"])
    df_batter = raw["bat"].copy()
    df_batter["team"] = df_batter["id"].map(lookup).fillna("—")
    for k, col in PLACE.items():
        df_batter[k] = df_batter[col].round(3)
    df_pitch = bat_core.pitching_table(raw["pitching_stats"])
    roster_df = bat_core.team_roster(raw["bat"], raw["hitting"])

    team_order = {}
    for team in sorted(roster_df["Team"].unique().tolist()):
        tp = roster_df[roster_df["Team"] == team].sort_values("wRC+", ascending=False)
        team_order[team] = [int(i) for i in tp["id"]]

    m = raw["monthly"]
    trend = m.groupby("month")["avg_bat_speed"].mean()

    return {
        "year": year,
        "batters": _table(df_batter, ["id", "name", "side", "team"] + METRICS + ["competitive_swings", *PLACE]),
        "pitching": _table(df_pitch, ["id", "Name", "name_lf", "Team"] + P_METRICS + ["IP"]),
        "roster": _table(roster_df, ["id", "Team", "wRC+"]),
        "roster_avg": {k: _num(roster_df[k].mean()) for k in METRICS},
        "team_order": team_order,
        "teams_filter": sorted([t_ for t_ in df_batter["team"].unique() if t_ != "—"]),
        "monthly": _table(m.sort_values(["id", "month"]), ["id", "month", "avg_bat_speed"]),
        "monthly_avg": [[int(k), _num(v)] for k, v in trend.items()],
        "wbc": wbc_tables(df_batter, df_pitch),
        "teams": team_tables(roster_df, df_pitch),
    }


def same_player(seasons: dict[int, dict]) -> dict:
    """The same batter in two seasons in a row (200 or more swings in both): when his number went up, did his batting?

    Per metric three groups of the same size by the change of the metric: n, its middle change `m`, how many batted better
    than the year before (`up`), mean change of wRC+ (`w`). `gap` = `w` of the highest minus the lowest group with its 95% half-width."""
    rows = lambda t: {q[t["cols"].index("id")]: dict(zip(t["cols"], q)) for q in t["rows"]}
    data = {y: (rows(d["batters"]), rows(d["roster"])) for y, d in seasons.items()}
    pairs = [(data[y], data[y + 1], i) for y in sorted(data) if y + 1 in data for i in sorted(data[y][0].keys() & data[y + 1][0].keys())]
    out = {}
    for m in METRICS:
        x = []
        for (a, wa), (b, wb), i in pairs:
            v = [a[i][m], b[i][m], (wa.get(i) or {}).get("wRC+"), (wb.get(i) or {}).get("wRC+"), a[i]["competitive_swings"], b[i]["competitive_swings"]]
            if None not in v and min(v[4:]) >= 200:
                x.append((v[1] - v[0], v[3] - v[2]))
        if len(x) < 60:
            continue
        g = np.array_split(np.array(sorted(x)), 3)
        w = [q[:, 1] for q in g]
        out[m] = {"n": len(x), "g": [{"n": len(q), "m": _num(np.median(q[:, 0])), "up": int((q[:, 1] > 0).sum()), "w": _num(q[:, 1].mean())} for q in g],
                  "gap": [_num(w[2].mean() - w[0].mean()), _num(1.96 * math.sqrt(w[2].var(ddof=1) / len(w[2]) + w[0].var(ddof=1) / len(w[0])))]}
    return out


def common_data(seasons: dict[int, dict]) -> dict:
    return {
        "same": same_player(seasons),
        "same_years": [min(seasons), max(seasons)],
        "team_names": bat_core.MLB_TEAM_NAMES,
        "countries": list(WBC_ROSTERS),
        "lineups": MLB_LINEUPS_2025,
        "lineup_key": mlb_stats.LINEUP_KEY,
        "years": YEARS,
    }


def main(argv=None) -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="_site/data")
    ap.add_argument("--years", type=int, nargs="*", default=YEARS)
    a = ap.parse_args(argv)
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    built = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    report, seasons = {}, {}
    for y in a.years:
        raw = fetch(y)
        check_sizes(y, raw)
        d = season_data(y, raw)
        d["built_at"] = built
        seasons[y] = d
        p = out / f"{y}.json"
        p.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":"), allow_nan=False))
        report[y] = {"batters": len(d["batters"]["rows"]), "pitchers": len(d["pitching"]["rows"]),
                     "monthly": len(d["monthly"]["rows"]), "teams": len(d["teams"]),
                     "wbc": len(d["wbc"]["full"]), "bytes": p.stat().st_size}
        print(y, report[y], flush=True)
    c = common_data(seasons)
    c["built_at"] = built
    (out / "common.json").write_text(json.dumps(c, ensure_ascii=False, separators=(",", ":")))
    (out / "build_report.json").write_text(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
