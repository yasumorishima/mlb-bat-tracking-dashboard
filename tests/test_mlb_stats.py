"""Offline tests for mlb_stats (no network): shapes the app relies on."""
import pandas as pd
import pytest

import mlb_stats

ABBR = {137: "SF", 111: "BOS", 147: "NYY"}


def _split(pid, name, team_id, stat, num_teams=None):
    s = {"player": {"id": pid, "fullName": name}, "team": {"id": team_id}, "stat": stat}
    if num_teams:
        s["numTeams"] = num_teams
    return s


def test_hitting_uses_end_of_season_team_and_joins_wrc_by_id():
    season = [_split(646240, "Rafael Devers", 137, {"plateAppearances": 729}, num_teams=2),
              _split(592450, "Aaron Judge", 147, {"plateAppearances": 679})]
    saber = [_split(592450, "Aaron Judge", 147, {"wRcPlus": 204.1}),
             _split(646240, "Rafael Devers", 137, {"wRcPlus": 136.2}, num_teams=2)]
    df = mlb_stats.build_hitting(season, saber, ABBR)
    assert list(df.columns) == ["id", "Name", "Team", "PA", "wRC+"]
    row = df.set_index("id").loc[646240]
    assert row["Team"] == "SF" and row["PA"] == 729 and row["wRC+"] == pytest.approx(136.2)
    assert df.set_index("id").loc[592450, "wRC+"] == pytest.approx(204.1)


def test_pitching_columns_ip_from_outs_and_placeholder_rates_become_nan():
    season = [_split(1, "A Pitcher", 111, {"era": "3.22", "strikeoutsPer9Inn": "9.10",
                                          "walksPer9Inn": "2.00", "outs": 62, "wins": 3,
                                          "losses": 1, "saves": 0}),
              _split(2, "B Pitcher", 999, {"era": "-.--", "strikeoutsPer9Inn": "*.**",
                                          "walksPer9Inn": "-.--", "outs": 0, "wins": 0,
                                          "losses": 0, "saves": 0})]
    saber = [_split(1, "A Pitcher", 111, {"fip": 3.5})]
    df = mlb_stats.build_pitching(season, saber, ABBR).set_index("id")
    assert list(df.columns) == ["Name", "Team", "ERA", "FIP", "K/9", "BB/9", "IP", "W", "L", "SV"]
    assert df.loc[1, "IP"] == pytest.approx(62 / 3)       # 20.2 in box-score notation
    assert df.loc[1, "ERA"] == pytest.approx(3.22) and df.loc[1, "FIP"] == pytest.approx(3.5)
    assert pd.isna(df.loc[2, "ERA"]) and pd.isna(df.loc[2, "K/9"]) and pd.isna(df.loc[2, "FIP"])
    assert df.loc[2, "Team"] == "—"                        # unknown team id is not silently dropped


def test_every_stats_api_team_finds_its_default_lineup():
    import mlb_lineups_2025
    # the 30 abbreviations /teams returned for 2025 (measured 2026-12-04)
    stats_api = ["ATH", "ATL", "AZ", "BAL", "BOS", "CHC", "CIN", "CLE", "COL", "CWS", "DET", "HOU",
                 "KC", "LAA", "LAD", "MIA", "MIL", "MIN", "NYM", "NYY", "PHI", "PIT", "SD", "SEA",
                 "SF", "STL", "TB", "TEX", "TOR", "WSH"]
    keys = {mlb_stats.LINEUP_KEY.get(a, a) for a in stats_api}
    assert keys == set(mlb_lineups_2025.MLB_LINEUPS_2025)
