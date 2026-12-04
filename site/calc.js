/* Pure calculations of the static site, shared by the page (site/app.js) and the Node check in
 * tests/site_calc_check.js. Season-only tables come precomputed from site_build/build.py (the
 * app's own Python functions, bat_core.py); this file only composes what depends on a selection
 * (players to compare, a manual WBC lineup, a team's 9 slots), with the same formulas as
 * bat_core.compute_batting_score / compute_pitching_score. */
(function (root) {
  "use strict";

  const BAT_SCORE_COLS = ["avg_bat_speed", "ideal_attack_angle_rate", "attack_angle"];
  const PIT_SCORE_COLS = [["ERA", true], ["FIP", true], ["K/9", false], ["BB/9", true]];

  function rows(tbl) {
    return tbl.rows.map(r => { const o = {}; tbl.cols.forEach((c, i) => { o[c] = r[i]; }); return o; });
  }
  const ok = v => v !== null && v !== undefined && !Number.isNaN(v);
  function mean(xs) { // pandas Series.mean(): NaN skipped, NaN if nothing left
    let s = 0, n = 0;
    for (const x of xs) if (ok(x)) { s += x; n++; }
    return n ? s / n : NaN;
  }
  function minmax(xs) {
    let mn = Infinity, mx = -Infinity;
    for (const x of xs) if (ok(x)) { if (x < mn) mn = x; if (x > mx) mx = x; }
    return [mn, mx];
  }
  // bat_core.compute_batting_score
  function battingScore(players, all) {
    const scores = [];
    for (const c of BAT_SCORE_COLS) {
      if (!players.some(p => ok(p[c]))) continue;
      const [mn, mx] = minmax(all.map(p => p[c]));
      if (mx === mn) continue;
      scores.push((mean(players.map(p => p[c])) - mn) / (mx - mn) * 100);
    }
    return scores.length ? mean(scores) : 0.0;
  }
  // bat_core.compute_pitching_score
  function pitchingScore(players, all) {
    const scores = [];
    for (const [c, inv] of PIT_SCORE_COLS) {
      if (!players.some(p => ok(p[c]))) continue;
      const [mn, mx] = minmax(all.map(p => p[c]));
      if (mx === mn) continue;
      const raw = (mean(players.map(p => p[c])) - mn) / (mx - mn);
      scores.push(inv ? (1 - raw) * 100 : raw * 100);
    }
    return scores.length ? mean(scores) : 0.0;
  }
  // "Last, First" -> "First Last" (bat_core.normalize_name)
  function normalizeName(s) {
    const i = s.indexOf(", ");
    return i >= 0 ? `${s.slice(i + 2)} ${s.slice(0, i)}` : s;
  }
  // Python str.split(" ", 1)[-1]
  const afterFirstSpace = s => { const i = s.indexOf(" "); return i >= 0 ? s.slice(i + 1) : s; };
  // Python sorted() on str (code points; same as UTF-16 order for these names)
  const pySort = xs => xs.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  /* Tab 3 (WBC): the app's country loop. `override` = {country: [names]} for a manual lineup. */
  function wbcTables(batters, pitching, rosters, override) {
    const cb = {}, cp = {};
    for (const [country, roster] of Object.entries(rosters)) {
      const set = new Set(roster);
      cb[country] = batters.filter(b => set.has(b.name));
      cp[country] = pitching.length ? pitching.filter(p => set.has(p.name_lf)) : [];
    }
    if (override) for (const [c, names] of Object.entries(override)) {
      if (names && names.length) { const s = new Set(names); cb[c] = cb[c].filter(b => s.has(b.name)); }
    }
    let full = [];
    for (const country of Object.keys(rosters)) {
      const bat = cb[country], pit = cp[country];
      if (!bat.length) continue; // dropna(subset=["batting_score"])
      const b = battingScore(bat, batters);
      const p = pit.length && pitching.length ? pitchingScore(pit, pitching) : null;
      full.push({ country, batting_score: b, pitching_score: p, avg_bat_speed: mean(bat.map(x => x.avg_bat_speed)),
        n_batters: bat.length, n_pitchers: pit.length, batter_names: bat.map(x => normalizeName(x.name)).join(", "),
        overall_score: mean([b, p]) });
    }
    full = stableSortBy(full, r => -r.overall_score);
    const bat = [], pit = [];
    for (const country of Object.keys(rosters)) {
      const b = cb[country];
      if (b.length) bat.push({ country, n: b.length, avg_bat_speed: mean(b.map(x => x.avg_bat_speed)),
        attack_angle: mean(b.map(x => x.attack_angle)), ideal_attack_angle_rate: mean(b.map(x => x.ideal_attack_angle_rate)),
        swing_tilt: mean(b.map(x => x.swing_tilt)), bat_score: battingScore(b, batters) });
      const p = cp[country];
      if (p.length) pit.push({ country, n: p.length, ERA: mean(p.map(x => x.ERA)), FIP: mean(p.map(x => x.FIP)),
        "K/9": mean(p.map(x => x["K/9"])), "BB/9": mean(p.map(x => x["BB/9"])), pit_score: pitchingScore(p, pitching) });
    }
    return { full, bat: stableSortBy(bat, r => -r.bat_score), pit: stableSortBy(pit, r => -r.pit_score), cb, cp };
  }
  function stableSortBy(xs, key) {
    return xs.map((x, i) => [key(x), i, x]).sort((a, b) => (a[0] - b[0]) || (a[1] - b[1])).map(z => z[2]);
  }

  /* Tab 4 'Build': default player of each slot (the app's rule). names = team's batters by wRC+. */
  const POSITIONS = ["C", "1B", "2B", "SS", "3B", "LF", "CF", "RF", "DH"];
  const POS_ORDER = ["DH", "1B", "RF", "LF", "CF", "3B", "2B", "SS", "C"];
  function lineupDefaults(names, hardcoded) {
    const out = {};
    POSITIONS.forEach((pos, i) => {
      const h = hardcoded ? hardcoded[pos] : undefined;
      if (h && names.includes(h)) out[pos] = h;
      else {
        const idx = POS_ORDER.includes(pos) ? POS_ORDER.indexOf(pos) : i;
        out[pos] = idx < names.length ? names[idx] : names[0];
      }
    });
    return out;
  }

  /* Tab 1: DataFrame.nlargest / nsmallest (NaN dropped, ties keep first) then sorted for the chart. */
  function topN(items, key, n, smallest) {
    const valid = items.map((x, i) => [x, i]).filter(([x]) => ok(x[key]));
    valid.sort((a, b) => (smallest ? a[0][key] - b[0][key] : b[0][key] - a[0][key]) || (a[1] - b[1]));
    return valid.slice(0, n).map(z => z[0]);
  }

  /* Python str.format for the app's templates: {name}, {name:+.2f}, {name:.1f}. */
  function fmt(tpl, vars) {
    return tpl.replace(/\{(\w+)(?::([+]?)\.(\d+)f)?\}/g, (m, k, plus, d) => {
      const v = vars[k];
      if (d === undefined) return String(v);
      const s = Number(v).toFixed(Number(d));
      return plus && v >= 0 ? "+" + s : s;
    });
  }
  const pyTitle = s => s.replace(/_/g, " ").replace(/\w\S*/g, w => w[0].toUpperCase() + w.slice(1).toLowerCase());

  const api = { rows, mean, minmax, battingScore, pitchingScore, normalizeName, afterFirstSpace, pySort,
    wbcTables, lineupDefaults, topN, fmt, pyTitle, POSITIONS, POS_ORDER, stableSortBy };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BTCalc = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
