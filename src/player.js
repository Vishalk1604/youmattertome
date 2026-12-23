// Walking, swimming, diving and floating about, with real collisions against the original block shapes.
// Places are in blocks inside the area; yaw 0 looks north, pitch goes up.
const { floor, sin, cos, min, max, exp, abs, hypot } = Math, clamp = (v, a, b) => max(a, min(b, v));
const EYE = 1.6, R = 0.28, TALL = 1.74;
export class Player {
  constructor(map) { this.w = map; this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.yaw = 0; this.pitch = 0; this.ground = false; this.fly = false; this.swim = false; this.under = false; this.lift = 0; this.bob = 0; this.speed = 0; this.walked = 0; this.box = [41, 40, 456, 290]; this.on = null; }
  cell(x, y, z) { const [W, H, D] = this.w.size; return x < 0 || z < 0 || y < 0 || x >= W || z >= D || y >= H ? 0 : this.w.grid[(y * D + z) * W + x]; }
  /** top of the lake or pool at a place, or -1 */
  surface(x, z) { const [W, , D] = this.w.size, X = floor(x), Z = floor(z); if (X < 0 || Z < 0 || X >= W || Z >= D) return -1; const v = this.w.water[(Z * W + X) * 2]; return v ? v - 0.11 : -1; }
  hits(x, y, z) {
    const x0 = x - R, x1 = x + R, y1 = y + TALL, z0 = z - R, z1 = z + R;
    for (let j = floor(y) - 1; j <= floor(y1); j++) for (let k = floor(z0); k <= floor(z1); k++) for (let i = floor(x0); i <= floor(x1); i++) {
      const s = this.cell(i, j, k); if (!s || s >= 254) continue;
      for (const b of this.w.shapes[s]) if (x1 > i + b[0] / 16 && x0 < i + b[3] / 16 && y1 > j + b[1] / 16 && y < j + b[4] / 16 && z1 > k + b[2] / 16 && z0 < k + b[5] / 16) return true;
    }
    return false;
  }
  #axis(a, d) {
    if (!d) return; const p = this.p, n = Math.ceil(abs(d) / 0.12), s = d / n, high = this.swim ? 1.55 : 1.07;
    for (let i = 0; i < n; i++) {
      const o = p[a]; p[a] += s; if (!this.hits(...p)) continue;
      if (a !== 1 && (this.ground || this.swim) && !this.fly) { // walk up steps and onto the shore without jumping
        const y = p[1]; let ok = false; for (let u = 0.125; u <= high; u += 0.0625) if (!this.hits(p[0], y + u, p[2])) { p[1] = y + u; ok = true; break; }
        if (ok) { const q = p[a]; p[a] = o; const clear = !this.hits(...p); p[a] = q; if (clear) { this.lift -= p[1] - y; continue; } p[1] = y; }
      }
      p[a] = o;
      if (a === 1) { let lo = 0, hi = s; for (let q = 0; q < 6; q++) { const m = (lo + hi) / 2; if (this.hits(p[0], o + m, p[2])) hi = m; else lo = m; } p[1] = o + lo; if (d < 0) { if (!this.ground && this.v[1] < -5) this.on?.('land', -this.v[1]); this.ground = true; } this.v[1] = 0; } else this.v[a] = 0;
      return;
    }
  }
  put(x, y, z, yaw, pitch = 0) { this.p = [x, y, z]; this.v = [0, 0, 0]; this.yaw = yaw; this.pitch = pitch; this.lift = 0; for (let i = 0; i < 40 && this.hits(...this.p); i++) this.p[1] += 0.25; }
  /** what she stands on: 0 stone, 1 grass, 2 wood, 3 sand, 4 cloth */
  floorKind() { const p = this.p; for (const d of [0.05, 0.6]) { const v = this.cell(floor(p[0]), floor(p[1] - d), floor(p[2])); if (v && v < 254) return this.w.sounds[v] ?? 0; } return 0; }
  update(dt, input) {
    const { p, v } = this, X = floor(p[0]), Z = floor(p[2]), body = this.cell(X, floor(p[1] + 0.8), Z), feet = this.cell(X, floor(p[1] + 0.1), Z), eye = p[1] + EYE, top = this.surface(p[0], p[2]);
    const was = this.swim; this.swim = body === 255; this.under = top > 0 && this.cell(X, floor(eye), Z) === 255 && eye < top + 0.02; const climb = feet === 254 || body === 254; if (this.swim && !was && v[1] < -3) this.on?.('splash');
    let fx = input.x, fz = input.y; const l = hypot(fx, fz); if (l > 1) { fx /= l; fz /= l; } const s = sin(this.yaw), c = cos(this.yaw), fast = input.run;
    const sp = this.fly ? (fast ? 21 : 8.5) : this.swim ? (fast ? 5 : 3.1) : fast ? 6.7 : 4.3, tilt = (this.fly && !this.under) || !this.swim ? 1 : this.under || this.pitch < -0.3 ? cos(this.pitch) : 1;
    const f = fz * tilt, tx = (fx * c - f * s) * sp, tz = (-fx * s - f * c) * sp, k = 1 - exp(-dt * (this.fly ? 3.6 : this.ground ? 13 : this.swim ? 3.4 : 4)); v[0] += (tx - v[0]) * k; v[2] += (tz - v[2]) * k;
    if (this.fly) { const up = (input.jump ? 1 : 0) - (input.down ? 1 : 0), ty = up * sp * 0.75 + (fz > 0 && abs(this.pitch) > 0.35 ? sin(this.pitch) * fz * sp * 0.8 : 0); v[1] += (ty - v[1]) * k; }
    else if (this.swim) { // floats with her eyes just above the water; looking down while moving dives
      let ty; if (input.jump) ty = 3.4; else if (input.down) ty = -2.8; else if (fz > 0.1 && (this.under || this.pitch < -0.35)) ty = sin(this.pitch) * sp * fz; else if (this.under && top - eye > 0.7) ty = 0.12; else ty = clamp((top + 0.27 - eye) * 3.5, -1.6, 1.6); if (!this.under && eye > top + 0.25 && ty > 0 && !input.jump) ty = 0; v[1] += (ty - v[1]) * (1 - exp(-dt * 5)); if (input.jump && eye > top + 0.3) v[1] = min(v[1], 1.5); }
    else if (climb) v[1] = fz > 0.1 || input.jump ? 2.8 : input.down ? -2.5 : max(v[1] - dt * 12, -1.2);
    else if (feet === 255) v[1] += ((input.jump ? 5 : -1.5) - v[1]) * min(1, dt * 6);
    else { v[1] = max(v[1] - 25 * dt, -38); if (input.jump && this.ground) { v[1] = 7.9; this.on?.('jump'); } }
    const lift = v[1]; this.ground = false; this.#axis(1, v[1] * dt); if (!this.ground && v[1] <= 0 && this.hits(p[0], p[1] - 0.03, p[2])) this.ground = true; if (this.fly && this.ground && lift < -0.5 && !input.jump) { this.fly = false; this.on?.('walk'); }
    this.#axis(0, v[0] * dt); this.#axis(2, v[2] * dt);
    const [x0, z0, x1, z1] = this.box; p[0] = clamp(p[0], x0, x1); p[2] = clamp(p[2], z0, z1); if (p[1] > 176) { p[1] = 176; v[1] = min(v[1], 0); } if (p[1] < 1) p[1] = 60;
    this.lift *= exp(-dt * 11); const g = hypot(v[0], v[2]); this.speed = g; if (this.ground && !this.fly) { this.bob += g * dt; this.walked += g * dt; if (this.walked > (fast ? 2.5 : 1.95)) { this.walked = 0; this.on?.('step', this.floorKind(), feet === 255); } } else if (this.swim) { this.walked += g * dt; if (this.walked > 3) { this.walked = 0; this.on?.(this.under ? 'stroke' : 'paddle'); } }
  }
  camera(cam, calm) {
    const p = this.p, b = calm || this.fly || this.swim ? 0 : min(1, this.speed / 4) * 0.032, a = this.bob * 1.62; let y = p[1] + EYE + this.lift + abs(cos(a)) * b; const top = this.surface(p[0], p[2]); if (top > 0 && this.swim) { const d = y - top; if (abs(d) < 0.11) y = top + (this.under ? -0.11 : 0.11); } // never exactly on the water line
    cam.p = [p[0] + cos(this.yaw) * sin(a) * b, y, p[2] - sin(this.yaw) * sin(a) * b]; cam.yaw = this.yaw; cam.pitch = this.pitch;
  }
}
