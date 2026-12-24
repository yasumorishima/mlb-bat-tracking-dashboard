/* Pure calculations of the static site, shared by the page (site/app.js) and the Node check in
 * tests/site_calc_check.js. Season-only tables come precomputed from site_build/build.py (the
 * app's own Python functions, bat_core.py); this file only composes what depends on a selection
 * (players to compare, a manual WBC lineup, a team's 9 slots), with the same formulas as
 * bat_core.compute_batting_score / compute_pitching_score. */
(function (root) {
  "use strict";

  const BAT_SCORE_COLS = ["avg_bat_speed", "ideal_attack_angle_rate"];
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
  /* What a score is made of: the place of the mean on each measure, 0 = the lowest player, 100 = the highest (the score is their mean). */
  function parts(players, all, pit) {
    return (pit ? PIT_SCORE_COLS : BAT_SCORE_COLS.map(c => [c, false])).filter(([c]) => players.some(p => ok(p[c]))).map(([c, inv]) => {
      const [mn, mx] = minmax(all.map(p => p[c])), at = q => { const r = (mean(q.map(p => p[c])) - mn) / (mx - mn); return 100 * (inv ? 1 - r : r); };
      return { m: c, score: at(players), avg: at(all), value: mean(players.map(p => p[c])) };
    });
  }
  /* Players in five groups of the same size, from the lowest m to the highest, and how well each group hit (wRC+, 100 = average). */
  function fifths(players, m) {
    const s = players.filter(p => ok(p[m]) && ok(p["wRC+"])).sort((a, b) => a[m] - b[m] || a.id - b.id);
    return [0, 1, 2, 3, 4].map(i => { const g = s.slice(Math.round(s.length * i / 5), Math.round(s.length * (i + 1) / 5)); return { n: g.length, lo: g[0][m], hi: g[g.length - 1][m], v: mean(g.map(p => p["wRC+"])) }; });
  }
  // "Last, First" -> "First Last" (bat_core.normalize_name)
  function normalizeName(s) {
    const i = s.indexOf(", ");
    return i >= 0 ? `${s.slice(i + 2)} ${s.slice(0, i)}` : s;
  }

  /* WBC tables. `ids` = {country: {bat: [ids], pit: [ids]}} from site_build (bat_core.on_roster).
   * `override` = {country: [batter ids]} for a hand-picked line-up. */
  function wbcTables(batters, pitching, ids, override) {
    const cb = {}, cp = {};
    for (const [country, m] of Object.entries(ids)) {
      const bs = new Set((override && override[country] && override[country].length) ? override[country] : m.bat), ps = new Set(m.pit);
      cb[country] = batters.filter(b => bs.has(b.id));
      cp[country] = pitching.filter(p => ps.has(p.id));
    }
    let full = [];
    for (const country of Object.keys(ids)) {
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
    for (const country of Object.keys(ids)) {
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
    POSITIONS.forEach(pos => { const h = hardcoded ? hardcoded[pos] : undefined; if (h && names.includes(h)) out[pos] = h; });
    const free = names.filter(n => !Object.values(out).includes(n)); // best wRC+ first, nobody twice
    POS_ORDER.forEach(pos => { if (!out[pos]) out[pos] = free.length ? free.shift() : names[0]; });
    return out;
  }

  /* Highest (or lowest) n of a metric; missing values dropped, ties keep the input order. */
  function topN(items, key, n, smallest) {
    const valid = items.map((x, i) => [x, i]).filter(([x]) => ok(x[key]));
    valid.sort((a, b) => (smallest ? a[0][key] - b[0][key] : b[0][key] - a[0][key]) || (a[1] - b[1]));
    return valid.slice(0, n).map(z => z[0]);
  }
  /* Place of one player in a pool: rank 1 = highest (lowest when `smallest`); ties share a rank.
   * A player outside the pool (too few swings) is counted on top of it. */
  function standing(pool, player, key, smallest) {
    const v = player[key];
    if (!ok(v)) return null;
    const xs = pool.filter(p => ok(p[key]));
    const better = xs.filter(p => (smallest ? p[key] < v : p[key] > v)).length;
    return { rank: better + 1, of: xs.length + (xs.some(p => p.id === player.id) ? 0 : 1) };
  }
  /* A country is ranked only with enough MLB players; the others are listed apart. */
  const MIN_WBC = { bat: 5, pit: 3 };
  const enough = r => r.n_batters >= MIN_WBC.bat && r.n_pitchers >= MIN_WBC.pit;

  /* Chart scale: [lo, hi] around the values and the reference (average), with clean ticks inside. */
  function scale(values, ref, nTicks) {
    const xs = values.concat(ok(ref) ? [ref] : []).filter(ok);
    if (!xs.length) return { lo: 0, hi: 1, ticks: [0, 1], step: 1 };
    let [mn, mx] = minmax(xs);
    if (mn === mx) { mn -= 1; mx += 1; }
    const raw = (mx - mn) / (nTicks || 5), p = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 5, 10].map(m => m * p).find(s => s >= raw);
    const pad = (mx - mn) * 0.04, lo = mn - pad, hi = mx + pad, ticks = [];
    for (let k = Math.ceil(lo / step); k * step <= hi; k++) ticks.push(Number((k * step).toPrecision(12)));
    return { lo, hi, ticks, step };
  }

  /* Search text without accents. */
  const fold = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  const api = { rows, ok, parts, fifths, mean, minmax, battingScore, pitchingScore, normalizeName, wbcTables, lineupDefaults, topN, standing,
    MIN_WBC, enough, scale, fold, POSITIONS, POS_ORDER, stableSortBy };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BTCalc = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
