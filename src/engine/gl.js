// The few WebGL 2 helpers everything else is built on.
export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) return null;
  gl.x = { float: gl.getExtension('EXT_color_buffer_float'), half: gl.getExtension('EXT_color_buffer_half_float'), multi: gl.getExtension('WEBGL_multi_draw'), aniso: gl.getExtension('EXT_texture_filter_anisotropic'), par: gl.getExtension('KHR_parallel_shader_compile'), lin: gl.getExtension('OES_texture_float_linear') };
  const pv = gl.getExtension('WEBGL_provoking_vertex'); pv?.provokingVertexWEBGL(pv.FIRST_VERTEX_CONVENTION_WEBGL); // without this, Windows browsers add a slow extra step to every flat value
  const d = gl.getExtension('WEBGL_debug_renderer_info'); gl.gpu = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''; gl.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE); return gl;
}
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DArray;precision highp sampler2DShadow;precision highp usampler3D;\n';
export class Program {
  constructor(gl, name, vs, fs, def = {}) { this.gl = gl; this.name = name; const d = Object.entries(def).filter(([, v]) => v !== false && v !== 0).map(([k, v]) => `#define ${k} ${v === true ? 1 : v}\n`).join(''); const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, HEAD + d + s); gl.compileShader(o); return o; }; this.v = mk(gl.VERTEX_SHADER, vs); this.f = mk(gl.FRAGMENT_SHADER, fs); this.p = gl.createProgram(); gl.attachShader(this.p, this.v); gl.attachShader(this.p, this.f); gl.linkProgram(this.p); this.u = null; }
  get ready() { const x = this.gl.x.par; return !!this.u || !x || this.gl.getProgramParameter(this.p, x.COMPLETION_STATUS_KHR); }
  finish() {
    const gl = this.gl; if (!gl.getProgramParameter(this.p, gl.LINK_STATUS)) { const num = (s) => (gl.getShaderSource(s) ?? '').split('\n'), e = (gl.getShaderInfoLog(this.v) || gl.getShaderInfoLog(this.f) || gl.getProgramInfoLog(this.p) || 'link failed').slice(0, 900), l = /ERROR: 0:(\d+)/.exec(e)?.[1], src = num(gl.getShaderInfoLog(this.v) ? this.v : this.f); throw new Error(`shader ${this.name}: ${e}${l ? '\n> ' + src[l - 1]?.slice(0, 300) : ''}`); }
    this.u = new Map(); let unit = 0; const n = gl.getProgramParameter(this.p, gl.ACTIVE_UNIFORMS); gl.useProgram(this.p);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(this.p, i), k = a.name.replace('[0]', ''), loc = gl.getUniformLocation(this.p, a.name), s = [gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW, gl.UNSIGNED_INT_SAMPLER_3D].includes(a.type); if (s) gl.uniform1i(loc, unit); this.u.set(k, { loc, t: a.type, unit: s ? unit++ : -1 }); }
    gl.deleteShader(this.v); gl.deleteShader(this.f); return this;
  }
  use(...sets) { if (!this.u) this.finish(); this.gl.useProgram(this.p); for (const s of sets) this.set(s); return this; }
  set(o) {
    const gl = this.gl; for (const k in o) { const u = this.u.get(k); if (!u) continue; const v = o[k]; switch (u.t) {
      case gl.FLOAT: v.length ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, v); break; case gl.INT: case gl.BOOL: gl.uniform1i(u.loc, v); break;
      default: gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(v.target, v.id); gl.bindSampler(u.unit, v.sampler ?? null); } } return this;
  }
}
export function texture(gl, o) { // { w, h, d?, fmt: [internal, format, type], data?, filter, wrap, mips, compare }
  const target = o.d ? (o.array ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_3D) : gl.TEXTURE_2D, id = gl.createTexture(), [i, f, t] = o.fmt; gl.bindTexture(target, id); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  if (o.storage || o.d) { if (o.d) gl.texStorage3D(target, o.mips ?? 1, i, o.w, o.h, o.d); else gl.texStorage2D(target, o.mips ?? 1, i, o.w, o.h); if (o.data) o.d ? gl.texSubImage3D(target, 0, 0, 0, 0, o.w, o.h, o.d, f, t, o.data) : gl.texSubImage2D(target, 0, 0, 0, o.w, o.h, f, t, o.data); } else gl.texImage2D(target, 0, i, o.w, o.h, 0, f, t, o.data ?? null);
  const near = o.filter === 'nearest', mag = near ? gl.NEAREST : gl.LINEAR; gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, o.min ?? mag); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, ...(o.d && !o.array ? [gl.TEXTURE_WRAP_R] : [])]) gl.texParameteri(target, w, o.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  if (o.wrapS) gl.texParameteri(target, gl.TEXTURE_WRAP_S, o.wrapS); if (o.compare) { gl.texParameteri(target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(target, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); } return { target, id, w: o.w, h: o.h, d: o.d };
}
export function target(gl, colors, depth = null) { const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); colors.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.id, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.id, 0); if (!colors.length) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); } const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer ' + s.toString(16)); const t = colors[0] ?? depth; return { fb, w: t.w, h: t.h, tex: colors[0], colors, depth }; }
export const free = (gl, ...t) => t.forEach((q) => { if (!q) return; if (q.fb) { gl.deleteFramebuffer(q.fb); q.colors.forEach((c) => gl.deleteTexture(c.id)); if (q.depth) gl.deleteTexture(q.depth.id); } else gl.deleteTexture(q.id); });
export const bind = (gl, t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); if (t) gl.viewport(0, 0, t.w, t.h); };
export const FULL = 'out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
export const fmt = (gl) => ({ hdr: [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT], half: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], f32: [gl.RGBA32F, gl.RGBA, gl.FLOAT], rgba: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], bits: [gl.R32UI, gl.RED_INTEGER, gl.UNSIGNED_INT], rg: [gl.RG8, gl.RG, gl.UNSIGNED_BYTE], r: [gl.R8, gl.RED, gl.UNSIGNED_BYTE], depth: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT], depth16: [gl.DEPTH_COMPONENT16, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT] });

// ---- matrices, column by column
export const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const perspective = (fov, asp, n, f, jx = 0, jy = 0) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, jx, jy, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]); };
/** the camera sits at 0,0,0: everything is drawn relative to it */
export const rotationView = (yaw, pitch, roll = 0) => { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll), r = [cy, 0, -sy], u = [sy * sp, cp, cy * sp], b = [sy * cp, -sp, cy * cp], R = r.map((v, i) => v * cr + u[i] * sr), U = u.map((v, i) => v * cr - r[i] * sr); return new Float32Array([R[0], U[0], b[0], 0, R[1], U[1], b[1], 0, R[2], U[2], b[2], 0, 0, 0, 0, 1]); };
export const invert = (m) => { const o = new Float32Array(16), [a, b, c, d, e, f, g, h, i, j, k, l, n, p, q, r] = m, A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, E = b * g - c * f, F = b * h - d * f, G = c * h - d * g, H = i * p - j * n, I = i * q - k * n, J = i * r - l * n, K = j * q - k * p, L = j * r - l * p, M = k * r - l * q, D = 1 / (A * M - B * L + C * K + E * J - F * I + G * H); o.set([f * M - g * L + h * K, c * L - b * M - d * K, p * G - q * F + r * E, k * F - j * G - l * E, g * J - e * M - h * I, a * M - c * J + d * I, q * C - n * G - r * B, i * G - k * C + l * B, e * L - f * J + h * H, b * J - a * L - d * H, n * F - p * C + r * A, j * C - i * F - l * A, f * I - e * K - g * H, a * K - b * I + c * H, p * B - n * E - q * A, i * E - j * B + k * A].map((v) => v * D)); return o; };
