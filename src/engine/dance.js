// Our dance: a slow waltz made for one piece of music, the same sums as in the mod (mod/src/ours/avatars/rig/Dance.java).
// All its moments are counted in bars of that music, so hands meet, feet land and turns end on the beat. Without the music the two hold each other and sway.
// Two clocks: t runs for ever, s is the second inside the music. Space is in pixels around the middle of the floor.
import { J, mul, X, Y, Z, turn, slerp, add, sub, by, unit, ease, wrap, RAD, Pose, Rig } from './rig.js';
const { sin, cos, max, min, floor, abs, hypot, exp, tanh, PI } = Math, TAU = PI * 2;
// the music: when its first strong beat is, how long a bar and the whole piece are, and after how long it begins anew
export const FIRST = 1.76, BAR = 1.9935, LENGTH = 35, ROUND = 18 * BAR;
const STEP = BAR / 3, SLOW = -TAU / 96, CALM = 0.96, LIPS = [4.6, 5.5], LEG = [4.9, -6.4, -2.2], IN = [4.2, 1];
/** the second inside the piece at this many seconds after it began, or -1 in the quiet moment between two rounds */
export const second = (played) => { if (!(played >= 0)) return -1; const s = played % ROUND; return s < LENGTH ? s : -1; };

const soft = (t, a, b) => { const x = max(0, min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); }, bump = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d)), mix = (a, b, k) => a + (b - a) * k, bar = (s) => (s - FIRST) / BAR;
const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], spun = (a, v) => { const c = cos(a), s = sin(a); return [v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s]; }, limit = (n, most) => { const x = n / most, a = 0.86; return x < a ? n : most * (1 - (1 - a) * exp(-(x - a) / (1 - a))); };

// how far the couple has turned in the music: two full circles more than without it, so that both always meet again
const pace = (s) => { const b = bar(s); return soft(b, 2, 2.9) * (1 - 0.65 * soft(b, 5, 5.5) * (1 - soft(b, 6.4, 6.9))) * (1 - 0.72 * soft(b, 7.1, 7.7)) * (1 - soft(b, 11.9, 12.4)); }, idle = (s) => SLOW * (1 - soft(s, 0, 1) * (1 - soft(s, LENGTH - 1, LENGTH)));
const END = LENGTH + 0.9, TURN = new Float64Array(Math.round((LENGTH + 1) * 100) + 2);
{ let all = 0, still = 0, sum = 0; for (let i = 0; i < LENGTH * 100; i++) { all += pace(i / 100) / 100; still += idle(i / 100) / 100; } const k = (2 * TAU + SLOW * LENGTH - still) / all; for (let i = 0; i < TURN.length; i++) { TURN[i] = sum; sum += (idle(i / 100) + k * pace(i / 100)) / 100; } }

const rigs = [new Rig(), new Rig()], extra = [new Pose(), new Pose()];
/** s below zero or past the end means: no music */
export function play(t, s, him, her) {
  const on = s >= 0 && s < LENGTH, calm = on ? 1 - ease(s, 0, 0.75) * (1 - ease(s, LENGTH - 0.9, LENGTH)) : 1; if (calm < 1) new Dance(him, her, t - s, true).at(s); if (calm <= 0) return;
  const [a, b] = calm < 1 ? extra : [him, her]; a.scale = him.scale; b.scale = her.scale; new Dance(a, b, 0, false).at(t); if (calm < 1) { him.blend(a, calm); her.blend(b, calm); }
}

class Dance {
  constructor(him, her, t0, music) { this.p = [him, her]; this.r = rigs; this.t0 = t0; this.music = music; }

  // ---- the story, in bars. Each of these says how much of one figure there is, from 0 to 1.
  // 0 he offers his hand, 1 she lays hers in it, 1.6 he kisses it, 2.6 they waltz in a circle, 6 she turns under his arm, 8.4 she leans with her back against him,
  // 10.5 arms wide open, 11.4 she turns back to him, 13 he leans her back over his arm and holds her raised leg, 14 they kiss, 15 to 16.3 he lifts her up again
  b(s, ...q) { return this.music ? bump(bar(s), ...q) : 0; }
  e(s, a, b) { return this.music ? ease(bar(s), a, b) : 0; }
  hold(s) { return this.e(s, 1.95, 2.65); }
  close(s) { return this.music ? max(1 - ease(s, 0, 0.95), this.e(s, 11.75, 12.35)) : 1; }
  lifted(s) { return max(this.b(s, 5, 5.5, 6.35, 6.8), this.b(s, 7.15, 7.6, 7.85, 8.3), 0.55 * this.b(s, 9.65, 9.95, 10.1, 10.45), this.b(s, 10.75, 11.1, 11.6, 12.05)); }
  spinning(s) { return max(this.b(s, 5.3, 5.55, 6.35, 6.65), this.b(s, 7.3, 7.5, 8, 8.35), this.b(s, 9.7, 9.9, 10.2, 10.5), this.b(s, 10.85, 11.1, 11.75, 12.1)); }
  /** she stands in front of him, her back against his chest, both arms around her */
  wrapped(s) { return this.b(s, 7.8, 8.4, 9.6, 10); }
  open(s) { return this.b(s, 10, 10.5, 10.7, 11.15); }
  /** he holds her low over his arm */
  low(s) { return this.b(s, 12.35, 13, 15.05, 16.2); }
  /** her right leg at his side, held in his hand */
  raised(s) { return this.b(s, 12.55, 13.1, 15, 15.8); }
  kissing(s) { return this.b(s, 13.55, 14, 14.95, 15.4); }
  /** 1 while they walk the steps of the waltz, 0 while they stand */
  moving(s) { return this.e(s, 2.05, 2.8) * (1 - this.e(s, 12.1, 12.6)) * (1 - 0.75 * this.wrapped(s)); }

  // ---- where they stand
  turned(s) { if (!this.music) return SLOW * s; if (s <= 0) return SLOW * (this.t0 + s); if (s >= END) return TURN[Math.round(END * 100)] + SLOW * (this.t0 + s - END); const x = s * 100, i = floor(x); return SLOW * this.t0 + TURN[i] + (TURN[i + 1] - TURN[i]) * (x - i); }
  apart(s) { let d = 8.8; if (!this.music) return d; d = mix(d, 18, ease(s, 0.05, 1.2)); d = mix(d, 10.2, this.e(s, 1.9, 2.65)); d -= 1.1 * this.b(s, 0.95, 1.5, 1.8, 2.1) + 0.5 * this.b(s, 5.05, 5.6, 6.3, 6.8); d = mix(d, 5.6, this.e(s, 7.85, 8.4)); d = mix(d, 19, this.e(s, 9.55, 10.45)); return mix(d, 8.8, this.e(s, 10.95, 12.1)); }
  /** how far they have turned out of facing each other */
  spin(s, i) { if (!this.music) return 0; const b = bar(s), open = ease(b, 9.75, 10.5); if (i === 0) return -0.55 * open * (1 - ease(b, 10.95, 11.8)); return TAU * soft(b, 5.35, 6.6) + PI * soft(b, 7.35, 8.25) + PI * soft(b, 9.7, 10.45) + 0.95 * open + (TAU - 0.95) * soft(b, 10.85, 12.05); }
  /** where a dancer stands: x, z, yaw. The waltz leads them once around a small circle on the floor. */
  path(i, s) {
    const th = this.turned(s), m = i === 0 ? -1 : 1, wr = this.wrapped(s), cl = this.close(s), go = this.moving(s), d = (this.apart(s) / 2) * m + 2.4 * go * sin(PI * bar(s)) * (1 - cl * 0.6) * (1 - wr);
    const side = 0.55 * m * (this.hold(s) * (1 - cl) * (1 - wr) + 0.15) - 1.7 * m * this.b(s, 7.75, 8.35, 9.9, 10.35) + 1.5 * wr * sin(PI * bar(s)), round = this.music ? TAU * soft(bar(s), 2.2, 7.5) : 0, x = -8 * sin(round), z = 8 * (1 - cos(round));
    return [x + d * sin(th) + side * cos(th), z + d * cos(th) - side * sin(th), th + (i === 0 ? 0 : PI) + this.spin(s, i)];
  }

  // ---- feet: each one stays where it landed until its next step, and lands on a beat
  home(i, foot, s) {
    const q = this.path(i, s), m = foot === 0 ? 1 : -1, lo = this.low(s); let x = m * 2.1, z = foot === 0 ? 0.35 : -0.25, yaw = q[2] + m * 0.1;
    if (lo > 0) { if (i === 0) { x += lo * (foot === 0 ? 2.2 : -0.6); z += lo * (foot === 0 ? 4.6 : -3.6); yaw += m * 0.22 * lo; } else { x += lo * m * 0.2; z += lo * (foot === 0 ? 0.4 : 1.6); } }
    return { p: add(spun(q[2], [x * this.p[i].scale, 0, z]), [q[0], 0, q[1]]), yaw };
  }
  feet(i, s, rise) {
    const { p, r } = this, one = this.music ? STEP : CALM, cycle = 2 * one, swing = one * 0.86, first = this.music ? FIRST : 0, sp = this.spinning(s) * i, lo = this.low(s);
    for (let f = 0; f < 2; f++) {
      const land = first + (f === i ? 0 : one), last = land + floor((s - land) / cycle) * cycle, rest = (cycle - swing) / 2, x = (s - last - (cycle - swing)) / swing, a = this.home(i, f, last + rest), b = this.home(i, f, last + cycle + rest), far = hypot(...sub(a.p, b.p)) + abs(b.yaw - a.yaw) * 1.6, go = soft(x, 0, 1);
      let up = x > 0 ? sin(PI * min(1, x)) * min(1.5, far * 0.3) : 0, at = lerp(a.p, b.p, go), yaw = a.yaw + (b.yaw - a.yaw) * go, tip = min(0.42, up * 0.2) + 0.2 * rise; if (i === 0 && f === 1) tip += 0.5 * lo; if (i === 1) tip += (f === 1 ? 0.35 : 0.12) * lo; // his back heel leaves the ground in the lunge
      if (sp > 0) { const n = this.home(i, f, s); at = lerp(at, n.p, sp); yaw += (n.yaw - yaw) * sp; up = up * (1 - sp) + sp * 0.8; tip += (0.42 - tip) * sp; }
      at[1] = (up + rise * 0.35) * p[i].scale; r[i].step(p[i], f === 0, at, wrap(yaw), tip); if (i === 1 && f === 1 && this.raised(s) > 0) this.leg(s, at, yaw, tip);
    }
  }
  /** her right leg comes up beside his hip, the knee bent */
  leg(s, ground, yaw, tip) {
    const p = this.p[1], r = this.r[1], k = this.raised(s), th = this.turned(s), lft = spun(th, [1, 0, 0]), fwd = spun(th, [0, 0, 1]), hip = by(r.rHip, p.scale); let from = add(turn(mul(Y(yaw), X(tip)), 0, 2 * p.scale, 0), ground); from = lerp(from, add(add(hip, by(lft, LEG[0])), add(by(fwd, LEG[1]), [0, LEG[2], 0])), k); from[1] += 1.2 * sin(PI * k);
    r.reach(p, false, false, from, add(add(by(fwd, -1), by(lft, 0.55 * k)), [0, 0.15 + 1.4 * k, 0])); p.q[J.R_ANKLE] = slerp(p.q[J.R_ANKLE], X(0.5), k); r.solve(p);
  }

  // ---- bodies, arms and heads
  shoulder(i, left) { return by(left ? this.r[i].lShoulder : this.r[i].rShoulder, this.p[i].scale); }
  /** a hand never passes right through its own shoulder; it goes round it on the side of the elbow */
  arm(i, left, to, ...pole) { const p = this.p[i], n = hypot(...sub(to, this.shoulder(i, left))), least = 6 * p.scale; pole = spun(p.yaw, pole); if (n < least) to = add(to, by(unit(pole), ((least - n) ** 2 / least) * 0.9)); this.r[i].reach(p, true, left, to, pole); }
  /** moves the point where their hands meet until both can reach it */
  join(at, k) { const a = this.shoulder(0, true), b = this.shoulder(1, false), la = 8.7 * this.p[0].scale, lb = 8.7 * this.p[1].scale, pull = (q, c, l) => { const v = sub(q, c), n = max(hypot(...v), 0.01); return add(by(v, limit(n, l) / n), c); }; let q = at; for (let i = 0; i < 12; i++) q = pull(pull(q, a, la), b, lb); return lerp(at, q, k); }
  /** the point itself, or the farthest an arm gets towards it */
  near(i, left, to) { const a = this.shoulder(i, left), v = sub(to, a), n = hypot(...v); return add(by(v, limit(n, 8.75 * this.p[i].scale) / max(n, 0.01)), a); }
  rest(i, left, t) { return this.r[i].onChest((left ? 1 : -1) * 6.1, -8.7, 0.7 + 0.25 * sin(t * 0.9 + i)); }
  /** from side to side, once in two bars. The upper body asks for a moment a little earlier, so the movement runs up through it. */
  sway(s) { return this.music ? sin(PI * bar(s)) * max(this.moving(s), this.wrapped(s)) : sin((TAU * s) / (4 * CALM)) * 0.8; }
  /** leans part of a body by degrees: across to the couple's left, and along towards her */
  lean(i, j, rel, across, along, bend, side) { const c = cos(rel), z = sin(rel); this.p[i].rot(j, bend + across * z + along * c, side, along * z - across * c); }

  at(s) {
    const { p, r, music } = this, e = (a, b) => this.e(s, a, b), B = (...q) => this.b(s, ...q), near = (i, l, to) => this.near(i, l, to), on = (i, n, q) => p[i].on(n, q);
    const go = this.moving(s), br = bar(s), rise = go * (0.5 - 0.5 * cos(TAU * (br - floor(br) - 0.1))), th = this.turned(s), clock = this.t0 + s, s0 = this.sway(s), s1 = this.sway(s - 0.08), s2 = this.sway(s - 0.16), s3 = this.sway(s - 0.24);
    const cl = this.close(s), ho = this.hold(s) * (1 - cl), hold = this.hold(s), lift = this.lifted(s), sp = this.spinning(s), op = this.open(s), wr = this.wrapped(s), lo = this.low(s), lips = this.kissing(s), leg = this.raised(s), kiss = B(1.1, 1.55, 1.78, 2.15), dip = B(0.85, 1.1, 1.2, 1.55);
    const bow = music ? bump(s, 0.85, 1.9, FIRST + 1.95 * BAR, FIRST + 2.5 * BAR) : 0, offer = music ? ease(s, 0.95, 2) : 0, take = music ? ease(s, FIRST + 0.55 * BAR, FIRST + BAR) : 0, heart = music ? bump(s, 2, 2.6, 2.8, 3.45) : 0, shy = music ? max(bump(s, 1.6, 2.3, 3.4, 3.95), 0.15 * B(1.35, 1.6, 1.8, 2.1)) : 0;
    const lead = ((this.turned(s + 0.12) - this.turned(s - 0.04)) / 0.16) * ho * (1 - lift); // shoulders go into the turn before the feet
    for (let i = 0; i < 2; i++) {
      const q = this.path(i, s), m = i === 0 ? 1 : -1, b = sin(clock * 1.7 + i * 1.3), its = i === 0 ? 0 : sp, k = 1 - 0.8 * its, rel = q[2] - th, f = IN[i] * lo; for (let n = 0; n < p[i].q.length; n++) p[i].q[n] = [0, 0, 0, 1]; p[i].yaw = wrap(q[2]);
      p[i].off = [q[0] + f * sin(th), (-0.12 - 0.95 * go * (1 - rise / max(0.001, go)) - (i === 0 ? 0.35 * bow + 2.1 * lo : 1.5 * dip + 1.3 * lo) + 0.5 * its) * p[i].scale, q[1] + f * cos(th)];
      this.lean(i, 'HIPS', rel, -1.9 * s0 * k, i === 0 ? 11 * lo : 30 * lo, i === 0 ? 3 * bow : 0, 0);
      this.lean(i, 'WAIST', rel, 1.2 * s1 * k + (i === 0 ? 7 * leg : 0), i === 0 ? 11 * lo : 9 * lo, (i === 0 ? 11 * bow + 7 * kiss + 3 * wr : 4 * dip) + 1.2 * cl * (1 - lo), (3 * s1 + 2.2 * lead) * ho * (1 - its) * (1 - wr));
      this.lean(i, 'CHEST', rel, 1.4 * s2 * k, i === 0 ? 11 * lo + LIPS[0] * lips : (12 - LIPS[1] * lips) * lo, i === 0 ? 7 * bow + 9 * kiss + 3 * wr : 1 - 3.5 * ho * (1 - wr) - 3 * lift - 2 * op, 2.2 * lead * (1 - its) * (1 - wr)); if (i === 1) on(1, 'CHEST', Z(-3 * RAD * lift * (1 - sp)));
      on(i, 'CHEST', X(-b * 1.1 * RAD)); on(i, 'L_COLLAR', Z(b * 0.9 * RAD)); on(i, 'R_COLLAR', Z(-b * 0.9 * RAD)); if (lift > 0) on(i, i === 0 ? 'L_COLLAR' : 'R_COLLAR', Z(m * 34 * RAD * lift)); r[i].solve(p[i]); this.feet(i, s, rise);
    }
    // skirt and hair swing out as she turns and follow a moment later
    p[0].calm(); p[1].calm(); const her = p[1], now = this.path(1, s), was = this.path(1, s - 0.22); her.hang = 0.8; her.wave = (clock * 5) % TAU; her.loose = lo; her.raise = leg; her.drag = [(was[0] - now[0]) * 0.75, 0, (was[1] - now[1]) * 0.75];
    if (music) { const v = (this.spin(s + 0.02, 1) - this.spin(s - 0.16, 1)) / 0.18 + (this.turned(s) - this.turned(s - 0.16)) / 0.16; her.swirl = 1 - exp(-((abs(v) / 3.4) ** 1.5)) + 0.05 * go; her.twist = -tanh(v / 4.4) * 0.6; } else her.twist = 0.05 * s2;

    const fwd = spun(th, [0, 0, 1]), lft = spun(th, [1, 0, 0]), F = (k) => by(fwd, k), L = (k) => by(lft, k), sum = (...v) => v.reduce(add), mid = by(add(p[0].off, p[1].off), 0.5); let h; mid[1] = 0;
    // his left and her right hand: in front of them, at his lips, to the side at shoulder height, stretched out between them, high above her
    let Jn = sum(mid, L(1.9), F(0.4), [0, 17.9 + 0.2 * sin(clock * 1.9), 0]); if (kiss > 0) { r[0].look(p[0], add(Jn, F(1.5)), 0.8 * kiss, 0); Jn = lerp(Jn, add(r[0].onHead(0.3, 0.9, 5), [0, -0.5, 0]), kiss); }
    Jn = lerp(Jn, sum(mid, L(10.7), [0, 21.3 + 0.7 * s2, 0], F(0.8 * s2)), hold); Jn = lerp(Jn, sum(mid, L(3.6), F(0.6), [0, 19.6, 0]), e(9.9, 10.5));
    const high = sum(p[1].off, F(-2.6), L(1.8)); high[1] = 30.6; Jn = lerp(Jn, high, lift); if (music) Jn = this.join(Jn, e(0.95, 1.3) * (1 - cl) * (1 - wr)); const flat = 1 - hold;
    // his left hand
    h = lerp(this.rest(0, true, clock), sum(Jn, F(-1.3 * flat), [0, -0.7 * flat, 0]), offer); h = lerp(h, near(0, true, r[1].onWaist(1.1, 1.5, 3)), wr); h = lerp(h, near(0, true, r[1].onWaist(-4.6, 1.3, 0.2)), cl); if (leg > 0) h = lerp(h, near(0, true, by(add(r[1].rLeg[5].p, [0, -2, 0]), p[1].scale)), leg); this.arm(0, true, h, 1, -0.6, -0.3 * flat);
    // her right hand: to her heart first, then into his; when he holds her low it falls back, relaxed
    h = lerp(lerp(this.rest(1, false, clock), r[1].onChest(1.1, -3.4, 3.3), heart), sum(Jn, F(0.9 * flat), [0, 0.9 * flat, 0]), take); h = lerp(h, near(1, false, r[1].onWaist(0.4, 2.2, 4.2)), wr); h = lerp(h, near(1, false, r[0].onChest(3.5, 2.6, -0.4)), cl);
    const fall = B(12.65, 13.15, 13.45, 13.95); if (fall > 0) h = lerp(h, near(1, false, sum(this.shoulder(1, false), L(5.2), F(4.4 + 0.3 * sin(clock * 1.4)), [0, -4.6, 0])), fall); this.arm(1, false, h, -1, -0.55 + 0.8 * cl + 0.9 * lift - fall, 0.3 * wr);
    // his right hand: behind his back while he asks, then on her back; free while she turns
    h = lerp(this.rest(0, false, clock), r[0].onWaist(-1.3, 1.4, -3.3), music ? ease(s, 0.9, 1.7) * (1 - e(1.8, 2.3)) : 0); h = lerp(h, near(0, false, r[1].onChest(3.1, -5.2, -2.7)), hold); h = lerp(h, r[0].onChest(-9.4, -5.6, 3.4), lift * (1 - op)); h = lerp(h, near(0, false, r[1].onWaist(-1.2, 3, 3)), wr); h = lerp(h, near(0, false, r[0].onChest(-12.5, -2.6, 1.2)), op);
    h = lerp(h, near(0, false, r[1].onWaist(4.6, 1.5, -0.4)), cl); h = lerp(h, near(0, false, r[1].onChest(1.4, -2.6, -2.7)), B(12.2, 12.75, 15.3, 16.2)); this.arm(0, false, h, -1 + 0.9 * op, -0.5 - 0.6 * op, -0.15 - 0.8 * bow - 0.3 * op);
    // her left hand: holds her skirt while she bows, then on his shoulder; it floats out while she turns
    h = lerp(this.rest(1, true, clock), r[1].onWaist(6.1, -4.3, 1.3), music ? ease(s, 2.95, 3.65) * (1 - e(1.3, 1.9)) : 0); h = lerp(h, near(1, true, r[0].onChest(-5.2, 1.9, 0.5)), hold); h = lerp(h, r[1].onWaist(6.5, -3.4, 0.8), lift * (1 - op)); h = lerp(h, near(1, true, r[1].onWaist(-0.6, 3.6, 4.2)), wr);
    h = lerp(h, near(1, true, r[1].onChest(12.6, 0.4, 0.4)), op); h = lerp(h, near(1, true, r[0].onChest(-3.5, 2.6, -0.4)), cl); this.arm(1, true, h, 1 - 0.9 * op, -0.35 + 0.5 * cl - 0.8 * op, -0.1 - 0.3 * op + 0.4 * wr);

    // heads: they look at each other; she looks at the hand he offers, he at the hand he kisses; close together they rest against each other
    r[0].look(p[0], lerp(r[1].eyes(), Jn, 0.85 * kiss), 0.94, (3 * s3 + 4 * ho) * RAD); r[1].look(p[1], lerp(r[0].eyes(), Jn, shy * 0.5), (1 - sp) * soft(cos(this.spin(s, 1)), -0.35, 0.35), (-3 * s3 - 6 * ho * (1 - wr) - 6 * shy) * RAD * (1 - sp));
    if (sp > 0) p[1].over('HEAD', Y(0.38 * sp * min(1, abs(this.spin(s + 0.1, 1) - this.spin(s - 0.1, 1)) * 2))); // she looks where she turns
    const rest = cl * (1 - lo), head = (i) => p[i].q[J.HEAD];
    for (let i = 0; i < 2; i++) {
      if (wr > 0) p[i].q[J.HEAD] = slerp(head(i), mul(mul(Y(i === 0 ? -0.12 : 0.08), X((i === 0 ? 0.1 : -0.03) + 0.02 * s3)), Z((i === 0 ? -8 : 13) * RAD)), wr * (1 - (i === 1 ? sp : 0)));
      if (rest > 0) p[i].q[J.HEAD] = slerp(head(i), mul(X(i === 0 ? 0.19 + 0.01 * sin(clock * 0.8) : -0.04), Z((i === 0 ? 2.2 : -2.2) * RAD * s3)), rest * (1 - (i === 1 ? sp : 0)));
    }
    if (lo > 0) on(1, 'HEAD', X(-0.22 * B(12.7, 13.1, 13.3, 13.9))); // her head falls back a little
    if (lips > 0) for (let i = 0; i < 2; i++) { const old = head(i); r[i].look(p[i], r[1 - i].onHead(0, 3.2, 0), 1, 11 * RAD); p[i].q[J.HEAD] = slerp(old, head(i), lips); }
  }
}
