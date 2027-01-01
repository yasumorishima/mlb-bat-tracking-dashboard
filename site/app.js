/* MLB bat tracking — static site (GitHub Pages). Data: data/common.json + data/<season>.json, built by
 * site_build/build.py. calc.js = numbers, charts.js = drawing, text.js = texts, this file = the pages.
 * The address (#rank?y=2026&m=…) holds what is on screen, so a view can be shared and Back works. */
"use strict";
const C = BTCalc, G = BTCharts, { TX, TEAM_JA, COUNTRY_JA, PLAYER_JA } = BTText, esc = G.esc;
const COLORS = ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181", "#9085e9"], AVG = "#aeb7c6", FOUR = ["avg_bat_speed", "attack_angle", "ideal_attack_angle_rate", "swing_tilt"]; // fixed order (palette validated on the dark surface)
const VIEWS = ["speed", "angle", "tilt", "place"], KMH = 1.609344;
const BAT = ["avg_bat_speed", "ideal_attack_angle_rate", "attack_angle", "swing_tilt"], PIT = ["ERA", "FIP", "K/9", "BB/9"];
const NEUTRAL = new Set(["attack_angle", "swing_tilt"]), LOW_GOOD = new Set(["ERA", "FIP", "BB/9"]);
const MIN = { bat: [50, 200, 400, 800], pit: [20, 50, 100, 162] }, ALL = 999, SHOW = [10, 20, 50, ALL];
const PAGES = ["compare", "rank", "team", "wbc"];
const FIRST = { bat: [660271, 592450], pit: [808967, 694973, 669373] }; // Ohtani, Judge / Yamamoto, Skenes, Skubal
const DEF = { page: "compare", v3: "speed", av: 1, y: null, k: "bat", m: "avg_bat_speed", o: "0", hand: "", t: "", c: "", minb: 200, minp: 50, n: 20, f: "", b: "", p: "", v: "all", tm: "", ls: "", w: "" };
let S = Object.assign({}, DEF), COMMON = null, lang = "ja", hideTip = () => {};
const SEASONS = {};
try { lang = localStorage.getItem("bt_lang") || "ja"; } catch (e) { /* storage blocked */ }
if (!TX[lang]) lang = "en";
const t = () => TX[lang], ja = () => lang === "ja";
const $ = (s, el = document) => el.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

// ── Values and names ─────────────────────────────────────────────────────────
const DEC = { ERA: 2, FIP: 2, "K/9": 1, "BB/9": 1 };
const shown = (m, v) => (m === "avg_bat_speed" && ja() && C.ok(v) ? v * KMH : v); // Japanese readers get km/h
function num(m, v, unit) { // a value as shown
  if (!C.ok(v)) return t().dash;
  const s = m === "ideal_attack_angle_rate" ? (v * 100).toFixed(1) : shown(m, v).toFixed(DEC[m] === undefined ? 1 : DEC[m]);
  if (m === "avg_bat_speed" && unit && ja()) return `時速${s} km`;
  return s + (unit ? t().m[m].u : t().m[m].u === "%" || t().m[m].u === "°" ? t().m[m].u : "");
}
/* the difference of the two numbers as they are shown, so that the subtraction works on the page */
function gapOf(m, a, b) {
  const d = parseFloat(num(m, a)) - parseFloat(num(m, b));
  return diff(m, m === "ideal_attack_angle_rate" ? d / 100 : m === "avg_bat_speed" && ja() ? d / KMH : d);
}
function diff(m, d) { // signed difference; 0 after rounding has no sign
  const s = num(m, Math.abs(d), true).replaceAll("%", ja() ? "ポイント" : " points"), zero = !/[1-9]/.test(s);
  return `${zero ? "±" : d > 0 ? "+" : "−"}${s.replace(" ", "\u00a0")}`;
}
const pname = p => (ja() && PLAYER_JA[p.id]) || (p.Name || C.normalizeName(p.name));
const tname = a => (a === "—" || !a ? "" : ja() ? TEAM_JA[a] || a : nick(COMMON.team_names[a] || a));
const nick = n => /(White Sox|Red Sox|Blue Jays|\S+)$/.exec(n)[0];
const cparts = c => { const i = c.indexOf(" "); return [c.slice(0, i), c.slice(i + 1)]; };
const cname = c => { const [fl, n] = cparts(c); return `${fl} ${ja() ? COUNTRY_JA[n] || n : n}`; };
const cplain = c => { const n = cparts(c)[1]; return ja() ? COUNTRY_JA[n] || n : n; };

// ── Data of the season ───────────────────────────────────────────────────────
function D() {
  const d = SEASONS[S.y];
  if (!d.bat) {
    d.bat = C.rows(d.batters);
    d.pit = C.rows(d.pitching).map(p => Object.assign(p, { team: p.Team }));
    const byId = new Map(d.bat.map(b => [b.id, b]));
    d.byId = byId;
    d.full = C.rows(d.roster).map(r => Object.assign({}, byId.get(r.id), { Team: r.Team, "wRC+": r["wRC+"] }));
    d.month = C.rows(d.monthly);
  }
  return d;
}
const kind = () => (S.k === "pit" ? { pit: true, all: D().pit, ms: PIT, amt: "IP", min: S.minp } : { pit: false, all: D().bat, ms: BAT, amt: "competitive_swings", min: S.minb });
const pool = K => K.all.filter(p => p[K.amt] >= K.min - 1e-9); // the players the average and the places are counted on
const amount = (K, p) => (K.pit ? t().ip(`${Math.floor(p.IP + 1e-6)}${["", "⅓", "⅔"][Math.round((p.IP % 1) * 3) % 3]}`) : t().swings(p.competitive_swings));

// ── State in the address ─────────────────────────────────────────────────────
function toHash(s = S) {
  const q = Object.keys(DEF).filter(k => k !== "page" && String(s[k]) !== String(k === "y" ? COMMON.years[0] : DEF[k])).map(k => `${k}=${encodeURIComponent(s[k])}`).join("&");
  return `#${s.page}${q ? `?${q}` : ""}`;
}
function fromHash() {
  const [pg, q] = location.hash.slice(1).split("?"), s = Object.assign({}, DEF, { y: COMMON.years[0] });
  if (PAGES.includes(pg)) s.page = pg;
  new URLSearchParams(q || "").forEach((v, k) => { if (Object.hasOwn(DEF, k) && k !== "page") s[k] = typeof DEF[k] === "number" ? Number(v) : v; });
  s.y = COMMON.years.includes(Number(s.y)) ? Number(s.y) : COMMON.years[0];
  if (!["bat", "pit"].includes(s.k)) s.k = "bat";
  if (!(s.k === "pit" ? PIT : BAT).includes(s.m)) s.m = s.k === "pit" ? "ERA" : "avg_bat_speed";
  if (!MIN.bat.includes(s.minb)) s.minb = DEF.minb;
  if (!MIN.pit.includes(s.minp)) s.minp = DEF.minp;
  if (!SHOW.includes(s.n)) s.n = DEF.n;
  if (!["", "R", "L"].includes(s.hand)) s.hand = "";
  if (!Object.hasOwn(TEAM_JA, s.t)) s.t = "";
  if (!COMMON.countries.includes(s.c)) s.c = "";
  if (!["all", "build"].includes(s.v)) s.v = "all";
  if (!VIEWS.includes(s.v3)) s.v3 = "speed";
  return s;
}
async function go(patch, opt = {}) { // change something and redraw
  Object.assign(S, patch);
  const h = toHash();
  if (h !== location.hash) history[opt.replace ? "replaceState" : "pushState"](null, "", h);
  await show(opt);
}
async function load(y) {
  if (SEASONS[y]) return;
  const r = await fetch(`data/${y}.json`);
  if (!r.ok) throw new Error(`${y}.json ${r.status}`);
  SEASONS[y] = await r.json();
}
async function show(opt = {}) {
  const y = S.y;
  chrome();
  if (!SEASONS[y]) {
    $("#page").innerHTML = `<p class="muted">${t().loading}</p>`;
    try { await load(y); } catch (e) { fail(); return; }
    if (S.y !== y) return; // another season was chosen meanwhile
  }
  draw(opt);
}
function fail() {
  const p = $("#page"); p.innerHTML = "";
  p.append(el("p", "alert", esc(t().failed)));
  const b = el("button", "plain", esc(t().retry)); b.type = "button"; b.onclick = () => location.reload(); p.append(b);
}
function chrome() { // header, tabs, footer
  document.documentElement.lang = lang;
  document.title = `${t().tabs[S.page]} | ${t().brand}`;
  $("#brand").textContent = t().brand;
  document.querySelectorAll(".lang button").forEach(b => { b.classList.toggle("on", b.dataset.lang === lang); b.hidden = b.dataset.lang === lang; }); // one button: the other language
  const nav = $("#tabs"); nav.innerHTML = "";
  PAGES.forEach(p => {
    const a = el("a", p === S.page ? "on" : "", esc(t().tabs[p])); a.href = `#${p}`;
    if (p === S.page) a.setAttribute("aria-current", "page");
    a.onclick = e => { e.preventDefault(); go({ page: p }); scrollTo(0, 0); };
    nav.append(a);
  });
  $("#footer").innerHTML = `<b>${esc(t().brand)}</b> ${esc(t().tag)}<br>${SEASONS[S.y] ? `${esc(t().built(SEASONS[S.y].built_at.slice(0, 10)))}<br>` : ""}${t().footer}`;
}
let resizers = [];
function draw(opt = {}) {
  hideTip();
  const keep = opt.focus, open = [...document.querySelectorAll("#page details[open][data-k]")].map(d => d.dataset.k), sameP = $("#page").dataset.p === S.page;
  if (!sameP) whoOpen = false;
  resizers = []; stop3d();
  chrome();
  const p = $("#page"); p.innerHTML = ""; p.dataset.p = S.page;
  ({ rank: pageRank, compare: pageCompare, team: pageTeam, wbc: pageWbc })[S.page](p);
  if (sameP) open.forEach(k => { const d = p.querySelector(`details[data-k="${CSS.escape(k)}"]`); if (d) d.open = true; });
  if (keep) { const f = p.querySelector(keep); if (f) f.focus({ preventScroll: true }); }
}
function chart(parent, fn) { // a chart that is drawn again when the width changes
  const d = el("div", "chart"); parent.append(d); let w = 0;
  const run = () => { if (d.clientWidth && d.clientWidth !== w) { w = d.clientWidth; fn(d); } };
  resizers.push(run); run(); return d;
}

// ── Pieces ───────────────────────────────────────────────────────────────────
let uid = 0;
function seg(label, opts, val, on, cls = "seg") {
  const w = el("div", cls); w.setAttribute("role", "group"); w.setAttribute("aria-label", label); const id = `s${label}`;
  opts.forEach(([v, lab]) => {
    const b = el("button", String(v) === String(val) ? "on" : "", esc(lab)); b.type = "button"; b.dataset.f = `${id}|${v}`;
    b.setAttribute("aria-pressed", String(String(v) === String(val)));
    b.onclick = () => on(v, { focus: `[data-f="${CSS.escape(b.dataset.f)}"]` }); w.append(b);
  });
  return w;
}
function sel(label, opts, val, on, bare) {
  const s = el("select"); s.id = `f${++uid}`; s.dataset.f = `sel|${label}`;
  opts.forEach(([v, lab]) => { const o = el("option", "", esc(lab)); o.value = v; o.selected = String(v) === String(val); s.append(o); });
  s.onchange = () => on(s.value, { focus: `[data-f="${CSS.escape(s.dataset.f)}"]` });
  if (bare) { s.setAttribute("aria-label", label); return s; }
  const w = el("label", "fld", `<span>${esc(label)}</span>`); w.append(s); return w;
}
const season = () => seg(t().season, COMMON.years.map(y => [y, ja() ? `${y}年` : y]), S.y, (y, o) => go({ y: Number(y) }, o));
const kinds = () => seg(t().kind, [["bat", t().batter], ["pit", t().pitcher]], S.k, (k, o) => go({ k, m: k === "pit" ? "ERA" : "avg_bat_speed", o: "0", f: "" }, o));
const metric = (ms, val, on) => seg(t().metric, ms.map(m => [m, t().m[m].n]), val, on, "chips");
function finder(label, ph, players, on) { // type a name (Latin without accents, or Japanese), pick with keys or pointer
  const w = el("div", "find"), i = el("input"), l = el("div", "list"); i.type = "text"; i.placeholder = ph; i.autocomplete = "off"; i.dataset.f = "find";
  i.setAttribute("aria-label", label); i.setAttribute("role", "combobox"); i.setAttribute("aria-expanded", "false"); l.hidden = true; w.append(i, l);
  const items = players.map(p => { const n = p.Name || C.normalizeName(p.name); return { p, key: C.fold(`${n} ${p.name || p.name_lf} ${PLAYER_JA[p.id] || ""}`) }; });
  let cur = 0;
  const pick = p => { l.hidden = true; on(p, { focus: "[data-f=find]" }); };
  const upd = () => {
    const q = C.fold(i.value.trim()); l.innerHTML = ""; cur = 0;
    if (!q) { l.hidden = true; i.setAttribute("aria-expanded", "false"); return; }
    const hit = items.filter(x => q.split(/\s+/).every(s => x.key.includes(s))).slice(0, 30);
    if (!hit.length) l.append(el("p", "", esc(t().none)));
    hit.forEach((x, k) => { const b = el("button", k ? "" : "cur", `${esc(pname(x.p))}<small>${esc(tname(x.p.team))}</small>`); b.type = "button"; b.tabIndex = -1;
      b.onpointerdown = e => e.preventDefault(); b.onclick = () => pick(x.p); b._p = x.p; l.append(b); });
    l.hidden = false; i.setAttribute("aria-expanded", "true");
  };
  i.oninput = upd; i.onfocus = upd; i.onblur = () => { l.hidden = true; };
  i.onkeydown = e => {
    const bs = [...l.querySelectorAll("button")];
    if (e.key === "Escape") { l.hidden = true; return; }
    if (l.hidden || !bs.length || e.isComposing) return;
    if (e.key === "Enter") { e.preventDefault(); pick(bs[cur]._p); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); bs[cur].classList.remove("cur"); cur = (cur + (e.key === "ArrowDown" ? 1 : bs.length - 1)) % bs.length; bs[cur].classList.add("cur"); bs[cur].scrollIntoView({ block: "nearest" }); }
  };
  return w;
}
function details(key, title, open) { const d = el("details"), b = el("div", "dbody"); d.dataset.k = key; d.open = !!open; d.append(el("summary", "", esc(title)), b); return [d, b]; }
function headline(pre, name, sub, body) { return el("div", "head", `<p>${esc(pre)}</p><h1>${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ""}</h1><p class="big">${body}</p>`); }
const how3d = () => { const [d, b] = details("how3d", t().how3dT); b.append(note(t().how3d)); return d; };
const note = s => el("p", "note", esc(s));
const placeText = (st, m) => (NEUTRAL.has(m) ? t().rankOfN : t().rankOf)(st.rank, st.of);
function table(cols, rows, cls) { // cols: [text, left?]; rows: [[html...], class]
  return el("div", "tw", `<table class="${cls || ""}"><thead><tr>${cols.map(c => `<th${c[1] ? " class='l'" : ""}>${c[0]}</th>`).join("")}</tr></thead><tbody>${rows.map(([r, k]) => `<tr class="${k || ""}">${r.map((x, i) => `<td${cols[i][1] ? " class='l'" : ""}>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
}

// ── Rankings ─────────────────────────────────────────────────────────────────
function pageRank(p) {
  const d = D(), K = kind(), m = S.m, x = t(), base = pool(K), avg = C.mean(base.map(q => q[m]));
  const flip = S.o === "1", small = NEUTRAL.has(m) ? flip : LOW_GOOD.has(m) !== flip;
  let list = base;
  if (!K.pit && S.hand) list = list.filter(q => q.side === S.hand);
  if (S.t) list = list.filter(q => q.team === S.t);
  if (S.c) { const ids = new Set(d.wbc.ids[S.c][K.pit ? "pit" : "bat"]); list = list.filter(q => ids.has(q.id)); }
  const scope = [!K.pit && S.hand ? x[S.hand] : "", S.t ? tname(S.t) : "", S.c ? cplain(S.c) : ""].filter(Boolean);
  const top = C.topN(list, m, S.n, small);
  const bar = el("div", "bar"); bar.append(season(), kinds()); p.append(bar);
  if (top.length) {
    const b = top[0];
    p.append(headline(`${x.headIn(S.y, scope.join(ja() ? "・" : ", "))}${ja() ? x.head[m][flip ? 1 : 0] : x.head[m][flip ? 1 : 0].replace(/^The/, "the").replace(/^(Most|Least)/, s => s.toLowerCase())}`, pname(b), tname(b.team),
      `<b>${esc(num(m, b[m], true))}</b>${ja() ? "。" : ". "}${esc(x.vsAvg(gapOf(m, b[m], avg)))}`));
  }
  if (top.length && !K.pit) p.append(goto3d(x.see3d, top.slice(0, 3).map(q => q.id), VIEW_OF[m]));
  p.append(metric(K.ms, m, (v, o) => go({ m: v, o: "0" }, o)), note(x.m[m].d));
  // filters
  const on = scope.concat(K.min !== DEF[K.pit ? "minp" : "minb"] ? [x.over(K.min, K.pit)] : []);
  const [fd, fb] = details("filters", on.length ? `${x.filtersOn}${ja() ? "：" : " "}${on.join(ja() ? "・" : ", ")}` : x.filters);
  const row = el("div", "bar filters");
  const any = [["", x.all]];
  row.append(sel(x.team, any.concat(d.teams_filter.map(a => [a, tname(a)]).sort((a, b) => a[1].localeCompare(b[1], lang))), S.t, (v, o) => go({ t: v }, o)));
  if (!K.pit) row.append(sel(x.hand, any.concat([["R", x.R], ["L", x.L]]), S.hand, (v, o) => go({ hand: v }, o)));
  row.append(sel(x.country, any.concat(COMMON.countries.filter(c => d.wbc.ids[c][K.pit ? "pit" : "bat"].length).map(c => [c, cname(c)])), S.c, (v, o) => go({ c: v }, o)),
    sel(K.pit ? x.minIp : x.minSw, MIN[S.k].map(n => [n, x.over(n, K.pit)]), K.min, (v, o) => go({ [K.pit ? "minp" : "minb"]: Number(v) }, o)),
    sel(x.show, SHOW.map(n => [n, n === ALL ? x.all : x.people(n)]), S.n, (v, o) => go({ n: Number(v) }, o)));
  fb.append(row);
  if (on.length) { const b = el("button", "linkb", esc(x.reset)); b.type = "button"; b.onclick = () => go({ t: "", hand: "", c: "", minb: DEF.minb, minp: DEF.minp }); fb.append(b); }
  p.append(fd);
  const tools = el("div", "bar");
  tools.append(seg(x.order, (NEUTRAL.has(m) ? x.orderB : x.orderM[m] || x.orderG).map((s, i) => [i, s]), S.o, (v, o) => go({ o: String(v) }, o)),
    finder(x.find, x.findPh, K.all, (q, o) => go({ f: String(q.id) }, o)));
  const found = K.all.find(q => String(q.id) === S.f);
  if (found) { const b = el("button", "linkb", `${esc(pname(found))}：${esc(x.clear)}`.replace("：", ja() ? "を" : ": ")); b.type = "button"; b.onclick = () => go({ f: "" }); tools.append(b); }
  p.append(tools);
  if (!top.length) { p.append(el("p", "alert", esc(x.nobody))); if (!found) return; }
  const line = q => { const st = C.standing(list, q, m, small);
    return { id: q.id, rank: st ? st.rank : "", label: pname(q), sub: tname(q.team), value: shown(m, q[m]), text: num(m, q[m]), on: found && q.id === found.id,
      tip: `${pname(q)}\n${x.m[m].n} ${num(m, q[m], true)}（${x.avg}${ja() ? "との差" : " diff."} ${diff(m, q[m] - avg)}）\n${amount(K, q)}` }; };
  const rows = top.map(line), extra = found && C.ok(found[m]) && !top.includes(found);
  if (extra) rows.push(line(found));
  const lp = el("div"); p.append(lp);
  const pick = id => { const key = K.pit ? "p" : "b", cur = picked(K).filter(i => i !== id); go({ page: "compare", [key]: [id].concat(cur).slice(0, 6).join(".") }); scrollTo(0, 0); };
  G.lollipop(lp, { rows, avg: shown(m, avg), avgText: `${x.avg} ${num(m, avg)}`, unit: x.m[m].u, onPick: pick });
  if (extra && top.length) { const r = lp.querySelectorAll("button.lp-row"); r[r.length - 1].before(el("div", "lp-sep")); }
  p.append(note(`${x.avgNote(base.length, K.min, K.pit)}${ja() ? "" : " "}${x.tapHint}`));
  if (!K.pit) reallyHits(p, m);
  if (extra && found[K.amt] < K.min) p.append(note(`${pname(found)}: ${amount(K, found)}${ja() ? "。" : ". "}${x.below}`));
  const [td, tb] = details("table", x.table);
  tb.append(table([[esc(x.rank)], [esc(x.player), 1], [esc(x.team), 1]].concat(K.ms.map(k => [esc(x.m[k].s)]), [[esc(K.pit ? x.minIp : x.minSw)]]),
    top.map(q => [[C.standing(list, q, m, small).rank, esc(pname(q)), esc(tname(q.team))].concat(K.ms.map(k => esc(num(k, q[k]))), [K.pit ? q.IP.toFixed(1) : q.competitive_swings])])));
  p.append(td);
}

// ── Compare players ──────────────────────────────────────────────────────────
let whoOpen = false; // the list "who to watch" is open
/* The family name where that is enough; the full name for kanji names and for two players of the same family name. */
function shorts(names) {
  const f = names.map(n => (/[ァ-ヶ]/.test(n) ? n.split("・").pop() : /[一-龠]/.test(n) ? n : n.replace(/^\S+\s+/, "")));
  return f.map((n, i) => (f.indexOf(n) === f.lastIndexOf(n) ? n : names[i]));
}
/* The numbers side by side: a dot on a line from the lowest player to the highest, and the value under each name. */
function fourCard(K, have, base) {
  const x = t(), sh = shorts(have.map(g => pname(g.q)));
  const one = m => {
    const all = base.map(q => q[m]).filter(C.ok), marks = have.map((g, i) => ({ n: sh[i], v: g.q[m], c: g.color })); if (K.pit || S.av) marks.push({ n: x.avg, v: C.mean(all), c: "var(--avg)" });
    const vs = all.concat(marks.map(k => k.v).filter(C.ok)), lo = Math.min(...vs), hi = Math.max(...vs), at = z => (hi > lo ? (z - lo) / (hi - lo) * 100 : 50).toFixed(1), [n, d] = x.four[m];
    return `<div class="f1"><p><b>${esc(n)}</b> <span>${esc(d)}</span></p><div class="ft" aria-hidden="true"><div>${marks.slice().reverse().filter(k => C.ok(k.v)).map(k => `<i style="left:${at(k.v)}%;background:${k.c}"></i>`).join("")}</div></div>
      <div class="fv">${marks.map(k => `<div><span>${G.wrap(k.n)}</span><b><i style="background:${k.c}"></i>${esc(num(m, k.v))}</b></div>`).join("")}</div></div>`;
  };
  return el("section", "box four", `<h2>${esc(x.fourH)}</h2><div class="fs">${(K.pit ? PIT : FOUR).map(one).join("")}</div><p class="note">${esc(x.fourN)}</p>`);
}
/* The first five and the chosen players in the order of what the picture shows. */
function rankCard(K, have, base, v) {
  const x = t(), m = K.pit ? "ERA" : { angle: "ideal_attack_angle_rate", tilt: "swing_tilt" }[v] || "avg_bat_speed", small = LOW_GOOD.has(m), top = C.topN(base, m, 5, small), place = q => C.standing(base, q, m, small).rank, n = base.filter(q => C.ok(q[m])).length;
  const rest = have.filter(q => base.includes(q) && C.ok(q[m]) && !top.includes(q)).map(q => [place(q), q]).sort((a, b) => a[0] - b[0]);
  const s = el("section", "box rk", `<div class="rh"><h2>${esc(x.rankH[m])}</h2><span>${esc(x.rankS(n, K.min, K.pit))}${m === "avg_bat_speed" ? `<span>${esc(x.rankU)}</span>` : ""}</span></div>
    <ol>${top.map(q => [place(q), q]).concat(rest).map(([r, q]) => `<li class="${have.includes(q) ? "on" : ""}"><b class="no">${r}</b><span><b class="nm">${G.wrap(pname(q))}</b><small>${esc(tname(q.team))}</small></span><b class="val">${esc(num(m, q[m]))}</b></li>`).join("")}</ol>`);
  const to = { page: "rank", m, o: "0", n: ALL, t: "", hand: "", c: "", f: "" }, a = el("a", "all", esc(x.rankAll(n))); a.href = toHash(Object.assign({}, S, to));
  a.onclick = e => { e.preventDefault(); go(to); scrollTo(0, 0); }; s.append(a); return s;
}
function picked(K) { // ids chosen for this kind; the first view shows a few well-known players
  const s = S[K.pit ? "p" : "b"];
  if (s === "-") return [];
  if (s) return [...new Set(s.split(".").map(Number).filter(Boolean))].slice(0, 6);
  return FIRST[S.k].filter(i => K.all.some(q => q.id === i));
}
function goto3d(text, ids, v3) { const b = el("button", "b3", `<i></i>${esc(text)}`); b.type = "button"; b.onclick = () => { go({ page: "compare", k: "bat", b: ids.join("."), v3 }); scrollTo(0, 0); }; return b; }
const VIEW_OF = { avg_bat_speed: "speed", ideal_attack_angle_rate: "angle", attack_angle: "angle", swing_tilt: "tilt" };
function average(base) { return Object.assign({ id: 0, side: "R" }, Object.fromEntries(BAT.concat("attack_direction", "stand_x", "stand_y", "contact_y").map(m => [m, C.mean(base.map(q => q[m]))]))); }
/* One sentence for what the picture shows, and the value over each head. */
const cmOf = inch => Math.round(Math.abs(inch) * 2.54), inOf = inch => Math.abs(inch).toFixed(1);
function valueOf(v, q) {
  const x = t(); if (v === "speed") return num("avg_bat_speed", q.avg_bat_speed, true); if (v === "angle") return x.upBy(num("attack_angle", q.attack_angle, true)); if (v === "tilt") return num("swing_tilt", q.swing_tilt, true);
  return x.front(ja() ? `${cmOf(q.contact_y)} cm` : `${inOf(q.contact_y)} in`, q.contact_y >= 0);
}
function sentence(v, a, avg) { // about the first player, against the average
  const x = t(), n = pname(a); if (v === "speed") { const d = a.avg_bat_speed - avg.avg_bat_speed; return x.sSpeed(n, diff("avg_bat_speed", d).slice(1).replace(/\s?km$/, "キロ"), Math.abs(d) < 0.05 ? 0 : Math.sign(d)); }
  if (v === "angle") return x.sAngle(n, Math.round(a.ideal_attack_angle_rate * 10)); if (v === "tilt") { const d = a.swing_tilt - avg.swing_tilt; return x.sTilt(n, diff("swing_tilt", d).slice(1), Math.abs(d) < 0.5 ? 0 : Math.sign(d)); }
  const d = a.contact_y - avg.contact_y; return x.sPlace(n, ja() ? `${cmOf(d)} cm` : `${inOf(d)} in`, Math.abs(d) < 0.4 ? 0 : Math.sign(d));
}
let play3d = null;
function stop3d() { if (play3d) { play3d.over = true; play3d = null; } }
/* The home ballpark of the first player's club. */
const homeOf = async list => { const q = list.map(g => g.q.team).find(c => c && Parks.home(c, S.y)); return q ? Parks.get(Parks.home(q, S.y), S.y, false) : null; };
/* The swings in 3D. list: [{q, color, name}]. The picture needs WebGL; without it the words and numbers stay. */
async function swing3d(host, list, v) {
  const x = t(), box = el("div", "stage3", `<div class="view"><div class="tags3" aria-hidden="true"></div><p class="cap3" hidden></p></div>`), view = box.firstChild, ctl = el("div", "ctl3"); host.append(box); box.append(ctl);
  const P = play3d = { over: false, t: 0, on: true, rate: 1 / Swing.SLOW, wait: 0, froze: false }, btn = (txt, label, f) => { const b = el("button", "", txt); b.type = "button"; b.setAttribute("aria-label", label); b.onclick = f; ctl.append(b); return b; };
  let St; try { St = (await import("./stage.js")).stage(); } catch (e) { if (!P.over) { view.classList.add("no"); view.innerHTML = `<p>${esc(x.no3d)}</p>`; ctl.remove(); $("#page").classList.add("no3"); } return; }
  if (P.over) return;
  const slim = view.clientWidth < 520, per = Math.min(list.length, slim ? (list.length > 4 ? 3 : 2) : 4), cols = list.length > per && list.length <= per * 2 ? Math.ceil(list.length / 2) : per, rows = Math.ceil(list.length / cols);
  const tight = slim || view.clientWidth / cols < 210; // the ranking stands beside the picture: four in a row need a little less room
  const short = n => (!tight || n === x.avgMan ? n : /[ァ-ヶ]/.test(n) ? n.split("・").pop() : /[一-龠]/.test(n) ? n : n.replace(/^\S+\s+/, "")); // the family name on a phone
  const os = list.map(g => ({ o: Swing.make(g.q), color: g.color }));
  view.style.aspectRatio = String((slim ? (cols > 2 ? 1.25 : cols > 1 ? 1.12 : 1) : cols > 3 ? (tight ? 2.4 : 2.7) : 2.05) / rows); St.move(view); const f = await homeOf(list); if (P.over) return; St.place(f); if (f) view.append(el("span", "pk3", `📍 ${esc(ja() ? f.ja : f.n)}`)); St.load(os, v, { cols, rows, gap: slim ? 6.6 : tight ? 7.4 : 9, near: slim ? 2.4 : 0 }); view.dataset.ready = "1"; P.St = St;
  const tags = $(".tags3", view), cap = $(".cap3", view); list.forEach(g => tags.append(el("span", "", `<b><i style="background:${g.color}"></i>${esc(short(g.name))}</b>${esc(valueOf(v, g.q))}`)));
  St.after = () => { if (P.over) return; const w = view.clientWidth; const put = []; [...tags.children].forEach((e, i) => { // over the head; when two names would touch, one step up, or at the feet (seen from above: at the bottom), not on the player
    const o = os[i].o, [a, b, top] = St.spot(i, [o.body[0], o.body[1], 7]), k = e.offsetWidth, h = e.offsetHeight, X = Math.max(4, Math.min(w - k - 4, a - k / 2)); const roof = top + (top === 0 && St.real.park ? 32 : 4); let Y = Math.max(roof, b - h);
    for (const q of put) if (X < q[0] + q[2] + 4 && X + k + 4 > q[0] && Y < q[1] + h + 3 && Y + h + 3 > q[1]) Y = q[1] - h - 4 >= top + 4 ? q[1] - h - 4 : Math.max(q[1] + h + 4, Math.min(top + view.clientHeight / rows - h - 4, v === "place" ? Infinity : St.spot(i, [o.body[0], o.body[1], 0])[1] + 4)); put.push([X, Y, k]); e.style.transform = `translate(${X}px,${Y}px)`; }); };
  const first = St.race.first, lead = os.findIndex(z => z.o.T1 === first), many = list.length > 1 && v === "speed";
  const say = () => { const f = P.wait > 0 && P.t < St.D; cap.hidden = !(f && many); if (f && many) cap.textContent = x.firstHit(list[lead].name); };
  const pp = btn("", x.play, () => { if (!P.on && P.t >= St.D) P.t = 0, P.froze = false; P.on = !P.on; icon(); }), icon = () => { pp.textContent = P.on ? "⏸" : "▶"; pp.setAttribute("aria-label", P.on ? x.pause : x.play); };
  const sk = el("input"); sk.type = "range"; sk.min = 0; sk.max = 1000; sk.value = 0; sk.setAttribute("aria-label", x.seek); sk.oninput = () => { P.on = false; P.wait = 0; P.froze = true; P.t = sk.value / 1000 * St.D; St.at(P.t); St.draw(0); say(); icon(); }; ctl.append(sk);
  const real = btn(esc(x.real), x.real, () => { P.rate = P.rate === 1 ? 1 / Swing.SLOW : 1; real.classList.toggle("on", P.rate === 1); real.setAttribute("aria-pressed", String(P.rate === 1)); P.t = 0; P.froze = false; P.wait = 0; P.on = true; icon(); }); real.setAttribute("aria-pressed", "false");
  btn("⟳", x.around, () => { St.yaw += Math.PI / 2; }); btn("＋", x.near, () => St.closer(0.85)); btn("－", x.far, () => St.closer(1.18)); icon(); if (matchMedia("(prefers-reduced-motion: reduce)").matches) { P.on = false; P.t = first; St.at(first); icon(); }
  P.again = () => { P.t = 0; P.froze = false; P.wait = 0; P.on = true; icon(); };
  let seen = true; const io = new IntersectionObserver(es => { seen = es[0].isIntersecting; }); io.observe(view); let was = performance.now();
  const step = now => {
    if (P.over || !view.isConnected) { io.disconnect(); return; } const dt = Math.min(0.05, (now - was) / 1000); was = now;
    if (seen && P.on) {
      if (P.wait > 0) { P.wait -= dt; if (P.wait <= 0 && P.t >= St.D) { if (v === "speed") { P.t = 0; P.froze = false; } else { P.on = false; icon(); } } }
      else { const b = P.t; P.t = Math.min(St.D, P.t + dt * P.rate); if (many && !P.froze && b < first && P.t >= first && P.rate < 1) { P.t = first; P.froze = true; P.wait = 1.8; } else if (P.t >= St.D) P.wait = v === "speed" ? 1.4 : 0.05; }
      St.at(P.t); sk.value = Math.round(P.t / St.D * 1000); say();
    }
    if (seen) St.draw(dt); requestAnimationFrame(step);
  }; requestAnimationFrame(step); P.api = { P, St, seek: z => { P.on = false; P.wait = 0; P.froze = true; P.t = z * St.D; sk.value = z * 1000; St.at(P.t); St.cut = true; St.draw(0); say(); icon(); } };
}
function pageCompare(p) {
  const d = D(), K = kind(), x = t(), ids = picked(K), key = K.pit ? "p" : "b", set = (a, o) => go({ [key]: a.join(".") || "-" }, o);
  const got = ids.map((i, n) => ({ id: i, color: COLORS[n], q: K.all.find(z => z.id === i) })), have = got.filter(g => g.q);
  const nm = g => (g.q ? pname(g.q) : other(g.id, K.pit));
  const base = pool(K), avgP = K.pit ? null : average(base), v = S.v3, g3 = !K.pit && have.length > 0; if (!ids.length) whoOpen = true;
  /* the parts of the first screen; style.css places them (.cmp): one column on a phone, the ranking on the right on a wide screen */
  const cmp = el("div", "cmp"), put = (area, e) => { e.style.gridArea = area; cmp.append(e); return e; }; p.append(cmp);
  put("h", el("h1", "", G.wrap(g3 ? sentence(v, have[0].q, avgP) : K.pit ? x.cmpTitle : x.cmpEmpty0)));
  const pk = put("p", el("div", "picked"));
  got.forEach(g => { const s = el("span", "pill", `<i class="sw" style="background:${g.color}"></i><span>${G.wrap(nm(g))}</span>`), b = el("button", "", "×"); b.type = "button"; b.setAttribute("aria-label", ja() ? `${nm(g)}を外す` : `${x.remove} ${nm(g)}`); b.onclick = () => set(ids.filter(i => i !== g.id)); s.append(b); pk.append(s); });
  if (!K.pit) { const s = el("label", "pill avg", `<input type="checkbox" data-f="avg"${S.av ? " checked" : ""}><i class="sw av"></i>${esc(x.avgMan)}`); s.firstChild.onchange = e => go({ av: e.target.checked ? 1 : 0 }, { focus: "[data-f=avg]" }); pk.append(s); }
  const chg = put("c", el("button", "main", `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>${esc(x.change)}`)); chg.type = "button"; chg.setAttribute("aria-controls", "who");
  const sl = put("s", el("div", "sels")); sl.append(sel(x.kind, [["bat", x.batter], ["pit", x.pitcher]], S.k, (k, o) => go({ k, m: k === "pit" ? "ERA" : "avg_bat_speed", o: "0", f: "" }, o), true), sel(x.season, COMMON.years.map(y => [y, ja() ? `${y}年` : y]), S.y, (y, o) => go({ y: Number(y) }, o), true));
  // who is shown: opened by the button
  const who = put("w", el("section", "who")); who.id = "who"; who.append(el("h2", "", esc(x.whoTitle)));
  if (ids.length < 6) who.append(finder(x.cmpAdd, x.findPh, K.all.filter(q => !ids.includes(q.id)), (q, o) => set(ids.concat([q.id]), o))); else who.append(note(x.cmpFull));
  if (!K.pit) { // ready-made groups
    const top = (m, n, small) => C.topN(base, m, n, small).map(q => q.id), J = [660271, 673548, 807799, 808959, 672960].filter(i => K.all.some(q => q.id === i)), sets = [[x.gJapan, J, "speed"], [x.gFast, top("avg_bat_speed", 3), "speed"], [x.gGap, top("avg_bat_speed", 1).concat(top("avg_bat_speed", 1, true)), "speed"], [x.gTilt, top("swing_tilt", 1).concat(top("swing_tilt", 1, true)), "tilt"], [x.gPlace, top("contact_y", 1).concat(top("contact_y", 1, true)), "place"]];
    const g = el("div", "chips groups"); sets.filter(z => z[1].length).forEach(([n, a, w]) => { const b = el("button", a.join(".") === ids.join(".") && S.v3 === w ? "on" : "", esc(n)); b.type = "button"; b.onclick = () => { whoOpen = false; go({ b: a.join("."), v3: w }); scrollTo(0, 0); }; g.append(b); }); who.append(g);
  }
  const fold = () => { who.hidden = !whoOpen; chg.setAttribute("aria-expanded", String(whoOpen)); }; fold();
  chg.onclick = () => { whoOpen = !whoOpen; fold(); const f = $("[data-f=find]", who); if (whoOpen && f) f.focus(); };
  const ex = el("div", "expl"), miss = got.filter(g => !g.q);
  if (miss.length) ex.append(el("p", "alert", esc(x.missing(S.y) + miss.map(nm).join(ja() ? "、" : ", "))));
  if (g3) {
    const list = have.map(g => ({ q: g.q, color: g.color, name: pname(g.q) })); if (S.av) list.push({ q: avgP, color: AVG, name: x.avgMan });
    put("v", seg(x.see, VIEWS.map(w => [w, x.views[w]]), v, (w, o) => go({ v3: w }, o), "views"));
    const host = put("g", el("div")), ag = put("r", el("button", "plain again only3", `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M7 5l12 7-12 7z"/></svg>${esc(x.again)}`)); ag.type = "button"; ag.onclick = () => { if (play3d && play3d.again) play3d.again(); };
    swing3d(host, list, v); const how = how3d(); how.classList.add("only3"); ex.append(el("p", "lead only3", esc(x.explain[v])));
    if (v === "angle") ex.append(el("div", "tens", have.map(g => { const n = Math.round(g.q.ideal_attack_angle_rate * 10); return `<div><span>${esc(pname(g.q))}</span><span class="balls" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="${i < n ? "in" : ""}"></i>`).join("")}</span><b>${esc(x.ten(n))}</b></div>`; }).join("")));
    ex.append(how);
  }
  if (K.pit && have.length) ex.append(el("div", "tens nine", have.map(g => { const k = Math.round(g.q["K/9"]), b = Math.round(g.q["BB/9"]), r = Math.round(g.q.ERA); return `<div><span>${esc(pname(g.q))}</span><span class="balls" aria-hidden="true">${Array.from({ length: 27 }, (_, i) => `<i class="${i < k ? "k" : ""}"></i>`).join("")}</span><b>${esc(x.nine(k, b, r))}</b></div>`; }).join("")), note(x.nineNote));
  if (!have.length) ex.append(el("p", "alert", esc(x.cmpEmpty)));
  if (ex.firstChild) put("e", ex);
  if (have.length) put("n", fourCard(K, have, base));
  put("k", rankCard(K, have.map(g => g.q), base, v));
  if (!have.length) return;
  p.append(el("h2", "", esc(x.whereTitle)), note(x.cmpNote(base.length, K.min, K.pit)));
  const cards = el("div", "cards"); p.append(cards);
  K.ms.forEach(m => {
    const c = el("section", "card", `<h3>${esc(x.m[m].n)}</h3><p class="note">${esc(x.m[m].d)}</p>`), avg = C.mean(base.map(q => q[m])); cards.append(c);
    const small = LOW_GOOD.has(m), ok = have.filter(g => C.ok(g.q[m])).sort((a, b) => (small ? 1 : -1) * (a.q[m] - b.q[m]));
    const rk = g => placeText(C.standing(base, g.q, m, small), m);
    chart(c, e => G.strip(e, { all: base.map(q => shown(m, q[m])).filter(C.ok), avg: shown(m, avg), avgText: `${x.avg} ${num(m, avg)}`, unit: x.m[m].u, label: x.m[m].n,
      marks: ok.map(g => ({ value: shown(m, g.q[m]), color: g.color, tip: `${pname(g.q)}\n${num(m, g.q[m], true)}\n${rk(g)}` })) }));
    c.append(el("div", "st-rows", ok.map(g => `<div><i class="sw" style="background:${g.color}"></i><span>${esc(pname(g.q))}</span><b>${esc(num(m, g.q[m]))}</b><span>${esc(rk(g))}</span></div>`).join("")));
  });
  const under = have.filter(g => g.q[K.amt] < K.min);
  if (under.length) p.append(note(`${under.map(g => `${pname(g.q)}: ${amount(K, g.q)}`).join(ja() ? "、" : ", ")}${ja() ? "。" : ". "}${x.below}`));
  if (K.pit) return;
  p.append(el("h2", "", esc(x.monthly)));
  const months = d.monthly_avg.map(r => r[0]);
  p.append(el("div", "legend", have.map(g => `<span><i class="sw" style="background:${g.color}"></i>${esc(pname(g.q))}</span>`).join("") + `<span><i class="sw line"></i>${esc(x.avg)}</span>`));
  const series = have.map(g => { const by = new Map(d.month.filter(r => r.id === g.id).map(r => [r.month, r.avg_bat_speed])), v = months.map(k => (by.has(k) ? shown("avg_bat_speed", by.get(k)) : null));
    return { name: pname(g.q), color: g.color, values: v, tips: v.map((z, i) => `${pname(g.q)} ${x.month(months[i])}\n${num("avg_bat_speed", by.get(months[i]), true)}`) }; });
  chart(p, e => G.lines(e, { months, avg: d.monthly_avg.map(r => shown("avg_bat_speed", r[1])), series, monthText: x.month, label: x.monthly }));
  p.append(note(x.monthlyNote));
}
function other(id, pit) { // the name of a player who has no row this season, from a season already loaded
  for (const d of Object.values(SEASONS)) { const r = C.rows(pit ? d.pitching : d.batters).find(q => q.id === id); if (r) return pname(r); }
  return (ja() && PLAYER_JA[id]) || `ID ${id}`;
}

// ── Grounds: why this number, why this place ─────────────────────────────────
/* Do players with a higher value really hit better? Five groups of the same size. */
function reallyHits(p, m) {
  const x = t().why, ps = D().full.filter(q => q.competitive_swings >= 200), g = C.fifths(ps, m), v = g.map(q => q.v), d = v[4] - v[0], mid = C.mean(ps.map(q => q["wRC+"])), top = Math.max(...v, mid) * 1.02;
  const e = d > 0 ? 4 : 0, alone = v[e] - Math.max(...v.filter((_, i) => i !== e)) >= Math.abs(d) / 2; // is it only the group at the end?
  const s = el("section", "why", `<h2>${esc(x.hitH[m])}</h2><p class="lead">${esc(Math.abs(d) < 8 ? x.hit0 : alone ? x.hit1(x.g[m][e], Math.abs(d) >= 15) : x.hit(m, d > 0, Math.abs(d) >= 15))}</p>
    <div class="five" role="img" aria-label="${esc(g.map((q, i) => `${x.g[m][i]} ${Math.round(q.v)}`).join(", "))}">${g.map((q, i) => `<div class="${q.v === Math.max(...v) ? "top" : ""}" data-tip="${esc(`${num(m, q.lo)} – ${num(m, q.hi)}`)}"><b>${Math.round(q.v)}</b><i style="height:${(100 * q.v / top).toFixed(1)}%"></i><span>${esc(x.g[m][i])}</span></div>`).join("")}<u style="bottom:calc(var(--lab) + (var(--bar) * ${(mid / top).toFixed(4)}))"></u></div>`);
  s.append(note(x.hitN(ps.length, Math.round(mid)))); p.append(s); samePlayer(p, m);
}
/* The same batter in two seasons: when his number went up, did he bat better? (common.json, site_build same_player) */
function samePlayer(p, m) {
  const z = t().same, q = (COMMON.same || {})[m]; if (!q) return;
  const [a, , c] = q.g, d = c.up / c.n - a.up / a.n, half = 1.96 * Math.sqrt([a, c].reduce((v, g) => v + g.up / g.n * (1 - g.up / g.n) / g.n, 0)); // the share who improved, as the balls show it
  const sure = Math.abs(d) > half, mean = Math.abs(q.gap[0]) > q.gap[1], s = el("section", "why samep", `<h2>${esc(z.h[m])}</h2><p class="lead">${esc(sure ? z.yes(z.g[m][d > 0 ? 2 : 0], mean) : z.no(z.g[m][0], z.g[m][2]))}</p>
    ${q.g.map((g, i) => `<div class="sr${i === 1 ? " mid" : ""}"><b>${esc(z.g[m][i])}</b><i class="tb" aria-hidden="true">${Array.from({ length: 10 }, (_, k) => `<u style="--f:${Math.round(100 * Math.min(1, Math.max(0, 10 * g.up / g.n - k)))}%"></u>`).join("")}</i><span>${esc(z.of(g.n, g.up))}</span></div>`).join("")}`);
  s.append(note(z.note(q.n, COMMON.same_years, sure, q.g.reduce((v, g) => v + g.up, 0)))); p.append(s);
}
/* The players behind a team's number, one row each. */
function behind(p, team, list, m) {
  const x = t().why, avg = D().roster_avg[m], up = list.filter(q => q[m] > avg).length, s = el("section", "why nine9", `<h2>${esc(x.nine(team, list.length, t().m[m].n + (m === "avg_bat_speed" ? (ja() ? "（時速km）" : " (mph)") : "")))}</h2><p>${esc(x.above(list.length, up))}</p>`), e = el("div"); s.append(e); p.append(s);
  G.lollipop(e, { cls: "team", avg: shown(m, avg), avgText: `${t().avg} ${num(m, avg)}`, unit: t().m[m].u, rows: C.stableSortBy(list, q => -q[m]).map((q, i) => ({ id: q.id, rank: i + 1, label: pname(q), value: shown(m, q[m]), text: num(m, q[m]), tip: `${pname(q)}\n${num(m, q[m], true)}` })) });
}
/* What a nation's score is made of; first = compared with the nation in second place. */
function madeOf(bat, pit, r, second) {
  const x = t().why, f1 = v => (C.ok(v) ? v.toFixed(1) : t().dash), row = (list, all, k) => C.parts(list, all, k).map(q => `<div><span>${esc(x.p[q.m])}<small>${esc(num(q.m, q.value, true))}</small></span><i><b style="width:${Math.max(0, Math.min(100, q.score)).toFixed(1)}%"></b><u style="left:${q.avg.toFixed(1)}%"></u></i><strong>${q.score.toFixed(0)}</strong></div>`).join("");
  const head = (n, k) => `<h4>${esc(n)} <b>${esc(x.pts(f1(r[k])))}</b>${second && C.ok(second[k]) ? `<small>${esc(x.second(cplain(second.country), f1(second[k])))}</small>` : ""}</h4>`;
  const b = second && r.batting_score > second.batting_score, q = second && r.pitching_score > second.pitching_score;
  return `<div class="made">${second ? `<p class="lead">${esc(x.whyFirst(cplain(second.country), b, q))}</p>` : ""}${bat.length ? head(t().bat, "batting_score") + row(bat, D().bat, false) : ""}${pit.length ? head(t().pit, "pitching_score") + row(pit, D().pit, true) : ""}${bat.length && pit.length ? `<p class="tot">${esc(x.total(f1(r.batting_score), f1(r.pitching_score), f1(r.overall_score)))}</p>` : ""}<p>${esc(x.madeN)}</p></div>`;
}

// ── Teams ────────────────────────────────────────────────────────────────────
let teamSort = ["overall_score", -1];
function pageTeam(p) {
  const d = D(), x = t();
  const bar = el("div", "bar"); bar.append(season(), seg(x.teamTitle, [["all", x.teamAll], ["build", x.teamBuild]], S.v, (v, o) => go({ v }, o))); p.append(bar);
  if (S.v === "build") { buildTeam(p, d, x); return; }
  const m = BAT.includes(S.m) ? S.m : "avg_bat_speed", avg = d.roster_avg[m];
  const ts = C.stableSortBy(d.teams, r => -r.values[m]), b = ts[0];
  p.append(headline(x.teamHead(S.y, m), tname(b.team), "", `<b>${esc(num(m, b.values[m], true))}</b>${ja() ? "。" : ". "}${esc(x.vsAvg(gapOf(m, b.values[m], avg)))}`));
  p.append(metric(BAT, m, (v, o) => go({ m: v, k: "bat" }, o)), note(x.m[m].d));
  const lp = el("div"); p.append(lp);
  G.lollipop(lp, { cls: "team", avg: shown(m, avg), avgText: `${x.avg} ${num(m, avg)}`, unit: x.m[m].u, onPick: id => go({ v: "build", tm: ts[id].team, ls: "" }).then(() => scrollTo(0, 0)),
    rows: ts.map((r, i) => ({ id: i, rank: i + 1, label: tname(r.team), value: shown(m, r.values[m]), text: num(m, r.values[m]), tip: `${tname(r.team)}\n${num(m, r.values[m], true)}\n${x.avg}${ja() ? "との差" : " diff."} ${diff(m, r.values[m] - avg)}` })) });
  p.append(note(x.teamNote));
  behind(p, tname(b.team), d.team_order[b.team].slice(0, b.n).map(i => d.full.find(q => q.id === i)), m);
  p.append(el("h2", "", esc(x.scTitle)), note(x.scNote));
  const both = d.teams.filter(r => C.ok(r.pit_score));
  chart(p, e => G.scatter(e, { xl: x.bat, yl: x.pit, label: x.scTitle, pts: both.map(r => ({ x: r.bat_score, y: r.pit_score, label: tname(r.team), tip: `${tname(r.team)}\n${x.bat} ${r.bat_score.toFixed(1)}  ${x.pit} ${r.pit_score.toFixed(1)}` })) }));
  p.append(note(x.score), el("h2", "", esc(x.teamTable)), note(x.sortHint));
  const cols = [["overall_score", x.overall, r => r.overall_score, 1], ["bat_score", x.bat, r => r.bat_score, 1], ["pit_score", x.pit, r => r.pit_score, 1]]
    .concat(BAT.map(k => [k, x.m[k].s, r => r.values[k], k]), [["era", x.m.ERA.n, r => r.era, "ERA"], ["fip", "FIP", r => r.fip, "FIP"], ["k9", x.m["K/9"].n, r => r.k9, "K/9"], ["bb9", x.m["BB/9"].n, r => r.bb9, "BB/9"]]);
  const box = el("div"); p.append(box);
  const tab = () => {
    const c = cols.find(q => q[0] === teamSort[0]), rs = C.stableSortBy(d.teams, r => (C.ok(c[2](r)) ? teamSort[1] * c[2](r) : Infinity));
    box.innerHTML = "";
    const w = table([[esc(x.team), 1]].concat(cols.map(q => [`<button type="button" data-c="${q[0]}">${esc(q[1])}${q[0] === c[0] ? (teamSort[1] < 0 ? " ▼" : " ▲") : ""}</button>`])),
      rs.map(r => [[esc(tname(r.team))].concat(cols.map(q => { const v = q[2](r); return C.ok(v) ? esc(typeof q[3] === "string" ? num(q[3], v) : v.toFixed(q[3])) : x.dash; }))]));
    box.append(w);
    w.querySelectorAll("th button").forEach(b2 => { const k = b2.dataset.c; if (k === c[0]) b2.parentNode.setAttribute("aria-sort", teamSort[1] < 0 ? "descending" : "ascending");
      b2.onclick = () => { teamSort = k === c[0] ? [k, -teamSort[1]] : [k, ["era", "fip", "bb9"].includes(k) ? 1 : -1]; const sx = w.scrollLeft; tab(); box.firstChild.scrollLeft = sx; $(`[data-c="${k}"]`, box).focus({ preventScroll: true }); }; });
  };
  tab();
}
function buildTeam(p, d, x) {
  const teams = Object.keys(d.team_order).sort((a, b) => tname(a).localeCompare(tname(b), lang));
  const tm = teams.includes(S.tm) ? S.tm : teams.includes("LAD") ? "LAD" : teams[0];
  const byId = new Map(d.full.map(r => [r.id, r])), players = d.team_order[tm].map(i => byId.get(i));
  const def = C.lineupDefaults(players.map(q => q.name), COMMON.lineups[COMMON.lineup_key[tm] || tm] || {});
  const first = C.POSITIONS.map(o => players.find(q => q.name === def[o]).id);
  const saved = S.ls.split(".").map(Number), slots = saved.length === 9 && saved.every(i => players.some(q => q.id === i)) ? saved : first;
  p.append(el("div", "head", `<h1>${esc(x.buildHead(tname(tm)))}</h1>`), sel(x.pickTeam, teams.map(a => [a, tname(a)]), tm, (v, o) => go({ tm: v, ls: "" }, o)), note(x.buildNote));
  const uniq = [...new Set(slots)].map(i => byId.get(i)), dup = [...new Set(slots.filter((i, n) => slots.indexOf(i) !== n))];
  if (dup.length) p.append(el("p", "alert", esc(x.dup(dup.map(i => pname(byId.get(i))).join(ja() ? "、" : ", ")))));
  const mean = Object.fromEntries(BAT.map(m => [m, C.mean(uniq.map(q => q[m]))]));
  const w = table([[esc(x.pos), 1], [esc(x.player), 1]].concat(BAT.map(m => [esc(x.m[m].s)])),
    C.POSITIONS.map((o, i) => [[o, `<span data-s="${i}"></span>`].concat(BAT.map(m => esc(num(m, byId.get(slots[i])[m]))))]).concat([
      [["", esc(x.lineupAvg(uniq.length))].concat(BAT.map(m => { const z = mean[m] - d.roster_avg[m]; return `${esc(num(m, mean[m]))}<span class="d ${z >= 0 ? "up" : "dn"}">${esc(diff(m, z).replace(/\smph|ポイント|\spoints|時速|\skm/g, ""))}</span>`; })), "sum"],
      [["", esc(x.league)].concat(BAT.map(m => esc(num(m, d.roster_avg[m])))), "ref"]]));
  const opts = players.map(q => [q.id, pname(q)]);
  w.querySelectorAll("[data-s]").forEach(s => { const i = Number(s.dataset.s); s.replaceWith(sel(C.POSITIONS[i], opts, slots[i], (v, o) => { const n = slots.slice(); n[i] = Number(v); go({ tm, ls: n.join(".") }, Object.assign({ replace: true }, o)); }, true)); });
  w.classList.add("build"); p.append(w);
  behind(p, tname(tm), uniq, "avg_bat_speed");
  p.append(goto3d(x.team3d, uniq.slice(0, 6).map(q => q.id), "speed"));
  if (slots.join() !== first.join()) { const b = el("button", "linkb", esc(x.back)); b.type = "button"; b.onclick = () => go({ ls: "" }); p.append(b); }
  BAT.forEach(m => p.append(note(`${x.m[m].s === x.m[m].n ? x.m[m].n : `${x.m[m].s}（${x.m[m].n}）`.replace("（", ja() ? "（" : " (").replace("）", ja() ? "）" : ")")}${ja() ? "：" : ": "}${x.m[m].d}`)));
}

// ── WBC nations ──────────────────────────────────────────────────────────────
function pageWbc(p) {
  const d = D(), x = t(), ids = d.wbc.ids;
  const [oc, os] = S.w.split("~"), own = COMMON.countries.includes(oc) && os ? [...new Set(os.split("."))].map(Number).filter(i => ids[oc].bat.includes(i)).slice(0, 9) : [];
  const W = C.wbcTables(d.bat, d.pit, ids, own.length ? { [oc]: own } : null);
  const base = own.length ? C.wbcTables(d.bat, d.pit, ids, null) : W; // who is ranked depends on the full roster, not on the hand-picked nine
  const okC = new Set(base.full.filter(C.enough).map(r => r.country));
  const main = W.full.filter(r => okC.has(r.country)), few = C.stableSortBy(W.full.filter(r => !okC.has(r.country)), r => -(r.n_batters + r.n_pitchers));
  const bar = el("div", "bar"); bar.append(season()); p.append(bar);
  const f1 = v => (C.ok(v) ? v.toFixed(1) : x.dash);
  const sub = r => `${x.bat} ${f1(r.batting_score)}${ja() ? "　" : ", "}${x.pit} ${f1(r.pitching_score)}`;
  p.append(headline(x.wbcHead(S.y), cname(main[0].country), "", `<b>${f1(main[0].overall_score)}</b>${ja() ? "（" : " ("}${esc(sub(main[0]))}${ja() ? "）" : ")"}<br>${esc(x.wbcSub(main.length))}`), note(x.wbcNote(S.y)), el("section", "why", `<h2>${esc(x.why.made(cplain(main[0].country)))}</h2>${madeOf(W.cb[main[0].country], W.cp[main[0].country], main[0], main[1])}`));
  const nation = (r, i) => {
    const c = r.country, mine = own.length && oc === c, e = el("details", "nation"); e.dataset.k = `n${c}`;
    e.innerHTML = `<summary><span class="muted">${i === null ? "" : esc(x.places(i + 1))}</span><span>${esc(cname(c))}<small>${esc(sub(r))}<br>${esc(x.nb)} ${r.n_batters}${ja() ? "人・" : ", "}${esc(x.np)} ${r.n_pitchers}${ja() ? "人" : ""}</small></span><b>${C.ok(r.pitching_score) ? f1(r.overall_score) : x.dash}</b></summary>`;
    const b = el("div", "dbody"); e.append(b);
    const list = a => a.map(q => esc(pname(q))).join(ja() ? "、" : ", ") || x.dash;
    b.innerHTML = `${madeOf(W.cb[c], W.cp[c], r)}<p><b>${esc(x.batters)}</b> ${list(W.cb[c])}</p><p><b>${esc(x.pitchers)}</b> ${list(W.cp[c])}</p>`;
    b.append(goto3d(x.nation3d, C.topN(W.cb[c], "avg_bat_speed", 6).map(q => q.id), "speed"));
    if (ids[c].bat.length > 1) {
      b.append(el("p", "", `<b>${esc(x.wbcPick)}</b>`), note(x.wbcPickNote));
      const g = el("div", "chk"), cur = mine ? own : [];
      base.cb[c].forEach(q => { const l = el("label", "", `<input type="checkbox" data-f="k${q.id}"${cur.includes(q.id) ? " checked" : ""}${cur.length >= 9 && !cur.includes(q.id) ? " disabled" : ""}> ${esc(pname(q))}`);
        l.firstChild.onchange = ev => { const n = ev.target.checked ? cur.concat([q.id]) : cur.filter(z => z !== q.id); go({ w: n.length ? `${c}~${n.join(".")}` : "" }, { replace: true, focus: `[data-f="k${q.id}"]` }); }; g.append(l); });
      b.append(g);
      if (mine) { const r2 = el("button", "linkb", esc(x.wbcReset)); r2.type = "button"; r2.onclick = () => go({ w: "" }); b.append(r2); }
    }
    return e;
  };
  const cols = (rs, rank) => { const g = el("div", "nations"), h = Math.ceil(rs.length / 2), a = el("div"), b = el("div"); rs.forEach((r, i) => (i < h ? a : b).append(nation(r, rank ? i : null))); g.append(a, b); return g; };
  p.append(cols(main, true), note(x.score));
  p.append(el("h2", "", esc(x.scTitle)), note(x.scNote));
  chart(p, e => G.scatter(e, { xl: x.bat, yl: x.pit, label: x.scTitle, pts: main.map(r => ({ x: r.batting_score, y: r.pitching_score, label: cplain(r.country), tip: `${cplain(r.country)}\n${sub(r)}` })) }));
  if (few.length) p.append(el("h2", "", esc(x.wbcFew)), note(x.wbcFewNote), cols(few, false));
  const none = COMMON.countries.filter(c => !ids[c].bat.length);
  if (none.length) p.append(note(x.wbcNone + none.map(cplain).join(ja() ? "、" : ", ")));
}

// ── Start ────────────────────────────────────────────────────────────────────
async function boot() {
  hideTip = G.tooltips();
  document.querySelectorAll(".lang button").forEach(b => { b.onclick = () => { lang = b.dataset.lang; try { localStorage.setItem("bt_lang", lang); } catch (e) { /* storage blocked */ } if (COMMON) show(); else chrome(); $(".lang button:not([hidden])").focus(); }; });
  let tm; addEventListener("resize", () => { clearTimeout(tm); tm = setTimeout(() => resizers.forEach(f => f()), 120); });
  try {
    const r = await fetch("data/common.json");
    if (!r.ok) throw new Error(`common.json ${r.status}`);
    COMMON = await r.json();
  } catch (e) { fail(); return; }
  S = fromHash();
  addEventListener("popstate", () => { S = fromHash(); show(); });
  await show();
}
globalThis.show3d = () => play3d && play3d.api; // for the checks and the README pictures
addEventListener("DOMContentLoaded", boot);
