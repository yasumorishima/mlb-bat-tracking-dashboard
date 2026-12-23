/* A swing as numbers: from what Hawk-Eye measured (bat speed, attack angle, direction, tilt, where the batter
 * stands and where the bat meets the ball) to the place of the bat at any moment. No drawing (stage.js) and no
 * page here; tests/site_swing_check.js runs it in Node.
 *
 * Feet. x: right as the catcher sees it, y: from the point of home plate to the pitcher, z: up.
 * Measured: at contact the sweet spot moves at the bat speed, `attack_angle` up or down, `attack_direction` to
 * the side (minus = pull), in a plane tilted by `swing_tilt`. Drawn: the rest of the way (one shape for all). */
(function (root) {
  "use strict";
  const RAD = Math.PI / 180, MPH = 5280 / 3600, FRONT = 17 / 12;              // front edge of home plate
  const R = 3.6, GRIP = 2.15, HEIGHT = 2.6;                                   // turn of the sweet spot, sweet spot to hands, height of the ball
  const BACK = 3.5, THRU = 3.3, P = 0.9, SLOW = 12;                           // radians before and after contact, how the bat gathers speed, slow motion
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const smooth = u => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };

  /* q: a batter's row {side, avg_bat_speed, attack_angle, attack_direction, swing_tilt, stand_x, stand_y, contact_y} (inches). */
  function make(q) {
    const s = q.side === "L" ? 1 : -1, v = q.avg_bat_speed * MPH, a = q.attack_angle * RAD, f = s * -(q.attack_direction || 0) * RAD, tilt = Math.max(q.swing_tilt, Math.abs(q.attack_angle) + 0.5) * RAD;
    const d = [Math.sin(f) * Math.cos(a), Math.cos(f) * Math.cos(a), Math.sin(a)];                       // way of the sweet spot at contact
    const e = [Math.cos(f), -Math.sin(f), 0], b = cross(e, d);                                          // two directions square to d
    const k = Math.min(1, Math.cos(tilt) / Math.cos(a)), t0 = Math.asin(k);
    let bat = null;                                                                                     // from the hands to the barrel
    for (const w of [t0, Math.PI - t0]) { const n = add([0, 0, 0].map((_, i) => e[i] * Math.cos(w)), b, Math.sin(w)), r = cross(n, d); for (const g of [1, -1]) { const c = r.map(z => z * g); if (c[0] * -s > 0 && c[2] < 0) bat = c; } }
    const hit = [0, FRONT + (q.contact_y || 0) / 12, HEIGHT], body = [s * (q.stand_x || 27.5) / 12, FRONT - (q.stand_y || 28) / 12], mid = add(hit, bat, -R);
    const w0 = v / R, T1 = (1 + P) * BACK / w0, T2 = 2 * THRU / w0;                                      // seconds before and after contact
    const o = { q, side: s, v, d, bat, hit, body, mid, T1, T2 };
    /* the angle turned at t seconds (0 = contact); the speed grows to the measured one, then dies away */
    o.turn = t => { if (t <= 0) { const u = Math.max(0, 1 + t / T1); return -BACK * (1 - Math.pow(u, 1 + P)); } const u = Math.min(1, t / T2); return THRU * (2 * u - u * u); };
    o.at = t => {
      const g = o.turn(t), c = Math.cos(g), z = Math.sin(g), axis = [0, 1, 2].map(i => c * bat[i] + z * d[i]), far = smooth((Math.abs(g) - 0.7) / 2);
      const m = [mid[0] + (body[0] * 0.95 - mid[0]) * far * 0.8, mid[1] + (body[1] + (g < 0 ? -0.5 : 0.6) - mid[1]) * far * 0.8, mid[2] + (4.6 - mid[2]) * far];
      if (g < 0) axis[2] += 1.25 * smooth((-g - 1.5) / 1.8); else axis[2] += 0.8 * smooth((g - 1.4) / 1.6);          // the barrel is up at the start and at the end
      const l = Math.hypot(...axis), u = axis.map(i => i / l), hands = add(m, u, R - GRIP); return { turn: g, axis: u, hands, sweet: add(hands, u, GRIP) };
    };
    return o;
  }
  /* Swings that start together: seconds from the start to each contact, in the time of the fastest = 1 (`first`). */
  function race(list) { const first = Math.min(...list.map(o => o.T1)); return { first, lag: list.map(o => o.T1 - first), end: Math.max(...list.map(o => o.T1 + o.T2)) }; }
  /* How far (cm) the sweet spot goes in a hundredth of a second at the measured speed. */
  const cm = mph => mph * MPH * 30.48 / 100;
  root.Swing = { make, race, cm, SLOW, FRONT, HEIGHT, MPH };
  if (typeof module !== "undefined") module.exports = root.Swing;
})(typeof globalThis !== "undefined" ? globalThis : this);
