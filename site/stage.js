/* The swings of swing.js in 3D, side by side. three.js r170 (MIT) is in vendor/.
 * One stage for the page: Stage.on(host) moves it, load(list, view) puts players on it. */
import * as T from "./vendor/three.module.min.js";
import { backdrop } from "./backdrop.js";
const W = window.Swing, v3 = (x, y, z) => new T.Vector3(x, z, -y), V = p => v3(p[0], p[1], p[2]), DOWN = new T.Vector3(0, -1, 0), UP = new T.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = u => u * u * (3 - 2 * u), RAD = Math.PI / 180;
const lam = (color, o) => new T.MeshLambertMaterial({ color, ...o }), flatM = (color, o) => new T.MeshBasicMaterial({ color, ...o });
function canvas(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

/* A batter: a simple figure whose hands follow the bat. */
function batter(color) {
  const g = new T.Group(), skin = lam("#d9a47c"), S = lam(color), P = lam("#e9edf4"), D = lam("#1c2333");
  const limb = (r, l, m, x, y) => { const p = new T.Group(), q = new T.Mesh(new T.CapsuleGeometry(r, l, 6, 12), m); q.position.y = -l / 2 - r * 0.4; p.position.set(x, y, 0); p.add(q); g.add(p); return p; };
  const top = new T.Group(); g.add(top); const chest = new T.Mesh(new T.CapsuleGeometry(0.66, 1.15, 6, 18), S); chest.position.y = 4.1; chest.scale.z = 0.7; top.add(chest); const belt = new T.Mesh(new T.CylinderGeometry(0.62, 0.6, 0.22, 18), D); belt.position.y = 3.2; belt.scale.z = 0.72; g.add(belt);
  const head = new T.Group(); head.position.y = 5.72; const face = new T.Mesh(new T.SphereGeometry(0.44, 20, 16), skin); head.add(face); const helm = new T.Mesh(new T.SphereGeometry(0.52, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), S); helm.position.y = 0.06; head.add(helm); const brim = new T.Mesh(new T.CylinderGeometry(0.4, 0.42, 0.06, 16), S); brim.position.set(0, 0.1, 0.42); head.add(brim); g.add(head);
  const legs = [limb(0.33, 2.15, P, 0.42, 3.05), limb(0.33, 2.15, P, -0.42, 3.05)], arms = [limb(0.2, 1.6, S, 0.78, 4.85), limb(0.2, 1.6, S, -0.78, 4.85)], shoes = legs.map(l => { const s = new T.Mesh(new T.CapsuleGeometry(0.2, 0.5, 4, 10), D); s.rotation.x = Math.PI / 2; s.position.set(0, -2.75, 0.18); l.add(s); return s; });
  const reach = (arm, w) => { g.updateMatrixWorld(); const q = g.worldToLocal(w.clone()).sub(arm.position), l = q.length(); arm.quaternion.setFromUnitVectors(DOWN, q.divideScalar(l)); arm.scale.y = clamp(l / 1.95, 0.5, 1.45); };
  const hands = [0, 1].map(() => { const m = new T.Mesh(new T.SphereGeometry(0.2, 12, 10), D); return m; });
  return { g, top, head, legs, arms, reach, hands, shoes };
}
function bat(color) { // lies along +y, the hands at 0
  const p = [[0.075, -0.42], [0.085, -0.38], [0.048, -0.32], [0.046, 0.6], [0.075, 1.1], [0.115, 1.7], [0.12, 2.35], [0.09, 2.42], [0, 2.43]].map(a => new T.Vector2(a[0], a[1])), g = new T.Group();
  g.add(new T.Mesh(new T.LatheGeometry(p, 16), lam(color))); return g;
}
function ribbon(color) { // the way of the bat, drawn up to where it is
  const N = 90, geo = new T.BufferGeometry(), pos = new Float32Array((N + 1) * 6), a = new Float32Array((N + 1) * 2), ix = []; for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("alpha", new T.BufferAttribute(a, 1)); geo.setIndex(ix);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { c: { value: new T.Color(color) } }, vertexShader: "attribute float alpha; varying float a; void main(){ a=alpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "uniform vec3 c; varying float a; void main(){ gl_FragColor=vec4(c,a); }" }), mesh = new T.Mesh(geo, m); mesh.frustumCulled = false;
  mesh.userData.to = (o, t) => { const t0 = -o.T1; for (let i = 0; i <= N; i++) { const s = t0 + (t - t0) * i / N, z = o.at(s), q = V(z.sweet), h = V([0, 1, 2].map(k => z.sweet[k] - z.axis[k] * 0.55)); pos.set([q.x, q.y, q.z, h.x, h.y, h.z], i * 6); const k = clamp(1 - (t - s) / 0.09, 0.1, 1); a[i * 2] = 0.8 * k; a[i * 2 + 1] = 0.03; } geo.attributes.position.needsUpdate = geo.attributes.alpha.needsUpdate = true; };
  return mesh;
}
const rnd = (n => () => (n = (n * 16807) % 2147483647) / 2147483647)(20260401);
const line = (pts, r, color, o) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), Math.max(8, pts.length * 2), r, 8), flatM(color, o));
function arrow(from, dir, len, color) { const g = new T.Group(), d = dir.clone().normalize(), b = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, len - 0.4, 10), flatM(color)), h = new T.Mesh(new T.ConeGeometry(0.17, 0.42, 14), flatM(color)); b.position.y = (len - 0.4) / 2; h.position.y = len - 0.2; g.add(b, h); g.position.copy(from); g.quaternion.setFromUnitVectors(UP, d); return g; }

const sky = (a, b, c0, m) => canvas(4, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(m, b); g.addColorStop(1, c0); c.fillStyle = g; c.fillRect(0, 0, w, h); });
// the ballpark follows the page: night game on the dark page, day game on the light one
const day = () => document.documentElement.dataset.theme === "light";
class Stage {
  constructor() {
    this.r = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }); this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.el = this.r.domElement;
    const s = this.s = new T.Scene(); this.cam = new T.PerspectiveCamera(34, 1.6, 0.3, 12000); this.look = new T.Vector3(); this.eye = new T.Vector3(); this.lanes = []; this.view = "speed"; this.yaw = this.pitch = 0; this.zoom = 1; this.t = 0; this.on = false;
    s.fog = new T.Fog("#1b3a34", 60, 190);
    const up = new T.HemisphereLight("#e8efff", "#58634c", 2); s.add(up); const sun = new T.DirectionalLight("#fff3d8", 2); sun.position.set(-18, 40, -30); s.add(sun); const back = new T.DirectionalLight("#8fb4ff", 1); back.position.set(20, 25, 35); s.add(back);
    const grass = canvas(512, 512, (c, w, h) => { c.fillStyle = "#2f7a3b"; c.fillRect(0, 0, w, h); c.fillStyle = "#2a6f36"; c.fillRect(0, 0, w / 2, h); for (let i = 0; i < 9000; i++) { c.fillStyle = i % 2 ? "rgba(255,255,255,.03)" : "rgba(0,0,0,.05)"; c.fillRect(rnd() * w, rnd() * h, 1, 2); } }); grass.wrapS = grass.wrapT = T.RepeatWrapping; grass.repeat.set(16, 16);
    const f = new T.Mesh(new T.CircleGeometry(130, 48), lam("#fff", { map: grass })); f.rotation.x = -Math.PI / 2; f.position.y = -0.02; const usual = new T.Group(); s.add(usual); usual.add(f); this.real = backdrop(s, 1, [0, 0], usual, 24); 
    // wall and stands around, far away
    const stands = base => { const x = canvas(1024, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); const k = ["#e9e4da", "#c9d3e6", "#d4574c", "#3f6fc4", "#f0c14b", "#8d99b3", "#5b6780"]; for (let y = 6; y < h; y += 13) for (let x = 3; x < w; x += 8) { if (rnd() < 0.15 || x % 256 < 12) continue; c.fillStyle = "#b98f70"; c.fillRect(x + 2, y - 1, 3, 3); c.fillStyle = k[Math.floor(rnd() * k.length)]; c.fillRect(x, y + 2, 7, 7); } }); x.wrapS = T.RepeatWrapping; x.repeat.set(9, 1); return x; }, crowd = stands("#141c30"), noonCrowd = stands("#8b97ad");
    const tint = [], ring = (r0, r1, z0, z1, m, d) => { if (d) tint.push([m, `#${m.color.getHexString()}`, d, m.map && noonCrowd, m.map]); const g = new T.CylinderGeometry(r1, r0, z1 - z0, 72, 1, true), q = new T.Mesh(g, m); q.position.y = (z0 + z1) / 2; usual.add(q); }; const B2 = { side: T.BackSide, fog: false };
    ring(118, 118, 0, 9, flatM("#17406b", B2), "#1f5f9e"); ring(118.1, 118.6, 9, 9.7, flatM("#ffd23f", B2)); ring(119, 152, 9.6, 40, flatM("#8b94ab", { ...B2, map: crowd }), "#e6e9f0"); ring(152, 152, 40, 45, flatM("#1f3157", B2), "#5b7fb0"); ring(152, 185, 45, 72, flatM("#5a647d", { ...B2, map: crowd }), "#c9d0dd");
    for (let i = 0; i < 10; i++) { const a = (i + 0.5) * Math.PI / 5, m = new T.Mesh(new T.BoxGeometry(24, 4, 1), flatM("#fffbe8", { fog: false })); m.position.set(180 * Math.sin(a), 84, 180 * Math.cos(a)); m.lookAt(0, 20, 0); usual.add(m); }
    const dusk = sky("#0a1022", "#1a2c55", "#101a33", 0.5), noon = sky("#3585d6", "#79b6ec", "#bfdff5", 0.5);
    const light = () => { const d = day(); s.background = d ? noon : dusk; this.real.light(d); const f = this.real.park; s.fog.near = f ? 1400 : 60; s.fog.far = f ? 9000 : 190; s.fog.color.set(f ? (d ? "#b9dcf4" : "#24406c") : d ? "#8fc4a0" : "#1b3a34"); up.intensity = d ? 2.6 : 2; sun.intensity = d ? 2.6 : 2; tint.forEach(([m, a, b, x, y]) => { m.color.set(d ? b : a); if (x) m.map = d ? x : y; }); }; this.light = light; light(); addEventListener("themechange", () => { light(); this.draw(0); });
    this.live = new T.Group(); s.add(this.live); this.drag();
    this.ro = new ResizeObserver(() => { this.size(); this.draw(0); });
  }
  /* The real ballpark around the players (Parks.get), or the usual one. */
  place(f) { this.real.show(f); this.light(); this.draw(0); }
  move(host) { if (this.host === host && this.el.parentNode === host) return; this.ro.disconnect(); this.host = host; host.prepend(this.el); this.ro.observe(host); this.size(); }
  size() { const w = this.host.clientWidth || 640, h = this.host.clientHeight || 400; this.r.setSize(w, h, false); this.cam.aspect = w * (this.rows || 1) / h; this.cam.updateProjectionMatrix(); this.cut = true; }
  drag() {
    let p = null; const el = this.el; el.style.touchAction = "pan-y"; el.addEventListener("pointerdown", e => { p = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); });
    el.addEventListener("pointermove", e => { if (!p) return; this.yaw -= (e.clientX - p[0]) * 0.008; if (e.pointerType === "mouse") this.pitch = clamp(this.pitch + (e.clientY - p[1]) * 0.005, -0.4, 1.1); p = [e.clientX, e.clientY]; this.cut = true; this.draw(0); }); for (const k of ["pointerup", "pointercancel"]) el.addEventListener(k, () => { p = null; });
  }
  closer(k) { this.zoom = clamp(this.zoom * k, 0.5, 1.7); this.cut = true; this.draw(0); }
  /* list: [{o: Swing.make(row), color, plain: true for the average}]; together: everybody at one plate (two players). */
  load(list, view, { cols = list.length, rows = 1, gap = 9, near = 0 } = {}) {
    this.live.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); this.live.clear(); this.view = view; this.race = W.race(list.map(q => q.o)); this.D = view === "speed" ? this.race.end : Math.max(...list.map(q => q.o.T1)); this.held = view !== "speed"; this.gap = gap; this.near = near; this.cols = cols; this.rows = rows; this.size();
    this.back = view === "speed" && !!this.real.park; // in a real ballpark the speed is seen from behind the plate, with the field and the town in the picture
    const from = this.from = -list[0].o.side; // seen from the side, the players stand one behind the other
    this.lanes = list.map((q, i) => { const row = Math.floor(i / cols), n = Math.min(cols, list.length - row * cols), k = (i - row * cols - (n - 1) / 2) * this.gap, L = view === "angle" ? this.lane(q, 0, k * from) : this.lane(q, this.back ? k : -k, 0); L.row = row; return L; }); this.yaw = this.pitch = 0; this.zoom = 1; this.cut = true; this.at(0);
  }
  lane({ o, color }, x, y) {
    const g = new T.Group(); if (this.view !== "angle") x -= o.side * (this.back ? 2.3 : 1.2); g.position.copy(v3(x, y, 0)); this.live.add(g); const add = (...m) => { g.add(...m); return m[0]; }, B = batter(color), K = bat("#e0ac68"); add(B.g, K, ...B.hands);
    const floor = (w, h, px, y, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), flatM(c)); m.rotation.x = -Math.PI / 2; m.position.copy(v3(px, y, 0.03)); add(m); };
    const dirt = new T.Mesh(new T.CircleGeometry(Math.min(6.4, this.gap * 0.62), 40), lam("#a9683f")); dirt.rotation.x = -Math.PI / 2; dirt.position.copy(v3(0, 0.7, (x + y) * 0.0004 + 0.02)); add(dirt);
    const s = o.side, bx = s * 0.71 + s * 0.5; for (const y of [-2.29, 3.71]) floor(s ? 3.2 : 3, 0.18, bx + s * 1.6, y, "#e8e4da"); for (const e of [0, 3.2]) floor(0.18, 6, bx + s * e, 0.71, "#e8e4da");
    const h = new T.Shape(); h.moveTo(-0.71, 1.417); h.lineTo(0.71, 1.417); h.lineTo(0.71, 0.71); h.lineTo(0, 0); h.lineTo(-0.71, 0.71); const hp = new T.Mesh(new T.ShapeGeometry(h), flatM("#fff")); hp.rotation.x = -Math.PI / 2; hp.position.y = 0.045; add(hp);
    const sh = new T.Mesh(new T.CircleGeometry(1.5, 24), flatM("#000", { transparent: true, opacity: 0.3, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.copy(v3(o.body[0], o.body[1], 0.04)); add(sh);
    const trail = add(ribbon(color)), ball = add(new T.Mesh(new T.SphereGeometry(0.13, 18, 14), flatM("#fff"))), glow = add(new T.Mesh(new T.SphereGeometry(0.42, 18, 14), flatM(color, { transparent: true, opacity: 0, depthWrite: false })));
    // the marks that explain a number: shown once the bat has met the ball
    const M = { angle: new T.Group(), tilt: new T.Group(), place: new T.Group() }, hit = V(o.hit), F = W.FRONT; Object.values(M).forEach(m => add(m));
    { const n = 14, fan = new T.Shape(), L = 4.4, yaw = Math.atan2(o.d[0], o.d[1]); fan.moveTo(0, 0); for (let i = 0; i <= n; i++) { const a = (5 + 15 * i / n) * RAD; fan.lineTo(L * Math.cos(a), L * Math.sin(a)); } const fm = new T.Mesh(new T.ShapeGeometry(fan), flatM("#5be29a", { transparent: true, opacity: 0.42, side: T.DoubleSide, depthWrite: false })); const w = new T.Group(); w.add(fm); fm.rotation.y = Math.PI / 2 - yaw; w.position.copy(hit); M.angle.add(w); const flat = V([Math.sin(yaw), Math.cos(yaw), 0]); M.angle.add(line([hit.clone(), hit.clone().addScaledVector(flat, L)], 0.025, "#c9d3e6", { transparent: true, opacity: 0.7 }), arrow(hit, V(o.d), 4.7, color)); }
    { const ring = [], C = o.mid; for (let i = -26; i <= 26; i++) { const a = i / 26 * 2.2; ring.push(V([0, 1, 2].map(k => C[k] + 3.9 * (Math.cos(a) * o.bat[k] + Math.sin(a) * o.d[k])))); } const pos = [], ix = []; const c0 = V(C); pos.push(c0.x, c0.y, c0.z); ring.forEach(p => pos.push(p.x, p.y, p.z)); for (let i = 1; i < ring.length; i++) ix.push(0, i, i + 1); const e = new T.BufferGeometry(); e.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); e.setIndex(ix); M.tilt.add(new T.Mesh(e, flatM(color, { transparent: true, opacity: 0.32, side: T.DoubleSide, depthWrite: false })), line(ring, 0.045, color));
      const down = o.bat, low = V([0, 1, 2].map(k => C[k] + 3.9 * down[k])), h0 = Math.hypot(down[0], down[1]); M.tilt.add(line([low.clone(), low.clone().add(v3(-down[0] / h0 * 4.6, -down[1] / h0 * 4.6, 0))], 0.03, "#fff", { transparent: true, opacity: 0.8 })); }
    { const z = 0.07, X = o.body, Hy = o.hit[1]; M.place.add(line([v3(-0.9, Hy, z), v3(s * 0.9 + X[0], Hy, z)], 0.05, color), line([v3(-1.3, F, z), v3(s * 0.9 + X[0], F, z)], 0.03, "#fff"), line([v3(X[0], X[1], z), v3(X[0], Hy, z)], 0.05, color)); const p = new T.Mesh(new T.CircleGeometry(0.3, 24), flatM(color)); p.rotation.x = -Math.PI / 2; p.position.copy(v3(0, Hy, z + 0.02)); M.place.add(p); const w = v3(0, Hy, 0.05); M.place.add(line([w, hit.clone()], 0.02, "#fff", { transparent: true, opacity: 0.6 })); }
    return { g, o, color, B, K, trail, ball, glow, M };
  }
  /* t: real seconds since everybody started. */
  at(t) {
    this.t = clamp(t, 0, this.D);
    for (const L of this.lanes) {
      const { o, B, K } = L, u = clamp(this.t - o.T1, -o.T1, this.held ? 0 : o.T2), z = o.at(u), s = o.side, h = V(z.hands), ax = V(z.axis), p = clamp((this.t + 0.02) / o.T1, 0, 1), k = ease(p), done = u > -1e-9;
      K.position.copy(h); K.quaternion.setFromUnitVectors(UP, ax); B.hands[0].position.copy(h).addScaledVector(ax, -0.12); B.hands[1].position.copy(h).addScaledVector(ax, 0.22);
      // the body turns from the plate side to the pitcher and the front foot steps
      B.g.position.copy(v3(o.body[0], o.body[1], 0)); B.g.rotation.y = -s * Math.PI / 2; const turn = s * (1.35 * k - 0.25 * (1 - k) + (done ? 0.15 : 0)); B.top.rotation.y = turn; const T0 = B.top.rotation.y;
      B.arms.forEach((a, i) => { const x = i ? -0.78 : 0.78; a.position.set(x * Math.cos(T0), 4.85, -x * Math.sin(T0)); B.reach(a, new T.Vector3().copy(h).applyMatrix4(L.g.matrixWorld)); }); B.head.rotation.y = s * 1.15 - s * 0.7 * k; B.top.rotation.z = 0;
      const front = s > 0 ? B.legs[1] : B.legs[0], rear = s > 0 ? B.legs[0] : B.legs[1], f = s > 0 ? -1 : 1, lift = Math.sin(Math.PI * clamp(p * 1.6, 0, 1)); front.rotation.z = f * (0.2 + 0.18 * clamp(p * 1.6, 0, 1)); front.rotation.x = -0.5 * lift; rear.rotation.z = -f * 0.26; rear.rotation.y = f * 0.8 * k;
      L.trail.userData.to(o, u); const q = L.ball; if (!done) { const back = -u; q.position.copy(V([0, o.hit[1] + back * 128, o.hit[2] + back * 9])); } else { const e = V(o.d); q.position.copy(V(o.hit)).addScaledVector(e, u * 150); q.position.y += u * 6; }
      const flash = done ? (this.held ? 0.25 : clamp(1 - u / 0.05, 0, 1)) : 0; L.glow.position.copy(V(o.hit)); L.glow.material.opacity = 0.75 * flash; L.glow.scale.setScalar(this.held ? 0.7 : 1 + (1 - flash) * 1.6); for (const [n, m] of Object.entries(L.M)) m.visible = this.view === n && done;
    }
  }
  camera(dt) {
    const n = this.cols, w = (n - 1) * this.gap, asp = this.cam.aspect, H = Math.tan(this.cam.fov * RAD / 2), fit = (wide, tall) => Math.max(wide / 2 / (H * asp), tall / 2 / H), one = this.lanes[0] ? this.lanes[0].o.side : -1, same = this.lanes.every(l => l.o.side === one) ? one : 0;
    let look, a, up, d;
    if (this.view === "angle") { look = [0, 1.2, 3.4]; a = this.from * Math.PI / 2; up = 0.07; d = fit(w + 11 - this.near, 8.4) + 3; }
    else if (this.view === "tilt") { look = [0, 1, 3.7]; a = 0; up = 0.06; d = fit(w + 11 - this.near, 9.2); }
    else if (this.view === "place") { look = [0, 0.2, 1.4]; a = 0; up = 1.02; d = fit(w + 9.5 - this.near, 9.5) + 3; }
    else { look = [0, 1, n > 1 ? 3.7 : 3.4]; a = this.back ? Math.PI + (n > 1 ? 0.1 : same * 0.4) : n > 1 ? 0.12 : -same * 0.55; up = this.back ? 0.17 : 0.24; d = fit(w + 9 - this.near, 8.8); }
    a += this.yaw; up = clamp(up + this.pitch, 0.02, 1.45); d *= this.zoom * 1.04; const L = v3(...look), E = v3(look[0] + d * Math.sin(a) * Math.cos(up), look[1] + d * Math.cos(a) * Math.cos(up), Math.max(0.5, look[2] + d * Math.sin(up))), k = this.cut ? 1 : 1 - Math.exp(-dt * 5); this.cut = false; this.eye.lerp(E, k); this.look.lerp(L, k); this.cam.position.copy(this.eye); this.real.eye(this.cam.position); this.cam.lookAt(this.look);
  }
  draw(dt = 0.016) { if (!this.host || !this.lanes.length || !this.host.clientHeight) return; /* no room yet: page being changed */ this.camera(dt); const w = this.host.clientWidth, h = this.host.clientHeight / this.rows; this.r.setScissorTest(this.rows > 1);
    for (let i = 0; i < this.rows; i++) { this.lanes.forEach(l => { l.g.visible = l.row === i; }); const y = (this.rows - 1 - i) * h; this.r.setViewport(0, y, w, h); this.r.setScissor(0, y, w, h - (i ? 3 : 0)); this.r.render(this.s, this.cam); } if (this.after) this.after(); }
  /* Where a point (feet) of player i is on the picture, in px. */
  spot(i, p) { const L = this.lanes[i], v = V(p).add(L.g.position), h = this.host.clientHeight / this.rows; v.project(this.cam); return [(v.x + 1) / 2 * this.host.clientWidth, (1 - v.y) / 2 * h + L.row * h, L.row * h]; }
}
let S = null; export const stage = () => S || (S = new Stage());
