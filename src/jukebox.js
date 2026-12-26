// Our song. She carries a music disk; over the jukebox by the dancing floor float the words "Insert disk". Once it is in, the music and the dance begin at the same moment.
// The song goes on, round after round, until she takes the disk out again; then the two finish the round they are in, as in the game.
import { DiskItem } from './engine/disk.js';
import { X, Y, Z, mul, slerp, turn } from './engine/rig.js';
import { ROUND, second } from './engine/dance.js';
const { sin, cos, min, max, tan, abs, hypot, exp, floor, PI } = Math, soft = (a, b, x) => { const k = max(0, min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const REACH = 5, IN = 1.25, OUT = 1.1, LAG = 0.7; // blocks; seconds until the disk is in, until it is back in her hand, and to change over from one dance to the next

export class Jukebox {
  constructor({ r, life, sheet, info, couple, sound, bits, label, calm, touch }) {
    Object.assign(this, { r, couple, sound, bits, label, calm, touch }); this.at = info.at.map((v, i) => v + (i === 1 ? 0 : 0.5)); this.item = new DiskItem(r, life, sheet, info.pic); r.extra.push(this.item);
    this.where = 'hand'; this.k = 0; this.t = 0; this.up = 0; this.wait = 0; this.played = -1; this.on = false; this.last = [0, 0]; this.look = 0; this.clear = false; this.note = 0; this.music = couple.music; this.left = true; this.quiet = 0; // no hint before she has looked away once, so that nothing is written over the first moments of the dance
  }
  /** is she pointing at it, close enough to use it? */
  aim(eye, d) { if (this.where !== 'hand' && (this.where !== 'box' || this.ask || this.quiet > 0)) return null; for (const h of [0.4, 0.9, 1.3, 1.75]) { const v = [this.at[0] - eye[0], this.at[1] + h - eye[1], this.at[2] - eye[2]], l = hypot(...v); if (l < REACH && (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l > 0.95) return this; } return null; }
  get hint() { if (!this.left) return ''; const by = this.touch ? 'Tap' : 'Click'; return this.where === 'hand' ? `${by} to put the disk in` : `${by} to take the disk back`; }
  /** puts the disk in, or takes it out */
  use() { this.k = 0; this.left = false; this.quiet = 2.5; this.from = this.pose; if (this.where === 'hand') this.where = 'going'; else { this.where = 'coming'; this.on = false; this.sound.endSong(); this.sound.slot(false); } }

  #hand(dt, player) { // where the disk is when she holds it: at the lower right of the picture, a little behind when she turns
    const c = this.r.cam, k = tan((this.r.fov * PI) / 360) / tan(0.2 * PI), wide = min(1, this.r.w / this.r.h / 1.5), lag = exp(-dt * 11), d = [c.yaw - this.last[0], c.pitch - this.last[1]].map((v) => v - 2 * PI * Math.round(v / (2 * PI))).map((v) => max(-0.3, min(0.3, v)) * lag); this.last = [c.yaw - d[0], c.pitch - d[1]];
    const s = this.calm ? 0 : 1, g = s * min(1, (player?.speed ?? 0) / 4) * (player?.ground ? 1 : 0.2), a = (player?.bob ?? 0) * 1.62, q = mul(Y(c.yaw), X(c.pitch));
    const p = [(this.touch ? 0.4 : 0.5) * wide + d[0] * 0.16 * s + 0.012 * g * sin(a), -0.255 - d[1] * 0.13 * s - 0.012 * g * abs(cos(a)) + 0.004 * s * sin(this.t * 1.3) - 0.5 * (1 - this.up), -0.62];
    return { p: turn(q, p[0] * k, p[1] * k, p[2]).map((v, i) => v + c.p[i]), q: mul(q, mul(mul(Y(-0.5 + d[0] * 0.4 * s), X(-0.2)), Z(-0.14 + 0.02 * s * sin(this.t * 0.9)))), size: 0.2 };
  }
  #slot(h) { const face = Y(PI / 2), q = this.from?.q ?? face, other = Y(-PI / 2), near = (a) => abs(a.reduce((s, v, i) => s + v * q[i], 0)); return { p: [this.at[0], this.at[1] + h, this.at[2]], q: near(face) > near(other) ? face : other, size: 0.6 }; } // the slot in the lid runs from north to south

  update(dt, player, holds) {
    this.t += dt; if (this.where === 'box') this.quiet -= dt; const { at, r, sound } = this, eye = r.cam.p, away = hypot(at[0] - eye[0], at[1] + 0.5 - eye[1], at[2] - eye[2]), hand = this.#hand(dt, player); this.up = holds ? min(1, this.up + dt * 1.6) : 0; let show = holds, pose = hand;
    if (this.where === 'going') { // through the air, over the lid, and down into the slot
      const k = (this.k = min(1, this.k + dt / IN)), a = soft(0, 0.62, k), over = this.#slot(1.5), b = soft(0.6, 0.98, k), from = this.from; pose = { p: mix(from.p, over.p, a), q: slerp(from.q, over.q, a), size: from.size + (over.size - from.size) * a }; pose.p[1] += 0.22 * sin(PI * a) - 0.86 * b; show = true;
      if (k > 0.72 && !this.heard) { this.heard = true; sound.slot(true); } if (k >= 1) { this.where = 'box'; this.heard = false; this.wait = 0; this.ask = true; }
    } else if (this.where === 'coming') { const k = (this.k = min(1, this.k + dt / OUT)), a = soft(0, 0.36, k), b = soft(0.3, 1, k), s = this.#slot(0.64 + 0.8 * a); pose = { p: mix(s.p, hand.p, b), q: slerp(s.q, hand.q, b), size: s.size + (hand.size - s.size) * b }; show = true; if (k >= 1) this.where = 'hand'; } else if (this.where === 'box') show = false;
    this.pose = pose; this.item.set(show ? pose : null, this.where === 'hand');

    // music and dance: the sound card's clock leads, the dance follows it softly; without sound it keeps its own time
    if (this.ask) { this.wait += dt; if (sound.ready || this.wait > (sound.hopes ? 5 : 0.1)) { this.ask = false; if (this.where === 'box') this.#begin(); } }
    const m = this.music; if (m.over < 1) { m.over = min(1, m.over + dt / LAG); if (m.before >= 0) m.before += dt; }
    if (this.played >= 0) {
      const round = floor(this.played / ROUND); this.played += dt; if (this.on) { if (sound.ready && !sound.playing) sound.playSong(ROUND, this.played); const s = sound.played; if (s !== null) { const e = s - this.played; if (abs(e) > 0.25) this.played = max(0, s); else this.played += e * min(1, dt * 3); } }
      else if (floor(this.played / ROUND) !== round || second(this.played) < 0) this.played = -1; m.song = second(this.played);
    }
    if (this.on) { if ((this.note -= dt) < 0) { this.note = 0.55 + Math.random() * 0.7; if (away < 60) this.bits.burst('note', at[0] + (Math.random() - 0.5) * 0.5, at[1] + 1.15, at[2] + (Math.random() - 0.5) * 0.5); } }
    { const x = at[0] - eye[0], z = at[2] - eye[2], side = (x * cos(r.cam.yaw) - z * sin(r.cam.yaw)) / max(2.5, hypot(x, z)); sound.songAt(max(0, min(1, 1 - (away - 8) / 44)) ** 1.8, side * 0.45, this.on); }

    // the words over the box
    if ((this.look -= dt) < 0) { this.look = 0.15; this.clear = away < 19.5 && this.#free(eye, [at[0], at[1] + 1.7, at[2]]); } this.#words(eye, away, holds);
  }
  #begin() { const m = this.music; m.before = m.song; m.over = 0; this.played = 0; m.song = 0; this.on = true; this.note = 0.4; if (this.sound.ready) this.sound.playSong(ROUND, 0); }
  #free(a, b) { const v = b.map((q, i) => q - a[i]), l = hypot(...v); for (let s = 0.4; s < l - 0.3; s += 0.3) if (this.bits.cell(a[0] + (v[0] * s) / l, a[1] + (v[1] * s) / l, a[2] + (v[2] * s) / l) === 1) return false; return true; }
  #words(eye, away, holds) {
    const e = this.label, c = this.r.cam, W = this.r.canvas.clientWidth, H = this.r.canvas.clientHeight, t = tan((this.r.fov * PI) / 360), y = this.at[1] + 1.82 + (this.calm ? 0 : 0.045 * sin(this.t * 1.7)), v = [this.at[0] - eye[0], y - eye[1], this.at[2] - eye[2]], a = cos(c.yaw), b = sin(c.yaw), z0 = v[0] * b + v[2] * a, side = v[0] * a - v[2] * b, far = -(z0 * cos(c.pitch)) + v[1] * sin(c.pitch), high = v[1] * cos(c.pitch) + z0 * sin(c.pitch);
    const on = holds && this.where === 'hand' && this.clear && far > 0.3 ? 1 - soft(15, 19, away) : 0; e.style.opacity = on; if (!on) return; const px = H / 2 / (t * far), s = max(17, min(H * 0.085, 0.36 * px)); e.style.transform = `translate(${(W / 2 + side * px).toFixed(2)}px,${(H / 2 - high * px).toFixed(2)}px) translate(-50%,-50%) scale(${(s / 40).toFixed(4)})`;
  }
}
