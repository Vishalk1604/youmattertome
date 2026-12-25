// The skeleton of the couple, the same sums as in the mod (mod/src/ours/avatars/rig): joints in, one matrix per bone out.
// One unit is a pixel, 16 to a block. Feet stand on y = 0, yaw 0 looks along +z, the left hand is at +x. tools/mc/Avatars.java says which corner belongs to which bone.
const { sin, cos, min, max, sqrt, atan2, hypot, abs, PI } = Math, RAD = PI / 180;
const NAMES = 'HIPS WAIST CHEST HEAD L_COLLAR L_SHOULDER L_ELBOW L_WRIST R_COLLAR R_SHOULDER R_ELBOW R_WRIST L_THIGH L_KNEE L_ANKLE R_THIGH R_KNEE R_ANKLE'.split(' '), J = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const BEND = NAMES.map((n) => (/^(HIPS|WAIST|CHEST|HEAD|._KNEE)$/.test(n) ? 1 : -1)), SIDE = NAMES.map((n) => (n[1] === '_' && n[0] === 'R' ? -1 : 1));
export const BONES = 80;

// ---- turns are [x, y, z, w]
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const X = (a) => [sin(a / 2), 0, 0, cos(a / 2)], Y = (a) => [0, sin(a / 2), 0, cos(a / 2)], Z = (a) => [0, 0, sin(a / 2), cos(a / 2)], back = (q) => [-q[0], -q[1], -q[2], q[3]];
const turn = (q, x, y, z) => { const a = 2 * (q[1] * z - q[2] * y), b = 2 * (q[2] * x - q[0] * z), c = 2 * (q[0] * y - q[1] * x); return [x + q[3] * a + q[1] * c - q[2] * b, y + q[3] * b + q[2] * a - q[0] * c, z + q[3] * c + q[0] * b - q[1] * a]; };
const slerp = (a, b, k) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1, u = 1 - k, v = k; if (d < 0) { d = -d; s = -1; } if (1 - d > 1e-6) { const n = sqrt(1 - d * d), o = atan2(n, d); u = sin(u * o) / n; v = sin(v * o) / n; } v *= s; return [a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v, a[3] * u + b[3] * v]; };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], by = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => by(a, 1 / (hypot(...a) || 1));
const smooth = (x) => { x = max(0, min(1, x)); return x * x * (3 - 2 * x); }, ease = (t, a, b) => { const x = max(0, min(1, (t - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10); }, bump = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d));

/** joint angles in degrees (bend, turn, tilt) to a turn; the right side is mirrored */
const angles = (j, a) => { const m = SIDE[j]; return mul(mul(Z(a[2] * m * RAD), Y(a[1] * m * RAD)), X(a[0] * BEND[j] * RAD)); };
class Pose {
  constructor(scale = 1) { this.scale = scale; this.off = [0, 0, 0]; this.yaw = 0; this.q = NAMES.map(() => [0, 0, 0, 1]); }
  rest(off, yaw) { this.off = off; this.yaw = yaw; for (const q of this.q) { q[0] = q[1] = q[2] = 0; q[3] = 1; } }
  rot(n, bend, side, tilt) { this.q[J[n]] = angles(J[n], [bend, side, tilt]); }
  on(n, q) { this.q[J[n]] = mul(this.q[J[n]], q); } // turned in its own space
  over(n, q) { this.q[J[n]] = mul(q, this.q[J[n]]); } // turned from outside
}
/** part of a turn, from none (0) to all of it (1), prepared once per joint */
const share = (q) => { const s = q[3] < 0 ? -1 : 1, n = hypot(q[0], q[1], q[2]); return n < 1e-7 ? null : { a: [(q[0] * s) / n, (q[1] * s) / n, (q[2] * s) / n], o: atan2(n, abs(q[3])) }; }, some = (b, s, k) => { if (!s || k <= 0) return b; const o = s.o * k, n = sin(o); return mul(b, [s.a[0] * n, s.a[1] * n, s.a[2] * n, cos(o)]); };
const rings = () => Array.from({ length: 13 }, () => ({ p: [0, 0, 0], r: [0, 0, 0, 1] }));
class Rig {
  constructor() { this.torso = rings(); this.lArm = rings(); this.rArm = rings(); this.lLeg = rings(); this.rLeg = rings(); this.head = { p: [0, 0, 0], r: [0, 0, 0, 1] }; }
  /** 13 slices along a limb that bends softly at two joints */
  chain(out, start, base, dir, from, q1, s1, w1, q2, s2, w2) {
    const a = share(q1), b = share(q2), at = (s) => some(some(base, a, smooth((s - s1 + w1) / (2 * w1))), b, smooth((s - s2 + w2) / (2 * w2))); let p = add(start, turn(base, 0, dir * from, 0)), s = from;
    for (let i = 0; i < 13; i++) { out[i].r = at(s); out[i].p = p; if (i < 12) for (let k = 0; k < 4; k++) { p = add(p, turn(at(s + 0.125), 0, dir / 4, 0)); s += 0.25; } }
  }
  solve(p) {
    const q = p.q; this.scale = p.scale; const base = (this.hip = mul(Y(p.yaw), q[J.HIPS])), at = [p.off[0] / p.scale, 12 + p.off[1] / p.scale, p.off[2] / p.scale]; this.chain(this.torso, at, base, 1, 0, q[J.WAIST], 4, 2.5, q[J.CHEST], 8, 2.5); this.chest = this.torso[10].r; const t = this.torso[12]; this.head = { p: t.p, r: mul(t.r, q[J.HEAD]) };
    this.lHip = add(at, turn(base, 2, 0, 0)); this.rHip = add(at, turn(base, -2, 0, 0)); this.leg(p, true); this.leg(p, false); this.arm(p, true); this.arm(p, false); return this;
  }
  leg(p, l) { const q = p.q; this.chain(l ? this.lLeg : this.rLeg, l ? this.lHip : this.rHip, mul(this.hip, q[l ? J.L_THIGH : J.R_THIGH]), -1, 0, q[l ? J.L_KNEE : J.R_KNEE], 6, 2, q[l ? J.L_ANKLE : J.R_ANKLE], 10, 1); }
  arm(p, l) { const q = p.q, c = mul(this.chest, q[l ? J.L_COLLAR : J.R_COLLAR]), s = add(this.torso[10].p, turn(c, l ? 5 : -5, 0, 0)); if (l) this.lShoulder = s; else this.rShoulder = s; this.chain(l ? this.lArm : this.rArm, s, mul(c, q[l ? J.L_SHOULDER : J.R_SHOULDER]), -1, -2, q[l ? J.L_ELBOW : J.R_ELBOW], 4, 2, q[l ? J.L_WRIST : J.R_WRIST], 8, 1); }
  /** bends an arm or a leg so that its end touches a point; the elbow or knee points towards the pole */
  reach(p, isArm, l, target, pole) {
    const mid = isArm ? 4 : 6, rest = isArm ? 3 : 2, dir = isArm ? 1 : -1, root = isArm ? (l ? this.lShoulder : this.rShoulder) : l ? this.lHip : this.rHip; let d = sub(by(target, 1 / this.scale), root); const len = hypot(...d); let y, z, ey, ez;
    const plane = (a) => { y = 2 - mid; z = 0; for (let i = 0; i < 16; i++) { const x = (i + 0.5) / 16, t = a * x * x * (3 - 2 * x); y -= cos(t) * 0.25; z += sin(t) * 0.25 * dir; if (i === 7) { ey = y; ez = z; } } y -= cos(a) * rest; z += sin(a) * rest * dir; };
    let lo = 0, hi = PI * 0.83; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; plane(m); if (y * y + z * z > len * len) lo = m; else hi = m; } const a = (lo + hi) / 2; plane(a); d = len < 1e-3 ? [0, -1, 0] : by(d, 1 / len);
    const h = unit([0, y, z]); let e = [0, ey, ez]; e = sub(e, by(h, dot(e, h))); if (hypot(...e) < 0.05) e = sub([0, 0, -dir], by(h, -dir * h[2])); e = unit(e); let w = sub(pole, by(d, dot(pole, d))); if (hypot(...w) < 1e-3) w = sub([0, -1, 0.01], by(d, -d[1])); w = unit(w);
    const q = p.q, R = frame(h, e, cross(h, e), d, w, cross(d, w)), up = isArm ? mul(this.chest, q[l ? J.L_COLLAR : J.R_COLLAR]) : this.hip; q[isArm ? (l ? J.L_SHOULDER : J.R_SHOULDER) : l ? J.L_THIGH : J.R_THIGH] = mul(back(up), R); q[isArm ? (l ? J.L_ELBOW : J.R_ELBOW) : l ? J.L_KNEE : J.R_KNEE] = X(-a * dir); if (isArm) this.arm(p, l); else this.leg(p, l);
  }
  /** puts a foot on the ground: the middle of its sole at the point, toes along yaw, the heel raised by pitch */
  step(p, l, sole, yaw, pitch) { const f = mul(Y(yaw), X(pitch)), q = p.q; this.reach(p, false, l, add(sole, turn(f, 0, 2 * this.scale, 0)), turn(Y(yaw), 0, 0.15, 1)); q[l ? J.L_ANKLE : J.R_ANKLE] = mul(back(mul(mul(this.hip, q[l ? J.L_THIGH : J.R_THIGH]), q[l ? J.L_KNEE : J.R_KNEE])), f); this.leg(p, l); }
  /** the head turned to a point and kept level, leaning by tilt */
  gaze(p, target, tilt) { const t = this.torso[12], d = sub(by(target, 1 / this.scale), add(t.p, turn(t.r, 0, 4, 0))), b = turn(t.r, 0, 0, 1), yb = atan2(b[0], b[2]); let y = atan2(d[0], d[2]) - yb; y -= 2 * PI * Math.round(y / (2 * PI)); const q = mul(mul(Y(yb + max(-1.3, min(1.3, y))), X(max(-0.7, min(0.7, -atan2(d[1], hypot(d[0], d[2])))))), Z(tilt)); p.q[J.HEAD] = mul(back(t.r), q); }
  /** all bones as 3 x 4 matrices, row by row: 5 limbs of 13 slices, the head, the lap, the ground, and 12 rows of the skirt */
  write(o, skirt) {
    let n = 0; const put = (p, q, sx = 1, sz = 1, mx = 0, mz = 0) => { const [x, y, z, w] = q, a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - z * w), c = 2 * (x * z + y * w), d = 2 * (x * y + z * w), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z - x * w), g = 2 * (x * z - y * w), h = 2 * (y * z + x * w), i = 1 - 2 * (x * x + y * y); o[n++] = a * sx; o[n++] = b; o[n++] = c * sz; o[n++] = p[0] + a * mx + c * mz; o[n++] = d * sx; o[n++] = e; o[n++] = f * sz; o[n++] = p[1] + d * mx + f * mz; o[n++] = g * sx; o[n++] = h; o[n++] = i * sz; o[n++] = p[2] + g * mx + i * mz; };
    for (const l of [this.torso, this.lArm, this.rArm, this.lLeg, this.rLeg]) for (const r of l) put(r.p, r.r); put(this.head.p, this.head.r); const L = this.lLeg, R = this.rLeg; put(by(add(L[5].p, R[5].p), 0.5), mul(slerp(L[4].r, R[4].r, 0.5), X(PI / 2))); put([0, 0, 0], [0, 0, 0, 1]); if (!skirt) return o;
    put(this.torso[0].p, this.torso[0].r, 8.62 / 8, 4.62 / 8); // the waistband: .31 wider than the hips on every side
    for (let i = 1; i < 12; i++) {
      const k = i / 11, wide = 0.31 + 1.1 * k * k + 0.3 * k, a = R[i], b = L[i], c = by(add(a.p, b.p), 0.5); let q = slerp(a.r, b.r, 0.5), x0 = 9, x1 = -9, z0 = 9, z1 = -9; if (i < 5) q = slerp(this.hip, q, 0.25 + 0.15 * i); const u = back(q);
      for (const l of [a, b]) { const m = turn(u, ...sub(l.p, c)), e = mul(u, l.r), vx = turn(e, 2, 0, 0), vz = turn(e, 0, 0, 2), ex = abs(vx[0]) + abs(vz[0]), ez = abs(vx[2]) + abs(vz[2]); x0 = min(x0, m[0] - ex); x1 = max(x1, m[0] + ex); z0 = min(z0, m[2] - ez); z1 = max(z1, m[2] + ez); }
      put(c, q, (x1 - x0 + 2 * wide) / 8, (z1 - z0 + 2 * wide) / 8, (x0 + x1) / 2, (z0 + z1) / 2);
    }
    return o;
  }
}
/** the turn that carries one set of three directions onto another */
function frame(a, b, c, d, e, f) {
  const m = (i, j) => d[i] * a[j] + e[i] * b[j] + f[i] * c[j], t = m(0, 0) + m(1, 1) + m(2, 2); let q; if (t >= 0) { const s = sqrt(t + 1) * 2; q = [(m(2, 1) - m(1, 2)) / s, (m(0, 2) - m(2, 0)) / s, (m(1, 0) - m(0, 1)) / s, s / 4]; } else if (m(0, 0) > m(1, 1) && m(0, 0) > m(2, 2)) { const s = sqrt(1 + m(0, 0) - m(1, 1) - m(2, 2)) * 2; q = [s / 4, (m(0, 1) + m(1, 0)) / s, (m(0, 2) + m(2, 0)) / s, (m(2, 1) - m(1, 2)) / s]; } else if (m(1, 1) > m(2, 2)) { const s = sqrt(1 + m(1, 1) - m(0, 0) - m(2, 2)) * 2; q = [(m(0, 1) + m(1, 0)) / s, s / 4, (m(1, 2) + m(2, 1)) / s, (m(0, 2) - m(2, 0)) / s]; } else { const s = sqrt(1 + m(2, 2) - m(0, 0) - m(1, 1)) * 2; q = [(m(0, 2) + m(2, 0)) / s, (m(1, 2) + m(2, 1)) / s, s / 4, (m(1, 0) - m(0, 1)) / s]; } const n = hypot(...q); return q.map((v) => v / n);
}

const breathe = (p, b) => { p.on('CHEST', X(-b * 1.1 * RAD)); p.on('L_COLLAR', Z(b * 0.9 * RAD)); p.on('R_COLLAR', Z(-b * 0.9 * RAD)); };
/** small movements for one alone, laid over the pose they were given */
function solo(name, t, p) {
  if (name === 'still') return; const b = sin(t * 1.7); breathe(p, b); p.on('HEAD', X(b * 0.7 * RAD)); if (name !== 'draw') return;
  // little strokes with the right hand; now and then a look up from the page
  const c = t % 21, up = bump(c, 13, 14.2, 17.6, 19), w = 1 - bump(c, 12.4, 13, 18.8, 19.4), x = w * (1.5 * sin(t * 6.1) + 0.8 * sin(t * 9.7 + 1)) + sin(t * 0.37) * 3, z = w * (1.6 * sin(t * 7.3 + 2) + 0.7 * sin(t * 11.9)) + sin(t * 0.53) * 2;
  p.over('R_SHOULDER', Y(x * RAD)); p.on('R_ELBOW', X(-z * RAD)); p.on('R_WRIST', Z(w * sin(t * 8.3) * 2.5 * RAD)); p.over('HEAD', X((-32 * up + 1.5 * sin(t * 0.7)) * RAD)); p.over('HEAD', Y((0.5 * x + 9 * up) * RAD)); p.on('CHEST', X(-4 * up * RAD));
}
/** side by side at a railing one block high: she looks into the distance, he looks at her */
function rail(t, p, r) {
  const s = sin(t * 0.62), w = (p[0].scale + p[1].scale) / 2, RAIL = 7.2, h = 16; p[0].rest([-8 * w, -0.25, -1.2], 0.2); p[1].rest([7.6 * w, -0.25, -0.9], -0.04);
  p[0].rot('HIPS', 9, 0, 1.6 + 0.5 * s); p[0].rot('WAIST', 6, 8, -1.5); p[0].rot('CHEST', -1, -6, 0); p[1].rot('HIPS', 11, 0, 1.8 + 0.4 * s); p[1].rot('WAIST', 7, -2, -1); p[1].rot('CHEST', 3, -2, 0); for (let i = 0; i < 2; i++) { breathe(p[i], sin(t * 1.7 + i * 1.3)); r[i].solve(p[i]); }
  for (let i = 0; i < 2; i++) for (const l of [true, false]) { const free = i ? l : !l, m = l ? 1 : -1, c = p[i].scale, f = add(turn(Y(p[i].yaw), m * (free ? 1.9 : 2.3) * c, 0, free ? -2.7 * c : 0.9), [p[i].off[0], 0, p[i].off[2]]); if (free) f[1] = 0.7 * c; r[i].step(p[i], l, f, p[i].yaw + m * 0.1, free ? 0.4 : 0); }
  const arm = (i, l, to, ...pole) => r[i].reach(p[i], true, l, to, turn(Y(p[i].yaw), ...pole)), y0 = h + 2.1, y1 = h + 2.1 * p[1].scale;
  arm(0, false, [p[0].off[0] - 1.2, y0, RAIL + 0.6], -0.75, -1, 0); arm(0, true, add(by(r[0].lShoulder, p[0].scale), [0.2 + 0.15 * s, -8.75 * p[0].scale, 0.9]), 0.4, 0, -1); arm(1, false, [p[1].off[0] - 4.6 + 0.1 * s, y1 + 0.1, RAIL + 1.5 + 0.1 * s], -0.2, -1, -0.1); arm(1, true, [p[1].off[0] - 1.2, y1 - 0.25, RAIL + 0.5], 1, -1.1, -0.1);
  const up = mul(mul(Z(0.34 + 0.02 * s), X(0.6 + 0.03 * sin(t * 0.9))), X(-80 * RAD)), q = p[1].q; q[J.R_WRIST] = mul(back(mul(mul(mul(r[1].chest, q[J.R_COLLAR]), q[J.R_SHOULDER]), q[J.R_ELBOW])), up); // the flowers stay upright, whatever the arm does
  r[1].gaze(p[1], [-7 + 3.5 * sin(t * 0.23), 27 + 1.2 * sin(t * 0.31), 60], 0.12 + 0.025 * s); p[0].rot('HEAD', -28 + 0.9 * s, 43 + 1.3 * sin(t * 0.37), -24 + 0.6 * s);
}

/** one or two people who move together. who: the avatars from the world file; play(t) fills their bones */
export function group(who) {
  const p = who.map((a) => new Pose(a.scale)), r = who.map(() => new Rig());
  if (who[0].scene) { const two = [0, 1].map((k) => { const i = who.findIndex((a) => a.role === k); return i < 0 ? { p: new Pose(who[0].other), r: new Rig() } : { p: p[i], r: r[i] }; }); return (t) => { rail(t * who[0].speed, two.map((q) => q.p), two.map((q) => q.r)); who.forEach((a, i) => r[i].solve(p[i]).write(a.bones, a.skirt)); }; }
  const a = who[0], yaw = a.turn * RAD, base = NAMES.map((n, i) => angles(i, a.joints[n] ?? [0, 0, 0])), off = turn(Y(yaw), ...a.off); return (t) => { p[0].off = off; p[0].yaw = yaw; p[0].q = base.map((q) => q.slice()); solo(a.solo, t, p[0]); r[0].solve(p[0]).write(a.bones, a.skirt); };
}
