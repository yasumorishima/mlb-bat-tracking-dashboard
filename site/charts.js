/* Charts of the static site, drawn as HTML / SVG (no library). Colours come from style.css. */
(function (root) {
  "use strict";
  const C = root.BTCalc;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const wrap = s => esc(s).replace(/・/g, "・<wbr>"); // a long name breaks between its parts and is never cut
  const tickText = (v, step, u) => (v * (u === "%" ? 100 : 1)).toFixed(Math.max(0, -Math.floor(Math.log10(step * (u === "%" ? 100 : 1)) + 1e-9)));

  /* Ranked rows: a dot at the value, and a stem from the average line to the dot, so the length drawn
   * is the difference from the average whatever the axis starts at.
   * o = {rows: [{rank, label, sub, value, text, tip, on, id}], avg, avgText, unit, onPick, cls} */
  function lollipop(el, o) {
    const sc = C.scale(o.rows.map(r => r.value), o.avg, 4);
    const pct = v => (v - sc.lo) / (sc.hi - sc.lo) * 100;
    const a = pct(o.avg), tag = o.onPick ? "button" : "div";
    const head = `<div class="lp-row lp-head" aria-hidden="true"><span></span><span></span><span class="lp-track"><span class="lp-avg-t${a > 70 ? " r" : ""}" style="left:${a}%">${esc(o.avgText)}</span></span><span></span></div>`;
    const rows = o.rows.map(r => {
      const x = pct(r.value), up = r.value >= o.avg;
      return `<${tag} class="lp-row${r.on ? " on" : ""}"${o.onPick ? ` type="button" data-id="${esc(r.id)}"` : ""} data-tip="${esc(r.tip || "")}">
        <span class="lp-rank">${r.rank === undefined ? "" : esc(r.rank)}</span>
        <span class="lp-name"><span class="nm">${wrap(r.label)}</span>${r.sub ? `<small>${esc(r.sub)}</small>` : ""}</span>
        <span class="lp-track"><i class="lp-avg" style="left:${a}%"></i><i class="lp-stem ${up ? "up" : "dn"}" style="left:${Math.min(a, x)}%;width:${Math.abs(x - a)}%"></i><i class="lp-dot ${up ? "up" : "dn"}" style="left:${x}%"></i></span>
        <span class="lp-val">${esc(r.text)}</span></${tag}>`;
    }).join("");
    const axis = `<div class="lp-row lp-axis" aria-hidden="true"><span></span><span></span><span class="lp-track">${sc.ticks.map(v => `<span style="left:${pct(v)}%">${tickText(v, sc.step, o.unit)}</span>`).join("")}</span><span></span></div>`;
    el.className = `lp ${o.cls || ""}`;
    el.innerHTML = head + rows + axis;
    if (o.onPick) el.querySelectorAll("button.lp-row").forEach(b => b.addEventListener("click", () => o.onPick(Number(b.dataset.id))));
  }

  /* Where the selected players stand among everyone: one faint line per player, average, coloured dots. */
  function strip(el, o) { // {all: [..], avg, avgText, unit, marks: [{value, color, tip}]}
    const W = Math.max(260, el.clientWidth), H = 74, y0 = 24, y1 = 50, L = 10, R = W - 10;
    const sc = C.scale(o.all.concat(o.marks.map(m => m.value)), o.avg, 5);
    const x = v => L + (v - sc.lo) / (sc.hi - sc.lo) * (R - L);
    const ax = x(o.avg), anchor = ax < 70 ? "start" : ax > W - 70 ? "end" : "middle";
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.label)}">
      <g class="st-all">${o.all.map(v => `<line x1="${x(v).toFixed(1)}" x2="${x(v).toFixed(1)}" y1="${y0}" y2="${y1}"/>`).join("")}</g>
      <line class="st-avg" x1="${ax}" x2="${ax}" y1="${y0 - 6}" y2="${y1 + 4}"/><text class="t2" x="${ax}" y="12" text-anchor="${anchor}">${esc(o.avgText)}</text>
      ${sc.ticks.map(v => `<text class="t3" x="${x(v)}" y="${H - 4}" text-anchor="middle">${tickText(v, sc.step, o.unit)}</text>`).join("")}
      ${o.marks.map(m => `<circle class="mk" cx="${x(m.value)}" cy="${(y0 + y1) / 2}" r="7" fill="${m.color}" data-tip="${esc(m.tip)}"/>`).join("")}</svg>`;
  }

  /* Lines over the months; a missing month breaks the line. o = {months, avg: [..|null], avgText, series: [{name, color, values, tips}], monthText, unit} */
  function lines(el, o) {
    const W = Math.max(280, el.clientWidth), H = 270, L = 38, R = W - 14, T = 12, B = H - 26;
    const vals = o.series.flatMap(s => s.values).concat(o.avg).filter(C.ok), sc = C.scale(vals, null, 5);
    const x = i => (o.months.length > 1 ? L + 10 + i / (o.months.length - 1) * (R - L - 20) : (L + R) / 2), y = v => B - (v - sc.lo) / (sc.hi - sc.lo) * (B - T);
    const path = vs => { let d = "", pen = false; vs.forEach((v, i) => { if (!C.ok(v)) { pen = false; return; } d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; }); return d; };
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.label)}">
      ${sc.ticks.map(v => `<line class="grid" x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}"/><text class="t3" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${tickText(v, sc.step, o.unit)}</text>`).join("")}
      ${o.months.map((m, i) => `<text class="t3" x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(o.monthText(m))}</text>`).join("")}
      <path class="ln avg" d="${path(o.avg)}"/>
      ${o.series.map(s => `<path class="ln" stroke="${s.color}" d="${path(s.values)}"/>${s.values.map((v, i) => (C.ok(v) ? `<circle class="mk" cx="${x(i)}" cy="${y(v)}" r="5" fill="${s.color}" data-tip="${esc(s.tips[i])}"/>` : "")).join("")}`).join("")}</svg>`;
  }

  /* Labelled scatter. Labels are placed where they cover neither a dot nor another label; one that fits
   * nowhere is left to the tooltip and the table. o = {pts: [{x, y, label, tip}], xl, yl} */
  function scatter(el, o) {
    const W = Math.max(280, el.clientWidth), H = Math.min(440, Math.max(320, W * 0.62)), L = 44, R = W - 12, T = 12, B = H - 40;
    const sx = C.scale(o.pts.map(p => p.x), null, 5), sy = C.scale(o.pts.map(p => p.y), null, 5);
    const X = v => L + 8 + (v - sx.lo) / (sx.hi - sx.lo) * (R - L - 16), Y = v => B - 8 - (v - sy.lo) / (sy.hi - sy.lo) * (B - T - 16);
    const mx = X(C.mean(o.pts.map(p => p.x))), my = Y(C.mean(o.pts.map(p => p.y)));
    const cv = document.createElement("canvas").getContext("2d");
    cv.font = `12px ${getComputedStyle(document.body).fontFamily}`;
    const boxes = o.pts.map(p => [X(p.x) - 6, Y(p.y) - 6, X(p.x) + 6, Y(p.y) + 6]);
    const labels = o.pts.map((p, i) => {
      const w = cv.measureText(p.label).width, cx = X(p.x), cy = Y(p.y);
      for (const [lx, ly] of [[cx + 9, cy + 4], [cx - 9 - w, cy + 4], [cx - w / 2, cy - 10], [cx - w / 2, cy + 19], [cx + 6, cy - 8], [cx - 6 - w, cy - 8], [cx + 6, cy + 17], [cx - 6 - w, cy + 17]]) {
        const b = [lx - 1, ly - 11, lx + w + 1, ly + 3];
        if (b[0] < L || b[2] > R || b[1] < T || b[3] > B) continue;
        if (boxes.some((q, j) => j !== i && b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue;
        boxes.push(b);
        return `<text class="t1" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}">${esc(p.label)}</text>`;
      }
      return "";
    }).join("");
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.label)}">
      ${sx.ticks.map(v => `<line class="grid" x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${B}"/><text class="t3" x="${X(v)}" y="${B + 15}" text-anchor="middle">${tickText(v, sx.step)}</text>`).join("")}
      ${sy.ticks.map(v => `<line class="grid" x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="t3" x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${tickText(v, sy.step)}</text>`).join("")}
      <line class="mid" x1="${mx}" x2="${mx}" y1="${T}" y2="${B}"/><line class="mid" x1="${L}" x2="${R}" y1="${my}" y2="${my}"/>
      <text class="t2" x="${(L + R) / 2}" y="${H - 6}" text-anchor="middle">${esc(o.xl)}</text><text class="t2" transform="translate(12 ${(T + B) / 2}) rotate(-90)" text-anchor="middle">${esc(o.yl)}</text>
      ${o.pts.map(p => `<circle class="mk sc" cx="${X(p.x)}" cy="${Y(p.y)}" r="5.5" data-tip="${esc(p.tip)}"/>`).join("")}${labels}</svg>`;
  }

  /* One tooltip for every [data-tip] element (mouse, touch, keyboard focus). */
  function tooltips() {
    const tip = document.createElement("div");
    tip.id = "tip"; tip.hidden = true; document.body.appendChild(tip);
    const at = (t, x, y) => {
      if (!t || !t.dataset.tip) { tip.hidden = true; return; }
      tip.textContent = t.dataset.tip; tip.hidden = false;
      const w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, x + 12))}px`;
      tip.style.top = `${y - h - 12 < 6 ? y + 18 : y - h - 12}px`;
    };
    const find = e => (e.target.closest ? e.target.closest("[data-tip]") : null);
    document.addEventListener("pointermove", e => at(find(e), e.clientX, e.clientY));
    document.addEventListener("pointerdown", e => at(find(e), e.clientX, e.clientY));
    document.addEventListener("focusin", e => { const t = find(e); if (t && t.matches(":focus-visible")) { const r = t.getBoundingClientRect(); at(t, r.left + r.width / 2, r.top); } });
    document.addEventListener("focusout", () => { tip.hidden = true; });
    addEventListener("scroll", () => { tip.hidden = true; }, { passive: true });
    return () => { tip.hidden = true; };
  }
  root.BTCharts = { lollipop, strip, lines, scatter, tooltips, esc, wrap };
})(typeof globalThis !== "undefined" ? globalThis : this);
