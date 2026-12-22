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
const W = C.wbcTables(batters, pitching, d.wbc.ids, null);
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
const P = [3, 5, 5, 9, NaN].map((v, i) => ({ id: i, v }));
out.standing = [C.standing(P, P[3], "v"), C.standing(P, P[1], "v"), C.standing(P, P[2], "v"), C.standing(P, P[0], "v", true),
  C.standing(P, { id: 77, v: 4 }, "v"), C.standing(P, P[4], "v")];
out.top = [C.topN(P, "v", 2).map(p => p.id), C.topN(P, "v", 2, true).map(p => p.id)];
out.scale = [C.scale([70, 79.4], 71.8), C.scale([5], null), C.scale([76, 79], 71.9)];
out.enough = [[5, 3], [4, 3], [5, 2], [14, 14], [1, 0]].map(([b, p]) => C.enough({ n_batters: b, n_pitchers: p }));
out.override = (() => { const c = d.wbc.full.find(r => r.n_batters > 1).country, one = d.wbc.ids[c].bat[0];
  const r = C.wbcTables(batters, pitching, d.wbc.ids, { [c]: [one] }).full.find(q => q.country === c);
  return { n: r.n_batters, speed: r.avg_bat_speed, want: byId.get(one).avg_bat_speed }; })();
process.stdout.write(JSON.stringify(out));
