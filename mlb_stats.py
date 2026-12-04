"""Season tables from the MLB Stats API (statsapi.mlb.com, keyless).

Replaces the FanGraphs tables that pybaseball's batting_stats / pitching_stats fetched: FanGraphs
refuses requests from datacenter hosts, and on Streamlit Cloud those calls failed, which left the
team filter, the pitcher views and the Team Lineup Builder empty or crashing (2026-12-03).

One row per player and season. A player who played for several teams has his season totals and
the team he finished the season with (`numTeams` > 1).
"""

from __future__ import annotations

import pandas as pd
import requests

BASE = "https://statsapi.mlb.com/api/v1"
TIMEOUT = 30

# Stats API abbreviation -> the FanGraphs abbreviation used as keys in mlb_lineups_2025.py.
LINEUP_KEY = {"AZ": "ARI", "ATH": "OAK", "KC": "KCR", "SD": "SDP", "SF": "SFG", "TB": "TBR", "WSH": "WSN"}


def _get(path: str, **params) -> dict:
    r = requests.get(f"{BASE}/{path}", params=params, timeout=TIMEOUT)
    r.raise_for_status()
    return r.json()


def team_abbreviations(year: int) -> dict[int, str]:
    teams = _get("teams", sportId=1, season=year)["teams"]
    return {t["id"]: t["abbreviation"] for t in teams}


def _splits(year: int, group: str, stats: str) -> list[dict]:
    d = _get("stats", stats=stats, group=group, season=year, sportId=1,
             playerPool="ALL", limit=5000)
    return d["stats"][0]["splits"]


def _ip_from_outs(outs) -> float:
    return float(outs) / 3.0


def build_hitting(season: list[dict], saber: list[dict], abbr: dict[int, str]) -> pd.DataFrame:
    """Columns: id, Name, Team, PA, wRC+."""
    wrc = {s["player"]["id"]: s["stat"].get("wRcPlus") for s in saber}
    rows = []
    for s in season:
        pid = s["player"]["id"]
        rows.append({
            "id": pid,
            "Name": s["player"]["fullName"],
            "Team": abbr.get(s.get("team", {}).get("id"), "—"),
            "PA": s["stat"].get("plateAppearances", 0),
            "wRC+": wrc.get(pid),
        })
    df = pd.DataFrame(rows, columns=["id", "Name", "Team", "PA", "wRC+"])
    df["wRC+"] = pd.to_numeric(df["wRC+"], errors="coerce")
    return df


def build_pitching(season: list[dict], saber: list[dict], abbr: dict[int, str]) -> pd.DataFrame:
    """Columns: id, Name, Team, ERA, FIP, K/9, BB/9, IP, W, L, SV (IP as a decimal, from outs)."""
    fip = {s["player"]["id"]: s["stat"].get("fip") for s in saber}
    rows = []
    for s in season:
        st_ = s["stat"]
        pid = s["player"]["id"]
        rows.append({
            "id": pid,
            "Name": s["player"]["fullName"],
            "Team": abbr.get(s.get("team", {}).get("id"), "—"),
            "ERA": st_.get("era"),
            "FIP": fip.get(pid),
            "K/9": st_.get("strikeoutsPer9Inn"),
            "BB/9": st_.get("walksPer9Inn"),
            "IP": _ip_from_outs(st_.get("outs", 0)),
            "W": st_.get("wins"),
            "L": st_.get("losses"),
            "SV": st_.get("saves"),
        })
    cols = ["id", "Name", "Team", "ERA", "FIP", "K/9", "BB/9", "IP", "W", "L", "SV"]
    df = pd.DataFrame(rows, columns=cols)
    for c in ["ERA", "FIP", "K/9", "BB/9"]:
        df[c] = pd.to_numeric(df[c], errors="coerce")  # "-.--" / "*.**" -> NaN
    return df


def hitting(year: int) -> pd.DataFrame:
    abbr = team_abbreviations(year)
    return build_hitting(_splits(year, "hitting", "season"), _splits(year, "hitting", "sabermetrics"), abbr)


def pitching(year: int) -> pd.DataFrame:
    abbr = team_abbreviations(year)
    return build_pitching(_splits(year, "pitching", "season"), _splits(year, "pitching", "sabermetrics"), abbr)
