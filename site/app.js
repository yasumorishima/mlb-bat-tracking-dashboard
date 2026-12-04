/* MLB Bat Tracking Dashboard — static site (GitHub Pages).
 * Port of streamlit_app.py: same five tabs, filters, texts (bat_core.T) and numbers.
 * Data: data/common.json + data/<season>.json, built by site_build/build.py from the same
 * sources and functions as the app; selection-dependent parts are composed by site/calc.js. */
"use strict";

const C = window.BTCalc;
const BLUE = "#1f4e79", RED = "#c0392b", AVG = "#e67e22";
const PALETTE = ["#1f77b4", "#aec7e8", "#ff7f0e", "#ffbb78", "#2ca02c", "#98df8a", "#d62728", "#ff9896",
  "#9467bd", "#c5b0d5", "#8c564b", "#c49c94", "#e377c2", "#f7b6d2", "#7f7f7f", "#c7c7c7", "#bcbd22", "#dbdb8d",
  "#17becf", "#9edae5"]; // matplotlib tab20, the app's PALETTE
const MONTHS = { 4: "Apr", 5: "May", 6: "Jun", 7: "Jul", 8: "Aug", 9: "Sep", 10: "Oct" };
const BAT_KEYS = ["avg_bat_speed", "attack_angle", "ideal_attack_angle_rate", "swing_tilt"];
const P_KEYS = ["ERA", "FIP", "K/9", "BB/9"];
const LOWER_BETTER = { ERA: true, FIP: true, "K/9": false, "BB/9": true };
const CMP_LABELS = { avg_bat_speed: "Avg Bat Speed (mph)", attack_angle: "Attack Angle (°)",
  ideal_attack_angle_rate: "Ideal AA%", swing_tilt: "Swing Tilt (°)" };

// Site-only texts (the rest is bat_core.T, shipped in common.json).
const SITE = {
  en: {
    loading: "Loading…", failed: "Could not load the data.", reset: "🔄 Reset",
    built: d => `Data built ${d} (UTC) from Baseball Savant and the MLB Stats API; refreshed weekly.`,
    monthly_caption: n => `Month-by-month bat speed, ${n} player-months. Select players to overlay.`,
    footer: "Data: <a href='https://baseballsavant.mlb.com/'>Baseball Savant</a> (Hawk-Eye bat tracking, MLB Advanced Media) via <a href='https://github.com/yasumorishima/savant-extras'>savant-extras</a>; teams, wRC+ and pitching stats from the <a href='https://statsapi.mlb.com/'>MLB Stats API</a> (Data © MLB Advanced Media, <a href='http://gdx.mlb.com/components/copyright.txt'>terms</a>). Not affiliated with MLB. Code MIT — <a href='https://github.com/yasumorishima/mlb-bat-tracking-dashboard'>GitHub</a>",
    guide: `**MLB Bat Tracking Dashboard** visualizes swing metrics captured by Hawk-Eye (2024–), powered by [savant-extras](https://github.com/yasumorishima/savant-extras).

**🚀 Getting started**
1. Choose **Season**, **Player type** (batter / pitcher) and optional filters at the top
2. Switch between tabs to explore — every number is precomputed, nothing to load

**📊 Tabs**
| Tab | Description |
|---|---|
| 🏆 Leaderboard | Top-N ranking bar chart for any metric |
| 👤 Player Comparison | Radar chart + bar charts comparing up to 6 players |
| 🌍 WBC Country Strength | Batting & pitching strength scores for the WBC 2026 nations |
| ⚾ Team Lineup Builder | Compare all teams, or build a 9-man lineup |
| 📅 Monthly Trend | Month-by-month bat speed trend for selected players |`,
    batting_metrics: "**Batting metrics**", pitching_metrics: "**Pitching metrics**",
    remove: "remove", no_match: "No match",
  },
  ja: {
    loading: "読み込み中…", failed: "データを読み込めませんでした。", reset: "🔄 リセット",
    built: d => `データ作成 ${d}（UTC）。Baseball Savant と MLB Stats API から毎週更新しています。`,
    monthly_caption: n => `月ごとのバットスピード（選手×月 ${n} 件）。重ねて表示する選手を選んでください。`,
    footer: "データ: <a href='https://baseballsavant.mlb.com/'>Baseball Savant</a>（Hawk-Eye のバットトラッキング、MLB Advanced Media）を <a href='https://github.com/yasumorishima/savant-extras'>savant-extras</a> で取得。チーム・wRC+・投手成績は <a href='https://statsapi.mlb.com/'>MLB Stats API</a>（Data © MLB Advanced Media, <a href='http://gdx.mlb.com/components/copyright.txt'>terms</a>）。MLB とは関係ありません。コード MIT — <a href='https://github.com/yasumorishima/mlb-bat-tracking-dashboard'>GitHub</a>",
    guide: `**MLB Bat Tracking Dashboard** は、Hawk-Eye で計測したスイング指標（2024年〜）を可視化するページです。データは [savant-extras](https://github.com/yasumorishima/savant-extras) 経由で Baseball Savant から取得しています。

**🚀 使い方**
1. 上の欄で **シーズン**・**選手タイプ**（batter = 打者 / pitcher = 投手）・フィルタを選ぶ
2. タブを切り替えて分析・比較（数字はすべて事前に計算済みで、読み込み待ちはありません）

**📊 タブ一覧**
| タブ | 内容 |
|---|---|
| 🏆 リーダーボード | 任意の指標で Top-N ランキングを棒グラフ表示 |
| 👤 選手比較 | 最大6選手をレーダーチャート・棒グラフで比較 |
| 🌍 WBC国別戦力 | WBC 2026 参加国の打撃・投球スコアを比較 |
| ⚾ チームラインナップ | 全チーム比較、または9人のラインナップを組む |
| 📅 月次トレンド | 選手ごとの月別バットスピード推移を表示 |`,
    batting_metrics: "**打撃指標**", pitching_metrics: "**投球指標**",
    remove: "外す", no_match: "該当なし",
  },
};

let COMMON = null;
const SEASONS = {};
const S = { // page state
  lang: (() => { try { const v = localStorage.getItem("bt_lang"); if (v) return v; } catch (e) { /* ignore */ }
    return (navigator.language || "").startsWith("ja") ? "ja" : "en"; })(),
  year: 2026, ptype: "batter", side: "all", wbc: "all", team: "all", tab: 0,
  lbMetric: "avg_bat_speed", lbTop: null, pMetric: "BB/9", pTop: null,
  cmpSel: [], pCmpSel: [],
  wbcMode: "auto", wbcCountry: null, wbcLineup: null, wbcRadar: null,
  teamView: "compare", teamSel: null, slots: null, cmpMetric: "avg_bat_speed", teamRadar: null,
  monthSel: null,
};
const t = () => COMMON.T[S.lang];
const st = () => SITE[S.lang];
const $ = (sel, el = document) => el.querySelector(sel);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const f = (v, d) => (v === null || v === undefined || Number.isNaN(v) ? "—" : Number(v).toFixed(d));

// ── Tiny Markdown (the app's texts: **bold**, [links](), numbered lists, tables, ### headings) ──
function md(src) {
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "<a href='$2' target='_blank' rel='noopener'>$1</a>");
  const out = []; const lines = src.split("\n"); let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (l.startsWith("|")) {
      const tbl = [];
      while (i < lines.length && lines[i].startsWith("|")) { tbl.push(lines[i]); i++; }
      const cells = r => r.split("|").slice(1, -1).map(c => c.trim());
      const body = tbl.slice(2).map(r => "<tr>" + cells(r).map(c => `<td>${inline(c)}</td>`).join("") + "</tr>").join("");
      out.push(`<div class="tw"><table><thead><tr>${cells(tbl[0]).map(c => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>`);
      continue;
    }
    if (/^\d+\. /.test(l)) {
      const items = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) { items.push(lines[i].replace(/^\d+\. /, "")); i++; }
      out.push("<ol>" + items.map(x => `<li>${inline(x)}</li>`).join("") + "</ol>");
      continue;
    }
    if (l.startsWith("### ")) out.push(`<h3>${inline(l.slice(4))}</h3>`);
    else if (l.trim()) out.push(`<p>${inline(l)}</p>`);
    i++;
  }
  return out.join("");
}

// ── Charts (Plotly; the app's matplotlib charts) ─────────────────────────────
const PCFG = { displayModeBar: false, responsive: true };
const BASE = { margin: { l: 10, r: 20, t: 10, b: 40 }, paper_bgcolor: "#fff", plot_bgcolor: "#fff",
  font: { family: "system-ui, -apple-system, 'Segoe UI', 'Hiragino Sans', 'Noto Sans JP', sans-serif", size: 12, color: "#222" } };
function plot(el, data, layout) { Plotly.react(el, data, Object.assign({}, BASE, layout), PCFG); }

// Horizontal bar chart with a dashed average line (ax.barh + ax.axvline + bar_label).
function hbar(el, o) {
  const n = o.labels.length;
  const y = o.labels.map((_, i) => i);
  const data = [{ type: "bar", orientation: "h", x: o.values, y, marker: { color: o.colors },
    text: o.text, textposition: "outside", cliponaxis: false, hoverinfo: "text",
    hovertext: o.labels.map((l, i) => `${l}: ${o.text ? o.text[i] : o.values[i]}`), showlegend: false }];
  if (o.avg !== undefined) data.push({ type: "scatter", mode: "lines", x: [o.avg, o.avg], y: [-0.6, n - 0.4],
    line: { color: AVG, dash: "dash", width: 2 }, name: o.avgLabel, hoverinfo: "name" });
  plot(el, data, {
    height: Math.max(o.minH || 220, n * (o.rowH || 22) + 90),
    margin: { l: 10, r: 40, t: o.avg !== undefined ? 36 : 10, b: 44 },
    xaxis: { range: o.xrange, title: { text: o.xlabel || "" }, gridcolor: "#e5e5e5", zeroline: false },
    yaxis: { tickvals: y, ticktext: o.labels, automargin: true, range: [-0.6, n - 0.4] },
    legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" },
  });
}
function radar(el, o) {
  const th = o.theta.concat([o.theta[0]]);
  const data = o.series.map(s => ({ type: "scatterpolar", r: s.r.concat([s.r[0]]), theta: th, name: s.name,
    mode: "lines", line: { color: s.color, width: 2 }, fill: "toself", fillcolor: hexA(s.color, 0.08),
    hovertemplate: "%{theta}: %{r:.2f}<extra>" + esc(s.name) + "</extra>" }));
  plot(el, data, { height: 420, margin: { l: 40, r: 40, t: 20, b: 20 },
    polar: { radialaxis: { showticklabels: false, ticks: "" } },
    legend: { orientation: "h", x: 0, y: -0.05, yanchor: "top" } });
}
function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
function scatterLabeled(el, o) {
  const mx = C.mean(o.x), my = C.mean(o.y);
  plot(el, [{ type: "scatter", mode: "markers+text", x: o.x, y: o.y, text: o.text, textposition: "top right",
    textfont: { size: 10 }, marker: { size: 12, color: BLUE, opacity: 0.8 }, cliponaxis: false,
    hovertemplate: "%{text}: %{x:.1f}, %{y:.1f}<extra></extra>" }], {
    height: 440, margin: { l: 50, r: 30, t: 10, b: 50 }, showlegend: false,
    xaxis: { title: { text: o.xlabel }, gridcolor: "#eee", zeroline: false },
    yaxis: { title: { text: o.ylabel }, gridcolor: "#eee", zeroline: false },
    shapes: [{ type: "line", xref: "x", yref: "paper", x0: mx, x1: mx, y0: 0, y1: 1, line: { color: "gray", dash: "dash", width: 1 }, opacity: 0.5 },
      { type: "line", xref: "paper", yref: "y", x0: 0, x1: 1, y0: my, y1: my, line: { color: "gray", dash: "dash", width: 1 }, opacity: 0.5 }],
  });
}
// One small vertical bar chart per metric (the app's 1×4 subplots).
function vbars(el, o) {
  const x = o.labels.map((_, i) => i);
  const valid = o.values.filter(v => v !== null && !Number.isNaN(v));
  let range;
  if (valid.length) { const mn = Math.min(...valid), mx = Math.max(...valid), pad = (mx - mn) * 0.2 + o.padAdd; range = [mn - pad * 0.3, mx + pad]; }
  plot(el, [{ type: "bar", x, y: o.values, marker: { color: o.colors }, text: o.values.map(v => f(v, o.dec)),
    textposition: "outside", cliponaxis: false, hovertext: o.full, hoverinfo: "text+y", showlegend: false },
  { type: "scatter", mode: "lines", x: [-0.5, o.labels.length - 0.5], y: [o.avg, o.avg], line: { color: AVG, dash: "dash", width: 2 },
    name: `avg ${f(o.avg, o.dec)}`, hoverinfo: "name" }], {
    height: 300, margin: { l: 40, r: 10, t: 30, b: 70 },
    xaxis: { tickvals: x, ticktext: o.labels, tickangle: -30 }, yaxis: { range, gridcolor: "#e5e5e5" },
    legend: { orientation: "h", x: 0, y: 1.0, yanchor: "bottom", font: { size: 10 } },
  });
}

// ── Small UI pieces ──────────────────────────────────────────────────────────
function h(tag, attrs, html) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (k === "class") e.className = v; else e.setAttribute(k, v); }
  if (html !== undefined) e.innerHTML = html;
  return e;
}
function selectBox(label, options, value, onChange, fmtOpt) {
  const w = h("label", { class: "fld" }, `<span>${label}</span>`);
  const s = h("select");
  options.forEach(o => { const op = h("option"); op.value = String(o); op.textContent = fmtOpt ? fmtOpt(o) : o; if (String(o) === String(value)) op.selected = true; s.appendChild(op); });
  s.addEventListener("change", () => onChange(options.find(o => String(o) === s.value)));
  w.appendChild(s);
  return w;
}
function radio(label, options, value, onChange) {
  const w = h("div", { class: "fld" }, `<span>${label}</span>`);
  const seg = h("div", { class: "seg", role: "radiogroup" });
  options.forEach(([v, lab]) => {
    const b = h("button", { type: "button", class: v === value ? "on" : "", role: "radio", "aria-checked": String(v === value) }, esc(lab));
    b.addEventListener("click", () => onChange(v));
    seg.appendChild(b);
  });
  w.appendChild(seg);
  return w;
}
function slider(label, min, max, step, value, onChange) {
  const w = h("label", { class: "fld slider" }, `<span>${label}: <b>${value}</b></span>`);
  const r = h("input", { type: "range", min, max, step, value });
  r.addEventListener("input", () => { w.querySelector("b").textContent = r.value; });
  r.addEventListener("change", () => onChange(Number(r.value)));
  w.appendChild(r);
  return w;
}
// Multiselect with type-to-search (st.multiselect, max_selections).
function multiSelect(label, options, selected, max, onChange, opts = {}) {
  const fmtOpt = opts.format || (x => x);
  const w = h("div", { class: "fld ms" }, `<span>${label}</span>`);
  const box = h("div", { class: "msbox" });
  selected.forEach((v, i) => {
    const chip = h("span", { class: "chip" }, `${opts.dots ? `<i style="background:${PALETTE[i]}"></i>` : ""}${esc(fmtOpt(v))} `);
    const x = h("button", { type: "button", "aria-label": `${st().remove} ${fmtOpt(v)}` }, "×");
    x.addEventListener("click", () => onChange(selected.filter(s => s !== v)));
    chip.appendChild(x); box.appendChild(chip);
  });
  const inp = h("input", { type: "text", placeholder: selected.length >= max ? "" : (opts.placeholder || ""), autocomplete: "off" });
  if (selected.length >= max) inp.disabled = true;
  box.appendChild(inp);
  w.appendChild(box);
  const list = h("div", { class: "mslist", hidden: "" });
  w.appendChild(list);
  const show = () => {
    const q = inp.value.trim().toLowerCase();
    const avail = options.filter(o => !selected.includes(o) && fmtOpt(o).toLowerCase().includes(q)).slice(0, 40);
    list.innerHTML = "";
    if (!avail.length) list.appendChild(h("div", { class: "muted it" }, esc(st().no_match)));
    avail.forEach(o => {
      const it = h("div", { class: "it", role: "option" }, esc(fmtOpt(o)));
      it.addEventListener("mousedown", e => { e.preventDefault(); onChange(selected.concat([o]).slice(0, max)); });
      list.appendChild(it);
    });
    list.hidden = false;
  };
  inp.addEventListener("focus", show);
  inp.addEventListener("input", show);
  inp.addEventListener("blur", () => { list.hidden = true; });
  inp.addEventListener("keydown", e => { if (e.key === "Enter") { const first = list.querySelector(".it[role=option]"); if (first) first.dispatchEvent(new MouseEvent("mousedown")); } });
  return w;
}
function metrics(items) { // st.metric row: [label, value, delta?]
  const w = h("div", { class: "metrics" });
  items.forEach(([l, v, d]) => w.appendChild(h("div", { class: "metric" },
    `<div class="ml">${esc(l)}</div><div class="mv">${esc(v)}</div>${d !== undefined ? `<div class="md ${String(d).trim().startsWith("-") || String(d).includes(" -") ? "neg" : "pos"}">${esc(d)}</div>` : ""}`)));
  return w;
}
function details(title, html, open) { const d = h("details", open ? { open: "" } : {}); d.appendChild(h("summary", {}, md(title).replace(/^<p>|<\/p>$/g, ""))); d.appendChild(h("div", { class: "dbody" }, html)); return d; }
function glossary(keys) { return details(t().glossary_title, keys.map(k => md(k.startsWith("**") ? k : t()[k])).join("")); }
function caption(text) { return h("div", { class: "caption" }, md(text)); }
function chartBox(title) { const w = h("div", { class: "chart" }); if (title) w.appendChild(h("h4", {}, esc(title))); const p = h("div", { class: "plot" }); w.appendChild(p); return [w, p]; }
function table(headers, rowsHtml, cls) {
  return h("div", { class: "tw" }, `<table class="${cls || ""}"><thead><tr>${headers.map(x => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${rowsHtml.map(r => `<tr>${r.map((c, i) => `<td${i ? "" : " class='l'"}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
}
const info = (cls, text) => h("div", { class: `alert ${cls}` }, md(text));

// ── Data for the current selection (the app's "Apply filters") ───────────────
function season() { return SEASONS[S.year]; }
function views() {
  const d = season();
  if (!d._rows) {
    d._rows = {
      batters: C.rows(d.batters), pitching: C.rows(d.pitching), pswing: C.rows(d.pitcher_swings),
      monthly: C.rows(d.monthly), roster: C.rows(d.roster),
    };
    const byId = new Map(d._rows.batters.map(b => [b.id, b]));
    d._rows.rosterFull = d._rows.roster.map(r => Object.assign({}, byId.get(r.id), { Team: r.Team, "wRC+": r["wRC+"] }));
  }
  const R = d._rows;
  const roster = S.wbc === "all" ? null : new Set(COMMON.wbc_rosters[S.wbc]);
  const dfRaw = S.ptype === "batter" ? R.batters : R.pswing;
  let df = dfRaw;
  if (S.side !== "all") df = df.filter(x => x.side === S.side);
  if (roster) df = df.filter(x => roster.has(x.name));
  if (S.team !== "all") df = df.filter(x => x.team === S.team);
  return { d, R, dfRaw, df, roster };
}

// ── Page ─────────────────────────────────────────────────────────────────────
async function loadSeason(y) {
  if (!SEASONS[y]) {
    const r = await fetch(`data/${y}.json`);
    if (!r.ok) throw new Error(`${y}.json ${r.status}`);
    SEASONS[y] = await r.json();
  }
}
function renderControls() {
  const tt = t();
  $("#title").textContent = tt.sidebar_title;
  document.documentElement.lang = S.lang;
  document.querySelectorAll(".lang button").forEach(b => b.classList.toggle("on", b.dataset.lang === S.lang));
  const c = $("#controls"); c.innerHTML = "";
  c.appendChild(selectBox(tt.season, COMMON.years, S.year, async v => {
    S.year = v; $("#tab").innerHTML = `<p class="muted">${st().loading}</p>`;
    try { await loadSeason(v); } catch (e) { $("#tab").innerHTML = `<p class="alert err">${st().failed} ${esc(e.message)}</p>`; return; }
    if (!season().teams_filter.includes(S.team)) S.team = "all";
    S.slots = null; S.wbcLineup = null; render();
  }));
  c.appendChild(selectBox(tt.player_type, ["batter", "pitcher"], S.ptype, v => { S.ptype = v; render(); }));
  c.appendChild(selectBox(tt.handedness, ["all", "R", "L"], S.side, v => { S.side = v; render(); }, v => (v === "all" ? tt.hand_all : v)));
  c.appendChild(selectBox(tt.wbc_label, ["all"].concat(Object.keys(COMMON.wbc_rosters)), S.wbc, v => { S.wbc = v; S.monthSel = null; render(); }, v => (v === "all" ? tt.wbc_all : v)));
  c.appendChild(selectBox(tt.team_label, ["all"].concat(season().teams_filter), S.team, v => { S.team = v; render(); }, v => (v === "all" ? tt.team_all : v)));
  const rb = h("button", { type: "button", class: "b" }, esc(st().reset));
  rb.addEventListener("click", () => { const keep = { lang: S.lang, year: S.year, ptype: S.ptype }; resetState(); Object.assign(S, keep); render(); });
  const rw = h("div", { class: "fld" }, "<span>&nbsp;</span>"); rw.appendChild(rb); c.appendChild(rw);
  $("#caption").textContent = `${tt.data_caption} · ${st().built(season().built_at.replace("T", " ").replace("Z", ""))}`;
  $("#guide").innerHTML = "";
  $("#guide").appendChild(details(tt.guide_title.replace(/\s*←.*$/, ""), md(st().guide)));
  $("#footer").innerHTML = st().footer;
  const nav = $("#tabs"); nav.innerHTML = "";
  [1, 2, 3, 4, 5].forEach((k, i) => {
    const b = h("button", { type: "button", role: "tab", class: S.tab === i ? "on" : "", "aria-selected": String(S.tab === i) }, esc(tt[`tab${k}_name`]));
    b.addEventListener("click", () => { S.tab = i; render(); });
    nav.appendChild(b);
  });
}
const INIT = JSON.parse(JSON.stringify(S));
function resetState() { const lang = S.lang; Object.assign(S, JSON.parse(JSON.stringify(INIT))); S.lang = lang; }

function render() {
  renderControls();
  const v = views(), tt = t();
  const badges = [];
  if (S.side !== "all") badges.push(`✋ ${S.side}`);
  if (S.wbc !== "all") badges.push(`🌍 ${S.wbc}`);
  if (S.team !== "all") badges.push(`🏟️ ${S.team}`);
  $("#badge").innerHTML = badges.length ? md(`${tt.filter_label} ${badges.join(" · ")} — **${v.df.length} ${tt.players}**`) : "";
  $("#badge").className = badges.length ? "alert info" : "";
  const el = $("#tab"); el.innerHTML = "";
  [tabLeaderboard, tabCompare, tabWbc, tabTeams, tabMonthly][S.tab](el, v);
}

// ── Tab 1: Leaderboard ───────────────────────────────────────────────────────
function tabLeaderboard(el, v) {
  const tt = t();
  if (S.ptype === "pitcher") {
    el.appendChild(glossary(["term_era", "term_fip", "term_k9", "term_bb9"]));
    el.appendChild(caption(tt.pitcher_leaderboard_note));
    let dp = v.R.pitching;
    if (S.team !== "all") dp = dp.filter(p => p.Team === S.team);
    if (v.roster) dp = dp.filter(p => v.roster.has(p.name_lf));
    if (!dp.length) { el.appendChild(info("warn", tt.no_players)); return; }
    const m = S.pMetric, lib = LOWER_BETTER[m];
    el.appendChild(selectBox(tt.metric, P_KEYS, m, x => { S.pMetric = x; render(); }, x => COMMON.pitching_metrics[x]));
    const nMax = Math.min(50, dp.length);
    let n = nMax;
    if (nMax >= 5) {
      n = S.pTop === null ? Math.min(20, nMax) : Math.min(S.pTop, nMax);
      el.appendChild(slider(tt.top_n, 5, nMax, 5, n, x => { S.pTop = x; render(); }));
    }
    const top = C.topN(dp, m, n, lib).reverse(); // ascending for barh: best at the top
    const avg = C.mean(v.R.pitching.map(p => p[m]));
    const vals = top.map(p => p[m]);
    const mn = Math.min(...vals), mx = Math.max(...vals), pad = (mx - mn) * 0.15 + 0.1;
    const [w, p] = chartBox(`Top ${top.length} — ${COMMON.pitching_metrics[m]} (${S.year})`);
    el.appendChild(w);
    hbar(p, { labels: top.map(x => x.Name), values: vals, text: vals.map(x => f(x, 2)),
      colors: vals.map(x => ((lib ? x <= avg : x >= avg) ? RED : BLUE)), avg, avgLabel: `${tt.league_avg}: ${f(avg, 2)}`,
      xrange: [mn - pad * 0.3, mx + pad] });
    el.appendChild(caption(lib ? tt.color_pitcher_lower : tt.color_pitcher_higher));
    const best = top[top.length - 1];
    el.appendChild(metrics([[tt.filtered, String(dp.length)], [tt.league_avg, f(avg, 2)], ["#1", best.Name, f(best[m], 2)],
      [tt.filter_avg, f(C.mean(dp.map(x => x[m])), 2)]]));
    return;
  }
  if (!v.df.length) { el.appendChild(info("warn", tt.no_players)); return; }
  el.appendChild(glossary(["term_bat_speed", "term_attack_angle", "term_ideal_aa", "term_swing_tilt"]));
  const m = S.lbMetric;
  el.appendChild(selectBox(tt.metric, BAT_KEYS, m, x => { S.lbMetric = x; render(); }, x => COMMON.batting_metrics[x]));
  const nMax = Math.min(50, v.df.length);
  let n = nMax;
  if (nMax >= 5) {
    n = S.lbTop === null ? Math.min(20, nMax) : Math.min(S.lbTop, nMax);
    el.appendChild(slider(tt.top_n, 5, nMax, 5, n, x => { S.lbTop = x; render(); }));
  }
  const top = C.topN(v.df, m, n, false).reverse();
  const avg = C.mean(v.dfRaw.map(x => x[m]));
  const vals = top.map(x => x[m]);
  const mn = Math.min(...vals), mx = Math.max(...vals), pad = (mx - mn) * 0.15 + 0.5;
  let title = `Top ${top.length} — ${COMMON.batting_metrics[m]} (${S.year})`;
  if (S.wbc !== "all") title += `  [${C.afterFirstSpace(S.wbc)}]`;
  const [w, p] = chartBox(title);
  el.appendChild(w);
  hbar(p, { labels: top.map(x => x.name), values: vals, text: vals.map(x => f(x, 1)),
    colors: vals.map(x => (x >= avg ? RED : BLUE)), avg, avgLabel: `${tt.league_avg}: ${f(avg, 1)}`, xrange: [mn - pad * 0.3, mx + pad] });
  el.appendChild(caption(tt.color_vs_avg));
  if (m === "ideal_attack_angle_rate") el.appendChild(caption(tt.cap_ideal_aa));
  const best = top[top.length - 1];
  el.appendChild(metrics([[tt.filtered, String(v.df.length)], [tt.league_avg, f(avg, 2)], ["#1", best.name, f(best[m], 2)],
    [tt.filter_avg, f(C.mean(v.df.map(x => x[m])), 2)]]));
}

// ── Tab 2: Player Comparison ─────────────────────────────────────────────────
function tabCompare(el, v) {
  const tt = t();
  const pitcher = S.ptype === "pitcher";
  if (!pitcher && !v.df.length) { el.appendChild(info("warn", tt.no_players)); return; }
  el.appendChild(glossary(pitcher ? ["term_era", "term_fip", "term_k9", "term_bb9"] : ["term_bat_speed", "term_attack_angle", "term_ideal_aa", "term_swing_tilt"]));
  const all = pitcher ? v.R.pitching : v.dfRaw;          // normalisation and league average
  const pool = pitcher ? v.R.pitching : v.df;            // selectable players
  const key = pitcher ? "Name" : "name";
  const options = C.pySort(pool.map(x => x[key]));
  const selKey = pitcher ? "pCmpSel" : "cmpSel";
  S[selKey] = S[selKey].filter(x => options.includes(x));
  const sel = S[selKey];
  el.appendChild(multiSelect(tt.select_players, options, sel, 6, x => { S[selKey] = x; render(); }, { placeholder: tt.search_placeholder, dots: true }));
  if (!sel.length) { el.appendChild(info("warn", tt.select_one)); return; }
  const ms = pitcher ? P_KEYS : BAT_KEYS;
  const labels = ms.map(m => (pitcher ? COMMON.pitching_metrics : COMMON.batting_metrics)[m]);
  const inv = pitcher ? [true, true, false, true] : [false, false, false, false];
  const byName = new Map(); pool.forEach(x => { if (!byName.has(x[key])) byName.set(x[key], x); });
  const rng = ms.map(m => { const [mn, mx] = C.minmax(all.map(x => x[m])); return [mn, (mx - mn) || 1]; });
  const series = [];
  sel.forEach((name, i) => {
    const row = byName.get(name); if (!row) return;
    series.push({ name, color: PALETTE[i], r: ms.map((m, j) => { const z = (row[m] - rng[j][0]) / rng[j][1]; return inv[j] ? 1 - z : z; }) });
  });
  const [w, p] = chartBox(pitcher ? tt.radar_title_pitcher : tt.radar_title);
  el.appendChild(w);
  radar(p, { theta: labels.map(l => l.split(" ")[0]), series });
  el.appendChild(caption(pitcher ? tt.pitcher_compare_note : tt.cap_radar_note));
  el.appendChild(h("h4", { class: "sub" }, esc(`Metric Comparison  (${tt.bar_subtitle})`)));
  const grid = h("div", { class: "grid4" }); el.appendChild(grid);
  ms.forEach((m, j) => {
    const [cw, cp] = chartBox(labels[j]); grid.appendChild(cw);
    vbars(cp, { labels: sel.map(n => (pitcher ? n.split(" ").slice(-1)[0] : n.split(",")[0])), full: sel,
      values: sel.map(n => (byName.has(n) ? byName.get(n)[m] : NaN)), colors: sel.map((_, i) => PALETTE[i]),
      avg: C.mean(all.map(x => x[m])), dec: pitcher ? 2 : 1, padAdd: pitcher ? 0.1 : 0.5 });
  });
  el.appendChild(caption(tt.cap_bar_note));
}

// ── Tab 3: WBC Country Strength ──────────────────────────────────────────────
function tabWbc(el, v) {
  const tt = t(), d = v.d, R = v.R;
  el.appendChild(h("h2", {}, esc(tt.wbc_subheader)));
  el.appendChild(caption(tt.wbc_caption));
  el.appendChild(glossary([st().batting_metrics, "term_bat_speed", "term_attack_angle", "term_ideal_aa",
    st().pitching_metrics, "term_era", "term_fip", "term_k9", "term_bb9"]));
  el.appendChild(radio(tt.mode, [["auto", tt.auto_mode], ["manual", tt.manual_mode]], S.wbcMode, x => { S.wbcMode = x; render(); }));
  let W = { full: d.wbc.full, bat: d.wbc.bat, pit: d.wbc.pit };   // precomputed (site_build, bat_core)
  const rosters = COMMON.wbc_rosters;
  const base = C.wbcTables(R.batters, R.pitching, rosters, null); // per-country player lists for radars
  let cb = base.cb;
  if (S.wbcMode === "manual") {
    const countries = Object.keys(rosters).filter(c => base.cb[c].length);
    if (!countries.includes(S.wbcCountry)) { S.wbcCountry = countries[0]; S.wbcLineup = null; }
    el.appendChild(h("hr"));
    el.appendChild(selectBox(tt.select_country, countries, S.wbcCountry, x => { S.wbcCountry = x; S.wbcLineup = null; render(); }));
    const avail = C.pySort(base.cb[S.wbcCountry].map(x => x.name));
    if (S.wbcLineup === null) S.wbcLineup = avail.slice(0, Math.min(9, avail.length));
    S.wbcLineup = S.wbcLineup.filter(x => avail.includes(x));
    el.appendChild(multiSelect(C.fmt(tt.choose_batters, { country: S.wbcCountry }), avail, S.wbcLineup, 9, x => { S.wbcLineup = x; render(); }));
    if (S.wbcLineup.length) {
      el.appendChild(info("ok", C.fmt(tt.batters_selected, { country: S.wbcCountry, n: S.wbcLineup.length })));
      const m = C.wbcTables(R.batters, R.pitching, rosters, { [S.wbcCountry]: S.wbcLineup });
      W = m; cb = m.cb;
    }
  }
  const full = W.full;
  el.appendChild(details(tt.full_table, "", true));
  const det = el.lastChild.querySelector(".dbody");
  det.appendChild(table([tt.col_country, tt.col_batters, tt.col_pitchers, tt.col_bat_speed, tt.col_bat_score, tt.col_pit_score, tt.col_overall, tt.col_batter_names],
    full.map(r => [esc(r.country), r.n_batters, r.n_pitchers, f(r.avg_bat_speed, 1), f(r.batting_score, 1), f(r.pitching_score, 1), f(r.overall_score, 1), `<span class="names">${esc(r.batter_names)}</span>`])));
  det.appendChild(caption(tt.cap_wbc_overall));
  const both = full.filter(r => r.pitching_score !== null && r.batting_score !== null);
  if (both.length) {
    el.appendChild(h("div", { class: "mdh" }, md(tt.batting_pitching)));
    const [w, p] = chartBox(tt.graph_batting_vs_pitching); el.appendChild(w);
    scatterLabeled(p, { x: both.map(r => r.batting_score), y: both.map(r => r.pitching_score), text: both.map(r => C.afterFirstSpace(r.country)),
      xlabel: tt.graph_batting_score, ylabel: tt.graph_pitching_score });
    el.appendChild(caption(tt.cap_wbc_scatter));
  }
  el.appendChild(h("hr"));
  const ropts = full.map(r => r.country).filter(c => cb[c].length);
  let rsel = S.wbcRadar === null ? ropts.slice(0, Math.min(6, ropts.length)) : S.wbcRadar.filter(c => ropts.includes(c));
  el.appendChild(multiSelect(tt.filter_radar_countries, ropts, rsel, 8, x => { S.wbcRadar = x; render(); }, { dots: true }));
  if (rsel.length >= 2) {
    const g = h("div", { class: "grid2" }); el.appendChild(g);
    const bm = ["avg_bat_speed", "ideal_attack_angle_rate", "attack_angle"];
    const brng = bm.map(m => { const [mn, mx] = C.minmax(R.batters.map(x => x[m])); return [mn, (mx - mn) || 1]; });
    const [w1, p1] = chartBox(tt.radar_bat_title); g.appendChild(w1);
    radar(p1, { theta: ["Bat Speed", "Ideal AA%", "Attack Angle"], series: rsel.map((c, i) => ({ name: C.afterFirstSpace(c), color: PALETTE[i],
      r: bm.map((m, j) => (C.mean(cb[c].map(x => x[m])) - brng[j][0]) / brng[j][1]) })) });
    const pv = rsel.filter(c => base.cp[c].length);
    if (pv.length >= 2) {
      const prng = P_KEYS.map(m => { const [mn, mx] = C.minmax(R.pitching.map(x => x[m])); return [mn, (mx - mn) || 1]; });
      const [w2, p2] = chartBox(tt.radar_pit_title); g.appendChild(w2);
      radar(p2, { theta: P_KEYS, series: pv.map((c, i) => ({ name: C.afterFirstSpace(c), color: PALETTE[i],
        r: P_KEYS.map((m, j) => { const z = (C.mean(base.cp[c].map(x => x[m])) - prng[j][0]) / prng[j][1]; return LOWER_BETTER[m] ? 1 - z : z; }) })) });
    }
  }
  el.appendChild(details(tt.bat_table, ""));
  el.lastChild.querySelector(".dbody").appendChild(table([tt.col_country, tt.col_batters, tt.col_bat_speed, tt.graph_attack_angle, tt.graph_ideal_aa, tt.graph_swing_tilt, tt.col_bat_score],
    W.bat.map(r => [esc(r.country), r.n, f(r.avg_bat_speed, 2), f(r.attack_angle, 2), f(r.ideal_attack_angle_rate, 2), f(r.swing_tilt, 2), f(r.bat_score, 2)])));
  el.appendChild(details(tt.pitch_table, ""));
  const pb = el.lastChild.querySelector(".dbody");
  if (W.pit.length) pb.appendChild(table([tt.col_country, tt.col_pitchers, tt.col_era, tt.col_fip, tt.col_k9, tt.col_bb9, tt.col_pit_score],
    W.pit.map(r => [esc(r.country), r.n, f(r.ERA, 2), f(r.FIP, 2), f(r["K/9"], 2), f(r["BB/9"], 2), f(r.pit_score, 1)])));
  else pb.appendChild(info("info", tt.no_pitch_data));
}

// ── Tab 4: Team Lineup Builder ───────────────────────────────────────────────
function teamLabel(a) { const n = COMMON.team_names[a]; return n ? `${a} — ${n}` : a; }
function tabTeams(el, v) {
  const tt = t(), d = v.d, R = v.R;
  el.appendChild(h("h2", {}, esc(tt.lineup_subheader)));
  el.appendChild(caption(tt.lineup_caption));
  el.appendChild(glossary(["term_bat_speed", "term_attack_angle", "term_ideal_aa", "term_swing_tilt", "term_wrc"]));
  const allTeams = Object.keys(d.team_order).sort();
  el.appendChild(radio(tt.view_mode, [["compare", tt.compare_mode], ["build", tt.build_mode]], S.teamView, x => { S.teamView = x; render(); }));
  const ravg = d.roster_avg;
  if (S.teamView === "build") {
    if (!allTeams.includes(S.teamSel)) { S.teamSel = allTeams[0]; S.slots = null; }
    el.appendChild(selectBox(tt.select_team, allTeams, S.teamSel, x => { S.teamSel = x; S.slots = null; render(); }));
    const byId = new Map(R.rosterFull.map(r => [r.id, r]));
    const players = d.team_order[S.teamSel].map(id => byId.get(id));
    const names = players.map(p => p.name);
    if (!names.length) { el.appendChild(info("warn", tt.no_bat_data)); return; }
    el.appendChild(h("p", {}, `<b>${esc(C.fmt(tt.lineup_header, { team: S.teamSel, n: names.length }))}</b>`));
    el.appendChild(caption(tt.pos_caption));
    const hard = COMMON.lineups[COMMON.lineup_key[S.teamSel] || S.teamSel] || {};
    if (!S.slots) S.slots = C.lineupDefaults(names, hard);
    const g = h("div", { class: "grid3" }); el.appendChild(g);
    C.POSITIONS.forEach(pos => g.appendChild(selectBox(pos, names, S.slots[pos], x => { S.slots[pos] = x; render(); })));
    const chosen = new Set(Object.values(S.slots));
    const seen = new Set();
    const lineup = players.filter(p => chosen.has(p.name) && !seen.has(p.name) && seen.add(p.name));
    el.appendChild(h("hr"));
    const labs = ["Bat Speed", "Attack Angle", "Ideal AA%", "Swing Tilt"];
    el.appendChild(metrics(BAT_KEYS.map((m, j) => { const lv = C.mean(lineup.map(p => p[m])); return [labs[j], f(lv, 2), C.fmt(tt.vs_league, { delta: lv - ravg[m] })]; })));
    el.appendChild(h("h4", { class: "sub" }, esc(C.fmt(tt.graph_lineup_title, { team: S.teamSel }))));
    const grid = h("div", { class: "grid4" }); el.appendChild(grid);
    BAT_KEYS.forEach((m, j) => {
      const sorted = C.stableSortBy(lineup, p => p[m]);
      const vals = sorted.map(p => p[m]);
      const mn = Math.min(...vals), mx = Math.max(...vals), pad = (mx - mn) * 0.15 + 0.5;
      const [w, p] = chartBox(labs[j]); grid.appendChild(w);
      hbar(p, { labels: sorted.map(x => x.name), values: vals, text: vals.map(x => f(x, 1)), colors: vals.map(x => (x >= ravg[m] ? RED : BLUE)),
        avg: ravg[m], avgLabel: `${tt.league_avg} ${f(ravg[m], 1)}`, xrange: [mn - pad * 0.3, mx + pad], minH: 280 });
    });
    el.appendChild(caption(tt.color_vs_lineup));
    return;
  }
  el.appendChild(caption(tt.compare_caption));
  const m = S.cmpMetric;
  el.appendChild(selectBox(tt.cmp_metric, BAT_KEYS, m, x => { S.cmpMetric = x; render(); }, x => CMP_LABELS[x]));
  const ts = d.teams;
  const xl = { avg_bat_speed: tt.graph_avg_bat_speed, attack_angle: tt.graph_attack_angle, ideal_attack_angle_rate: tt.graph_ideal_aa, swing_tilt: tt.graph_swing_tilt };
  {
    const s = C.stableSortBy(ts, r => r.values[m]);
    const vals = s.map(r => r.values[m]), la = ravg[m];
    const mn = Math.min(...vals), mx = Math.max(...vals), pad = (mx - mn) * 0.15 + 0.5;
    const [w, p] = chartBox(C.fmt(tt.graph_all_teams_metric, { metric: C.pyTitle(m), year: S.year })); el.appendChild(w);
    hbar(p, { labels: s.map(r => r.team), values: vals, text: vals.map(x => f(x, 2)), colors: vals.map(x => (x >= la ? RED : BLUE)),
      avg: la, avgLabel: `${tt.league_avg}: ${f(la, 2)}`, xrange: [mn - pad * 0.3, mx + pad], xlabel: xl[m] });
    el.appendChild(caption(tt.color_vs_avg));
  }
  {
    const s = C.stableSortBy(ts, r => r.bat_score);
    const [w, p] = chartBox(C.fmt(tt.graph_all_teams_strength, { year: S.year })); el.appendChild(w);
    hbar(p, { labels: s.map(r => r.team), values: s.map(r => r.bat_score), text: s.map(r => f(r.bat_score, 1)),
      colors: s.map((_, i) => (i >= s.length - 5 ? RED : BLUE)), xlabel: tt.graph_composite_score });
    el.appendChild(caption(tt.color_top5 + "  ·  " + tt.cap_composite));
  }
  const ov = C.stableSortBy(ts.filter(r => r.pit_score !== null), r => r.overall_score);
  if (ov.length) {
    const [w, p] = chartBox(C.fmt(tt.graph_team_overall, { year: S.year })); el.appendChild(w);
    hbar(p, { labels: ov.map(r => r.team), values: ov.map(r => r.overall_score), text: ov.map(r => f(r.overall_score, 1)),
      colors: ov.map((_, i) => (i >= ov.length - 5 ? RED : BLUE)), xlabel: tt.graph_strength_score });
    el.appendChild(caption(tt.color_top5 + "  ·  " + tt.cap_wbc_overall));
    const [w2, p2] = chartBox(tt.graph_team_bp_scatter); el.appendChild(w2);
    scatterLabeled(p2, { x: ov.map(r => r.bat_score), y: ov.map(r => r.pit_score), text: ov.map(r => r.team), xlabel: tt.graph_batting_score, ylabel: tt.graph_pitching_score });
    el.appendChild(caption(tt.cap_wbc_scatter));
  }
  el.appendChild(h("hr"));
  const opts = ts.map(r => r.team);
  const rsel = S.teamRadar === null ? opts.slice(0, Math.min(6, opts.length)) : S.teamRadar.filter(x => opts.includes(x));
  el.appendChild(multiSelect(tt.filter_radar_teams, opts, rsel, 8, x => { S.teamRadar = x; render(); }, { format: teamLabel, dots: true }));
  if (rsel.length >= 2) {
    const g = h("div", { class: "grid2" }); el.appendChild(g);
    const bm = ["avg_bat_speed", "ideal_attack_angle_rate", "attack_angle", "swing_tilt"];
    const brng = bm.map(k => { const [mn, mx] = C.minmax(R.rosterFull.map(x => x[k])); return [mn, (mx - mn) || 1]; });
    const row = tm => ts.find(r => r.team === tm);
    const [w1, p1] = chartBox(tt.radar_bat_title); g.appendChild(w1);
    radar(p1, { theta: ["Bat Speed", "Ideal AA%", "Attack Angle", "Swing Tilt"], series: rsel.map((tm, i) => ({ name: teamLabel(tm), color: PALETTE[i],
      r: bm.map((k, j) => { const x = row(tm).values[k]; return x === null ? 0 : ((x || 0) - brng[j][0]) / brng[j][1]; }) })) });
    const prng = P_KEYS.map(k => { const [mn, mx] = C.minmax(R.pitching.map(x => x[k])); return [mn, (mx - mn) || 1]; });
    const pk = { ERA: "era", FIP: "fip", "K/9": "k9", "BB/9": "bb9" };
    const ps = [];
    rsel.forEach((tm, i) => { const r = row(tm); if (r.pit_score === null) return;
      ps.push({ name: teamLabel(tm), color: PALETTE[i], r: P_KEYS.map((k, j) => { const x = r[pk[k]] || prng[j][0]; const z = (x - prng[j][0]) / prng[j][1]; return LOWER_BETTER[k] ? 1 - z : z; }) }); });
    if (ps.length >= 2) { const [w2, p2] = chartBox(tt.radar_pit_title); g.appendChild(w2); radar(p2, { theta: P_KEYS, series: ps }); }
  }
  el.appendChild(details(tt.team_bat_table, ""));
  el.lastChild.querySelector(".dbody").appendChild(table([tt.col_team, tt.col_batters, tt.col_bat_speed, tt.graph_attack_angle, tt.graph_ideal_aa, tt.graph_swing_tilt, tt.col_bat_score],
    C.stableSortBy(ts, r => -r.bat_score).map(r => [r.team, r.n, f(r.values.avg_bat_speed, 2), f(r.values.attack_angle, 2), f(r.values.ideal_attack_angle_rate, 2), f(r.values.swing_tilt, 2), f(r.bat_score, 2)])));
  el.appendChild(details(tt.team_pitch_table, ""));
  el.lastChild.querySelector(".dbody").appendChild(table([tt.col_team, tt.col_pitchers, tt.col_era, tt.col_fip, tt.col_k9, tt.col_bb9, tt.col_pit_score],
    C.stableSortBy(ts.filter(r => r.pit_score !== null), r => -r.pit_score).map(r => [r.team, r.n_pitchers, f(r.era, 2), f(r.fip, 2), f(r.k9, 2), f(r.bb9, 2), f(r.pit_score, 1)])));
}

// ── Tab 5: Monthly Trend ─────────────────────────────────────────────────────
function tabMonthly(el, v) {
  const tt = t(), d = v.d, R = v.R;
  if (S.ptype === "pitcher") { el.appendChild(info("info", tt.tab5_pitcher_note)); return; }
  el.appendChild(caption(st().monthly_caption(R.monthly.length)));
  const names = new Set(R.monthly.map(x => x.name));
  const options = C.pySort([...names]);
  if (S.monthSel === null) S.monthSel = S.wbc !== "all" ? v.df.map(x => x.name).filter(n => names.has(n)).slice(0, 6) : [];
  S.monthSel = S.monthSel.filter(n => names.has(n));
  el.appendChild(multiSelect(tt.overlay_players, options, S.monthSel, 6, x => { S.monthSel = x; render(); }, { placeholder: tt.search_placeholder, dots: true }));
  const data = [{ type: "scatter", mode: "lines", x: d.monthly_avg.map(r => MONTHS[r[0]]), y: d.monthly_avg.map(r => r[1]),
    line: { color: AVG, dash: "dash", width: 2.5 }, name: tt.league_avg, hovertemplate: "%{x}: %{y:.2f}" }];
  S.monthSel.forEach((n, i) => {
    const rows = R.monthly.filter(x => x.name === n).sort((a, b) => a.month - b.month);
    data.push({ type: "scatter", mode: "lines+markers", x: rows.map(r => MONTHS[r.month]), y: rows.map(r => r.avg_bat_speed),
      name: n, line: { color: PALETTE[i], width: 2 }, marker: { size: 7 }, hovertemplate: "%{x}: %{y:.2f}" });
  });
  const [w, p] = chartBox(C.fmt(tt.graph_monthly_title, { year: S.year })); el.appendChild(w);
  plot(p, data, { height: 380, margin: { l: 50, r: 10, t: 10, b: 40 },
    xaxis: { type: "category", categoryorder: "array", categoryarray: Object.values(MONTHS) },
    yaxis: { title: { text: tt.graph_monthly_ylabel }, gridcolor: "#e5e5e5" },
    legend: { orientation: "h", x: 0, y: -0.12, yanchor: "top" } });
}

// ── Boot ─────────────────────────────────────────────────────────────────────
async function boot() {
  document.querySelectorAll(".lang button").forEach(b => b.addEventListener("click", () => {
    S.lang = b.dataset.lang; try { localStorage.setItem("bt_lang", S.lang); } catch (e) { /* ignore */ }
    render();
  }));
  try {
    const r = await fetch("data/common.json");
    if (!r.ok) throw new Error(`common.json ${r.status}`);
    COMMON = await r.json();
    S.year = COMMON.years[0]; INIT.year = S.year;
    await loadSeason(S.year);
  } catch (e) {
    $("#tab").innerHTML = `<p class="alert err">${SITE[S.lang].failed} ${esc(e.message)}</p>`;
    return;
  }
  render();
}
window.addEventListener("DOMContentLoaded", boot); // deferred scripts (Plotly, calc.js) have run by now
