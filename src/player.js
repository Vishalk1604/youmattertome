// First person walking with real collisions against the original block shapes.
export class Player {
  constructor(world) { this.w = world; this.p = { x: 0, y: 0, z: 0 }; this.v = { x: 0, y: 0, z: 0 }; this.yaw = 0; this.pitch = 0; this.ground = false; this.eye = 1.56; this.lift = 0; this.bob = 0; this.swim = false; }
  cell(x, y, z) { const [W, H, D] = this.w.size; return x < 0 || z < 0 || y < 0 || x >= W || z >= D || y >= H ? 0 : this.w.grid[(y * D + z) * W + x]; }
  hits(x, y, z) {
    const r = 0.28, h = 1.7, x0 = x - r, x1 = x + r, y0 = y, y1 = y + h, z0 = z - r, z1 = z + r;
    for (let j = Math.floor(y0) - 1; j <= Math.floor(y1); j++) for (let k = Math.floor(z0); k <= Math.floor(z1); k++) for (let i = Math.floor(x0); i <= Math.floor(x1); i++) {
      const s = this.cell(i, j, k); if (!s || s >= 254) continue;
      for (const b of this.w.shapes[s]) if (x1 > i + b[0] / 16 && x0 < i + b[3] / 16 && y1 > j + b[1] / 16 && y0 < j + b[4] / 16 && z1 > k + b[2] / 16 && z0 < k + b[5] / 16) return true;
    }
    return false;
  }
  axis(a, d) {
    const p = this.p; if (!d) return; const n = Math.ceil(Math.abs(d) / 0.12), s = d / n;
    for (let i = 0; i < n; i++) {
      const o = p[a]; p[a] += s; if (!this.hits(p.x, p.y, p.z)) continue;
      if (a !== 'y' && (this.ground || this.swim)) { // walk up steps without needing to jump
        const y = p.y; let ok = false;
        for (let u = 0.125; u <= 1.07; u += 0.0625) if (!this.hits(p.x, y + u, p.z)) { p.y = y + u; ok = true; break; }
        if (ok) { const q = p[a]; p[a] = o; const clear = !this.hits(p.x, p.y, p.z); p[a] = q; if (clear) { this.lift -= p.y - y; continue; } p.y = y; }
      }
      p[a] = o;
      if (a === 'y') { // settle exactly on the surface
        let lo = 0, hi = s; for (let q = 0; q < 6; q++) { const m = (lo + hi) / 2; if (this.hits(p.x, o + m, p.z)) hi = m; else lo = m; } p.y = o + lo; if (d < 0) this.ground = true; this.v.y = 0;
      } else this.v[a] = 0;
      return;
    }
  }
  update(dt, input) {
    const { p, v } = this, [W, , D] = this.w.size;
    const body = this.cell(Math.floor(p.x), Math.floor(p.y + 0.7), Math.floor(p.z)), feet = this.cell(Math.floor(p.x), Math.floor(p.y + 0.1), Math.floor(p.z));
    this.swim = body === 255; const climb = feet === 254 || body === 254;
    const sp = (input.run ? 6.6 : 4.1) * (this.swim ? 0.62 : 1), s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    let fx = input.x, fz = input.y; const l = Math.hypot(fx, fz); if (l > 1) { fx /= l; fz /= l; }
    const tx = (fx * c - fz * s) * sp, tz = (-fx * s - fz * c) * sp, k = 1 - Math.exp(-dt * (this.ground ? 13 : 5));
    v.x += (tx - v.x) * k; v.z += (tz - v.z) * k;
    if (this.swim) { v.y += ((input.jump ? 3 : 1.1) - v.y) * Math.min(1, dt * 4); }
    else if (feet === 255) { v.y += ((input.jump ? 5 : 0) - v.y) * Math.min(1, dt * 6); }
    else if (climb) v.y = fz > 0.1 || input.jump ? 2.8 : input.down ? -2.5 : Math.max(v.y - dt * 12, -1.2);
    else { v.y = Math.max(v.y - 25 * dt, -38); if (input.jump && this.ground) v.y = 7.9; }
    this.ground = false; this.axis('y', v.y * dt); if (!this.ground && v.y <= 0 && this.hits(p.x, p.y - 0.03, p.z)) this.ground = true;
    this.axis('x', v.x * dt); this.axis('z', v.z * dt);
    p.x = Math.min(W - 6, Math.max(6, p.x)); p.z = Math.min(D - 6, Math.max(6, p.z)); if (p.y < 1) p.y = 60;
    this.lift *= Math.exp(-dt * 11); const g = Math.hypot(v.x, v.z); if (this.ground) this.bob += g * dt; this.speed = g;
  }
  camera(cam, calm) {
    const b = calm ? 0 : Math.min(1, this.speed / 4) * 0.035; cam.position.set(this.p.x + Math.cos(this.yaw) * Math.sin(this.bob * 1.7) * b, this.p.y + this.eye + this.lift + Math.abs(Math.cos(this.bob * 1.7)) * b, this.p.z - Math.sin(this.yaw) * Math.sin(this.bob * 1.7) * b);
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
