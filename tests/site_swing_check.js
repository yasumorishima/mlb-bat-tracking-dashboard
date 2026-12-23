// The drawn swing has the measured numbers at contact (node tests/site_swing_check.js [season.json]); run by tests/test_site_data.py.
"use strict";
const assert = require("assert"), W = require("../site/swing.js"), C = require("../site/calc.js"), fs = require("fs"), DEG = 180 / Math.PI;
const d = JSON.parse(fs.readFileSync(process.argv[2])), rows = C.rows(d.batters), near = (a, b, e, m) => assert.ok(Math.abs(a - b) < e, `${m}: ${a} ${b}`);
for (const q of rows) {
  const o = W.make(q), h = 1e-6, a = o.at(-h).sweet, b = o.at(h).sweet, v = b.map((z, i) => (z - a[i]) / (2 * h)), sp = Math.hypot(...v), n = `${q.name}`, s = q.side === "L" ? 1 : -1;
  near(sp / W.MPH, q.avg_bat_speed, 0.05, n + " speed"); near(Math.asin(v[2] / sp) * DEG, q.attack_angle, 0.05, n + " attack angle"); near(-s * Math.atan2(v[0], v[1]) * DEG, q.attack_direction, 0.05, n + " direction");
  // the plane of the path just around contact
  const p = [-0.004, 0, 0.004].map(t => o.at(t).sweet), u = p[1].map((z, i) => z - p[0][i]), w = p[2].map((z, i) => z - p[1][i]), c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  near(Math.acos(Math.abs(c[2]) / Math.hypot(...c)) * DEG, Math.max(q.swing_tilt, Math.abs(q.attack_angle) + 0.5), 0.1, n + " tilt");
  near(o.at(0).sweet[1] - o.body[1], (q.contact_y + q.stand_y) / 12, 1e-6, n + " contact in front of the body"); near(o.body[0] * s * 12, q.stand_x, 1e-6, n + " stands"); assert.ok(o.at(0).hands[0] * s > 0.5, n + " hands on the batter's side");
  for (let t = -o.T1; t <= o.T2; t += (o.T1 + o.T2) / 60) { const z = o.at(t); assert.ok(z.sweet.concat(z.hands).every(Number.isFinite) && z.sweet[2] > 0.4, n + " bat above the ground " + t.toFixed(3) + " " + z.sweet); }
  assert.ok(o.T1 > 0.1 && o.T1 < 0.4, n + " time " + o.T1);
}
const by = rows.slice().sort((a, b) => b.avg_bat_speed - a.avg_bat_speed).map(W.make), r = W.race(by); assert.strictEqual(r.lag[0], 0); for (let i = 1; i < by.length; i++) assert.ok(r.lag[i] >= r.lag[i - 1]);   // the faster bat arrives first
near(W.cm(100), 44.704, 0.001, "cm"); console.log("ok", rows.length);
