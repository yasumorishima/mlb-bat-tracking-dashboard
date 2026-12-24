"""The static site's data equals what the Streamlit app shows (offline, synthetic season).

The app (streamlit_app.py) runs in AppTest with the network loaders replaced by tests/site_fixture.py;
site_build.build.season_data() gets the same frames. The tables the app draws (WBC scores, team
comparison, leaderboard metrics, default lineup) must equal the exported JSON, and site/calc.js
(the page's own code, run in Node) must reproduce the precomputed tables from the exported rows.
"""
import json
import math
import shutil
import subprocess
import tempfile
from pathlib import Path

import pandas as pd
import pytest

import bat_core
import mlb_stats
import savant_extras
import site_fixture
from site_build import build

ROOT = Path(__file__).resolve().parents[1]
YEAR = 2026
TOL = 1e-9


@pytest.fixture(scope="module")
def raw():
    return site_fixture.make()


@pytest.fixture(scope="module")
def data(raw):
    d = build.season_data(YEAR, raw)
    return json.loads(json.dumps(d, allow_nan=False))  # what the page receives


@pytest.fixture(scope="module")
def app(raw):
    import streamlit as st
    from streamlit.testing.v1 import AppTest

    mp = pytest.MonkeyPatch()
    mp.setattr(savant_extras, "bat_tracking",
               lambda s, e, player_type="batter", min_swings=50: (raw["bat"] if player_type == "batter" else raw["bat_pitcher"]).copy())
    mp.setattr(savant_extras, "bat_tracking_monthly", lambda y, player_type="batter": raw["monthly"].copy())
    mp.setattr(mlb_stats, "hitting", lambda y: raw["hitting"].copy())
    mp.setattr(mlb_stats, "pitching", lambda y: raw["pitching_stats"].copy())
    st.cache_data.clear()
    at = AppTest.from_file(str(ROOT / "streamlit_app.py"), default_timeout=120).run()
    assert not at.exception, at.exception
    yield at
    mp.undo()
    st.cache_data.clear()


def close(a, b):
    if a is None or (isinstance(a, float) and math.isnan(a)):
        return b is None or (isinstance(b, float) and math.isnan(b))
    return b is not None and abs(float(a) - float(b)) < TOL


def frame(at, i):
    v = at.dataframe[i].value
    return v.data if hasattr(v, "data") else v  # Styler -> DataFrame


def test_wbc_full_table_equals_app(app, data):
    df = frame(app, 0)
    full = data["wbc"]["full"]
    assert list(df.index) == [r["country"] for r in full]
    for r, (_, row) in zip(full, df.iterrows()):
        vals = row.tolist()  # # Batters, # Pitchers, Avg Bat Speed, Batting, Pitching, Overall, names
        assert vals[0] == r["n_batters"] and vals[1] == r["n_pitchers"]
        for a, k in zip(vals[2:6], ["avg_bat_speed", "batting_score", "pitching_score", "overall_score"]):
            assert close(a, r[k]), (r["country"], k, a, r[k])
        assert vals[6] == r["batter_names"]
    assert any(r["pitching_score"] is None for r in full)  # the fixture covers the "—" case


def test_wbc_detail_tables_equal_app(app, data):
    bat, pit = frame(app, 1), frame(app, 2)
    assert list(bat.index) == [r["country"] for r in data["wbc"]["bat"]]
    for r, (_, row) in zip(data["wbc"]["bat"], bat.iterrows()):
        assert row.iloc[0] == r["n"]
        for a, k in zip(row.iloc[1:], build.METRICS + ["bat_score"]):
            assert close(a, r[k]), (r["country"], k)
    assert list(pit.index) == [r["country"] for r in data["wbc"]["pit"]]
    for r, (_, row) in zip(data["wbc"]["pit"], pit.iterrows()):
        assert row.iloc[0] == r["n"]
        for a, k in zip(row.iloc[1:], build.P_METRICS + ["pit_score"]):
            assert close(a, r[k]), (r["country"], k)


def test_team_tables_equal_app(app, data):
    bat, pit = frame(app, 3), frame(app, 4)
    teams = {r["team"]: r for r in data["teams"]}
    assert set(bat.index) == set(teams)
    for team, row in bat.iterrows():
        r = teams[team]
        assert row.iloc[0] == r["n"]
        for a, k in zip(row.iloc[1:5], build.METRICS):
            assert close(a, r["values"][k]), (team, k)
        assert close(row.iloc[5], r["bat_score"])
    for team, row in pit.iterrows():
        r = teams[team]
        assert row.iloc[0] == r["n_pitchers"]
        for a, k in zip(row.iloc[1:], ["era", "fip", "k9", "bb9", "pit_score"]):
            assert close(a, r[k]), (team, k)


def test_leaderboard_metrics_equal_app(app, data):
    m = {x.label: x for x in app.metric}
    bat = pd.DataFrame(data["batters"]["rows"], columns=data["batters"]["cols"])
    assert int(m["Filtered"].value) == len(bat)
    assert m["League avg"].value == f"{bat['avg_bat_speed'].mean():.2f}"
    best = bat.loc[bat["avg_bat_speed"].idxmax()]
    assert m["#1"].value == best["name"]
    assert app.sidebar.selectbox(key="team_sel").options[1:] == data["teams_filter"]


def test_default_lineups_equal_app(app, data):
    app.radio[1].set_value(app.radio[1].options[1]).run()  # Team tab -> Build single team lineup
    assert not app.exception
    calc = node_calc(data)
    hard = 0
    for team in data["team_order"]:
        sel = [s for s in app.selectbox if s.label == "Select team"][0]
        sel.set_value(team).run()
        got = {pos: app.selectbox(key=f"lineup_{pos}").value for pos in ["C", "1B", "2B", "SS", "3B", "LF", "CF", "RF", "DH"]}
        assert got == calc["lineup_defaults"][team], team
        hard += sum(1 for pos, nm in got.items() if build.MLB_LINEUPS_2025.get(team, {}).get(pos) == nm)
    assert hard >= 3  # some slots came from the opening-day lineup, not the wRC+ fallback


_NODE = {}


def node_calc(data):
    key = id(data)
    if key not in _NODE:
        if not shutil.which("node"):
            pytest.skip("node not installed")
        tmp = ROOT / ".pytest_cache" / "site_check"
        tmp.mkdir(parents=True, exist_ok=True)
        (tmp / "season.json").write_text(json.dumps(data))
        (tmp / "common.json").write_text(json.dumps(build.common_data({YEAR: data}), ensure_ascii=False))
        out = subprocess.run(["node", str(ROOT / "tests" / "site_calc_check.js"), str(tmp / "season.json"), str(tmp / "common.json")],
                             capture_output=True, text=True, check=True)
        _NODE[key] = json.loads(out.stdout)
    return _NODE[key]


def test_page_code_reproduces_precomputed_tables(data):
    c = node_calc(data)
    for part in ["full", "bat", "pit"]:
        assert [r["country"] for r in c["wbc"][part]] == [r["country"] for r in data["wbc"][part]], part
        for a, b in zip(c["wbc"][part], data["wbc"][part]):
            for k, v in b.items():
                assert close(a[k], v) if not isinstance(v, str) and v is not None else a[k] == v, (part, b["country"], k)
    for k, v in data["roster_avg"].items():
        assert close(c["roster_avg"][k], v)
    teams = {r["team"]: r for r in data["teams"]}
    for team, vals in c["team_values"].items():
        assert close(vals["bat_score"], teams[team]["bat_score"]), team
        for k in build.METRICS:
            assert close(vals[k], teams[team]["values"][k]), (team, k)
    assert [m for m, _ in c["monthly_avg"]] == [m for m, _ in data["monthly_avg"]]
    for (_, a), (_, b) in zip(c["monthly_avg"], data["monthly_avg"]):
        assert close(a, b)


def test_places_order_and_scale(data):
    c = node_calc(data)
    # 9 is first; the two 5s share second place; lowest-first; a player outside the pool is added to it; no value = no place
    assert c["standing"] == [{"rank": 1, "of": 4}, {"rank": 2, "of": 4}, {"rank": 2, "of": 4}, {"rank": 1, "of": 4},
                             {"rank": 4, "of": 5}, None]
    assert c["top"] == [[3, 1], [0, 1]]
    for s, vals in zip(c["scale"], [[70, 79.4, 71.8], [5], [76, 79, 71.9]]):
        assert s["lo"] < min(vals) and s["hi"] > max(vals)          # the average is always on the chart
        assert len(s["ticks"]) >= 2 and all(s["lo"] <= t <= s["hi"] for t in s["ticks"])
    assert c["enough"] == [True, False, False, True, False]
    assert c["override"]["n"] == 1 and close(c["override"]["speed"], c["override"]["want"])


def test_default_lineup_has_nobody_twice(data):
    n = {t: len(ids) for t, ids in data["team_order"].items()}
    for team, slots in node_calc(data)["lineup_defaults"].items():
        assert len(set(slots.values())) == min(9, n[team]), team


def test_roster_match_ignores_spelling_but_not_namesakes():
    df = pd.DataFrame({"id": [1, 2, 3, 4, 663531], "name": ["Tatis Jr., Fernando", "Jesus, Enmanuel De", "Sánchez, Cristopher",
                                                             "Lee, Jung Hoo", "Allen, Logan"]})
    roster = ["Tatis, Fernando", "De Jesus, Enmanuel", "Sanchez, Cristopher", "Allen, Logan"]
    assert bat_core.on_roster(df, roster).tolist() == [True, True, True, False, False]


def test_attack_angle_is_not_scored_and_range_is_5_to_20():
    base = pd.DataFrame({"avg_bat_speed": [70.0, 75.0], "ideal_attack_angle_rate": [0.4, 0.6], "attack_angle": [0.0, 20.0]})
    one = base.head(1)
    assert bat_core.compute_batting_score(one, base) == bat_core.compute_batting_score(one.assign(attack_angle=20.0), base)
    for lang in ("en", "ja"):
        text = json.dumps(bat_core.T[lang], ensure_ascii=False)
        assert "10–30" not in text and "10〜30" not in text


def test_build_refuses_small_tables(raw, monkeypatch):
    monkeypatch.setattr(build, "MIN_ROWS", {k: 50 for k in build.MIN_ROWS})
    build.check_sizes(YEAR, raw)                      # a full table passes
    with pytest.raises(SystemExit):
        build.check_sizes(YEAR, dict(raw, monthly=raw["monthly"].head(10)))
    with pytest.raises(SystemExit):
        build.check_sizes(YEAR, dict(raw, monthly=raw["monthly"].assign(month=3)))


def test_swings_move_as_measured(data):
    """site/swing.js: at contact the bat has the measured speed, direction, tilt and place, for every batter."""
    if not shutil.which("node"):
        pytest.skip("node not installed")
    with tempfile.TemporaryDirectory() as tmp:
        f = Path(tmp) / "season.json"
        f.write_text(json.dumps(data), encoding="utf-8")
        out = subprocess.run(["node", str(ROOT / "tests" / "site_swing_check.js"), str(f)], capture_output=True, text=True)
    assert out.returncode == 0, out.stdout + out.stderr


def test_same_player_groups():
    """The same batter in two seasons: only pairs with 200 swings in both, thirds by the change, improvements counted."""
    cols = ["id", "avg_bat_speed", "attack_angle", "ideal_attack_angle_rate", "swing_tilt", "competitive_swings"]
    one = [[i, 70.0, 5.0, 0.5, 30.0, 300] for i in range(92)]
    two = [[i, 70.0 + (i - 45) / 10, 5.0, 0.5, 30.0, 300 if i < 90 else 199] for i in range(92)]
    w = lambda f: {"cols": ["id", "Team", "wRC+"], "rows": [[i, "X", f(i)] for i in range(92)]}
    r = build.same_player({2024: {"batters": {"cols": cols, "rows": one}, "roster": w(lambda i: 100)},
                           2025: {"batters": {"cols": cols, "rows": two}, "roster": w(lambda i: 110 if i >= 60 else 90)}})["avg_bat_speed"]
    assert r["n"] == 90 and [(g["n"], g["up"], g["w"]) for g in r["g"]] == [(30, 0, -10), (30, 0, -10), (30, 30, 10)] and r["gap"] == [20, 0]
