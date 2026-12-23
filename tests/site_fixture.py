"""Synthetic season (no network) shaped like the real sources: savant_extras.bat_tracking (batter /
pitcher), bat_tracking_monthly, mlb_stats.hitting / pitching. Names come from the WBC rosters so
the WBC tables are filled; teams use Stats API abbreviations."""
import numpy as np
import pandas as pd

from mlb_lineups_2025 import MLB_LINEUPS_2025
from wbc_rosters import WBC_ROSTERS

TEAMS = ["ATH", "AZ", "CWS", "NYY", "LAD", "SD"]


def make(seed: int = 7) -> dict:
    rng = np.random.default_rng(seed)
    names = []
    for roster in WBC_ROSTERS.values():
        names += roster[: 4]
    names = list(dict.fromkeys(names))
    names += [f"Player{i}, Extra" for i in range(40)]
    # NYY's opening-day lineup (mlb_lineups_2025) is on NYY, so the default-lineup rule is exercised
    nyy = [v for v in MLB_LINEUPS_2025["NYY"].values() if v not in names][:6]
    names += nyy
    n = len(names)
    ids = np.arange(100000, 100000 + n)
    bat = pd.DataFrame({
        "id": ids, "name": names, "side": rng.choice(["R", "L"], n),
        "avg_bat_speed": rng.normal(72, 2.5, n), "swing_tilt": rng.normal(32, 5, n),
        "attack_angle": rng.normal(10, 4, n), "attack_direction": rng.normal(0, 3, n),
        "ideal_attack_angle_rate": rng.uniform(0.3, 0.7, n), "competitive_swings": rng.integers(50, 900, n),
    })
    more = np.random.default_rng(seed + 1)                 # own generator: the numbers above stay as they were
    bat["avg_batter_x_position"], bat["avg_batter_y_position"] = more.normal(27.5, 2.4, n), more.normal(28, 3.6, n)
    bat["avg_intercept_y_vs_plate"] = more.normal(3, 4.5, n)
    # every roster name also pitches (as "First Last" in the Stats API), so WBC pitching is filled
    pnames = [f"{nm.split(', ', 1)[1]} {nm.split(', ', 1)[0]}" for nm in names[: n // 2] if ", " in nm]
    pn = len(pnames)
    pids = np.arange(200000, 200000 + pn)
    team_b = rng.choice(TEAMS, n)
    team_b[0] = "—"
    team_b[[names.index(v) for v in nyy]] = "NYY"  # unknown team: excluded from the roster, kept as "—"
    pa = rng.integers(0, 700, n)
    pa[[names.index(v) for v in nyy]] = 600
    hitting = pd.DataFrame({"id": ids, "Name": [f"H{i}" for i in range(n)], "Team": team_b,
                            "PA": pa, "wRC+": rng.integers(40, 180, n).astype(float)})
    pitching = pd.DataFrame({
        "id": pids, "Name": pnames, "Team": rng.choice(TEAMS, pn),
        "ERA": rng.uniform(2, 6, pn), "FIP": rng.uniform(2.5, 5.5, pn), "K/9": rng.uniform(6, 12, pn),
        "BB/9": rng.uniform(1.5, 5, pn), "IP": rng.uniform(5, 200, pn),
        "W": 1, "L": 1, "SV": 0,
    })
    pitching.loc[3, "FIP"] = np.nan
    bat_p = pd.DataFrame({"id": pids, "name": [f"P{i}, X" for i in range(pn)], "side": rng.choice(["R", "L"], pn),
                          "avg_bat_speed": 70.0, "swing_tilt": 30.0, "attack_angle": 9.0,
                          "ideal_attack_angle_rate": 0.5})
    mrows = []
    for i, nm in enumerate(names):
        for m in range(4, 10):
            if rng.random() < 0.85:
                mrows.append({"id": ids[i], "name": nm, "avg_bat_speed": rng.normal(72, 2.5), "month": m})
    monthly = pd.DataFrame(mrows)
    return {"bat": bat, "bat_pitcher": bat_p, "monthly": monthly, "hitting": hitting, "pitching_stats": pitching}
