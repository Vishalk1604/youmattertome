// What the couple does: small movements for one alone, the scene at the railing, and the dance. rig.js turns it into bones.
import { NAMES, J, mul, X, Y, Z, back, turn, add, by, bump, angles, RAD, Pose, Rig } from './rig.js';
import { play as dance, second } from './dance.js';
const { sin } = Math;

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
  if (who[0].scene) { const two = [0, 1].map((k) => { const i = who.findIndex((a) => a.role === k); return i < 0 ? { p: new Pose(who[0].other), r: new Rig() } : { p: p[i], r: r[i] }; }); const out = () => who.forEach((a, i) => r[i].solve(p[i]).write(a.bones, a.skirt, a.hair)), [him, her] = two.map((q) => q.p);
    if (who[0].scene !== 'song') return (t) => { rail(t * who[0].speed, [him, her], two.map((q) => q.r)); out(); };
    const old = two.map((q) => new Pose(q.p.scale)); // m: the second in the music, the one before it began anew, and how far they have changed over (0 to 1)
    return (t, m = { song: second(t), over: 1 }) => { dance(t, m.song, him, her); if (m.over < 1) { dance(t, m.before, ...old); const k = 1 - m.over * m.over * (3 - 2 * m.over); him.blend(old[0], k); her.blend(old[1], k); } out(); }; }
  const a = who[0], yaw = a.turn * RAD, base = NAMES.map((n, i) => angles(i, a.joints[n] ?? [0, 0, 0])), off = turn(Y(yaw), ...a.off); return (t) => { p[0].off = off; p[0].yaw = yaw; p[0].q = base.map((q) => q.slice()); solo(a.solo, t, p[0]); r[0].solve(p[0]).write(a.bones, a.skirt, a.hair); };
}
