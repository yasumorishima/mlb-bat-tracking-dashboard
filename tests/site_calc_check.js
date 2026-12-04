// Recomputes, with site/calc.js (the page's own code), the tables that site_build/build.py
// precomputes, and the Team Lineup Builder defaults. Prints JSON; tests/test_site_data.py compares.
// Usage: node tests/site_calc_check.js <season.json> <common.json>
const fs = require("fs");
const path = require("path");
const C = require(path.join(__dirname, "..", "site", "calc.js"));
const d = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const common = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const batters = C.rows(d.batters), pitching = C.rows(d.pitching), roster = C.rows(d.roster);
const byId = new Map(batters.map(b => [b.id, b]));
const rosterFull = roster.map(r => Object.assign({}, byId.get(r.id), { Team: r.Team, "wRC+": r["wRC+"] }));
const W = C.wbcTables(batters, pitching, common.wbc_rosters, null);
const out = { wbc: { full: W.full, bat: W.bat, pit: W.pit } };
out.roster_avg = {};
for (const m of ["avg_bat_speed", "attack_angle", "ideal_attack_angle_rate", "swing_tilt"]) out.roster_avg[m] = C.mean(rosterFull.map(r => r[m]));
out.team_values = {};
out.lineup_defaults = {};
for (const [team, ids] of Object.entries(d.team_order)) {
  const top = ids.slice(0, 9).map(i => byId.get(i));
  out.team_values[team] = { bat_score: C.battingScore(top, rosterFull) };
  for (const m of ["avg_bat_speed", "attack_angle", "ideal_attack_angle_rate", "swing_tilt"]) out.team_values[team][m] = C.mean(top.map(x => x[m]));
  const names = ids.map(i => byId.get(i).name);
  out.lineup_defaults[team] = C.lineupDefaults(names, common.lineups[common.lineup_key[team] || team] || {});
}
const months = {};
for (const r of C.rows(d.monthly)) (months[r.month] = months[r.month] || []).push(r.avg_bat_speed);
out.monthly_avg = Object.keys(months).map(Number).sort((a, b) => a - b).map(m => [m, C.mean(months[m])]);
out.fmt = [C.fmt(common.T.en.vs_league, { delta: 0.5 }), C.fmt(common.T.ja.vs_league, { delta: -1.234 }),
  C.fmt(common.T.en.lineup_header, { team: "NYY", n: 12 }), C.pyTitle("ideal_attack_angle_rate")];
process.stdout.write(JSON.stringify(out));
