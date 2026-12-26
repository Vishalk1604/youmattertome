package ours.avatars.rig;

import java.util.Arrays;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/** Wraps a 64x64 Minecraft skin around a solved body. Eight numbers per corner: place, texture place, normal. Four corners per face. */
public final class Mesh {
    public float[] d = new float[8 * 4 * 256]; public int n;
    private final Vector3f v = new Vector3f(), m = new Vector3f();

    private void corner(Rig.Ring r, float x, float y, float z, float u, float w, float nx, float ny, float nz, float s) {
        if (n + 8 > d.length) d = Arrays.copyOf(d, d.length * 2);
        v.set(x, y, z).rotate(r.r).add(r.p).mul(s); m.set(nx, ny, nz).rotate(r.r); d[n++] = v.x; d[n++] = v.y; d[n++] = v.z; d[n++] = u / 64; d[n++] = w / 64; d[n++] = m.x; d[n++] = m.y; d[n++] = m.z;
    }

    /** One face strip between ring a (upper on the skin) and ring b. */
    private void side(Rig.Ring a, Rig.Ring b, float xa, float za, float xb, float zb, float ya, float yb, float u0, float u1, float v0, float v1, float nx, float nz, float s) {
        corner(a, xb, ya, zb, u1, v0, nx, 0, nz, s); corner(a, xa, ya, za, u0, v0, nx, 0, nz, s); corner(b, xa, yb, za, u0, v1, nx, 0, nz, s); corner(b, xb, yb, zb, u1, v1, nx, 0, nz, s);
    }

    /** A box along rings. top is the ring at the upper end, bottom the lower end; e makes it a little larger for the second skin layer. */
    private void box(Rig.Ring[] l, boolean ringsGoUp, float x0, float x1, float zb, float zf, float h, float e, float u, float w, float s) {
        int wd = Math.round(x1 - x0), dp = Math.round(zf - zb), k = l.length - 1; float X0 = x0 - e, X1 = x1 + e, Z0 = zb - e, Z1 = zf + e;
        for (int i = 0; i < k; i++) {
            Rig.Ring a = l[ringsGoUp ? k - i : i], b = l[ringsGoUp ? k - i - 1 : i + 1]; float ya = i == 0 ? e : 0, yb = i == k - 1 ? -e : 0, v0 = w + dp + h * i / k, v1 = w + dp + h * (i + 1) / k;
            side(a, b, X0, Z0, X0, Z1, ya, yb, u, u + dp, v0, v1, -1, 0, s);                                     // the avatar's right
            side(a, b, X0, Z1, X1, Z1, ya, yb, u + dp, u + dp + wd, v0, v1, 0, 1, s);                            // front
            side(a, b, X1, Z1, X1, Z0, ya, yb, u + dp + wd, u + 2 * dp + wd, v0, v1, 1, 0, s);                   // left
            side(a, b, X1, Z0, X0, Z0, ya, yb, u + 2 * dp + wd, u + 2 * dp + 2 * wd, v0, v1, 0, -1, s);          // back
        }
        Rig.Ring t = l[ringsGoUp ? k : 0], b = l[ringsGoUp ? 0 : k]; float a0 = u + dp, a1 = a0 + wd, b1 = a1 + wd;
        corner(t, X1, e, Z0, a1, w, 0, 1, 0, s); corner(t, X0, e, Z0, a0, w, 0, 1, 0, s); corner(t, X0, e, Z1, a0, w + dp, 0, 1, 0, s); corner(t, X1, e, Z1, a1, w + dp, 0, 1, 0, s);
        corner(b, X1, -e, Z1, b1, w + dp, 0, -1, 0, s); corner(b, X0, -e, Z1, a1, w + dp, 0, -1, 0, s); corner(b, X0, -e, Z0, a1, w, 0, -1, 0, s); corner(b, X1, -e, Z0, b1, w, 0, -1, 0, s);
    }

    private static final Rig.Ring[] pair(Rig.Ring head) { Rig.Ring b = new Rig.Ring(); b.r.set(head.r); b.p.set(0, 8, 0).rotate(head.r).add(head.p); return new Rig.Ring[] { head, b }; }

    public Mesh head(Rig r) { n = 0; Rig.Ring[] h = pair(r.head); box(h, true, -4, 4, -4, 4, 8, 0, 0, 0, r.scale); box(h, true, -4, 4, -4, 4, 8, .5f, 32, 0, r.scale); return this; }

    public Mesh top(Rig r, boolean slim) {
        n = 0; float s = r.scale, a = slim ? 2 : 3; box(r.torso, true, -4, 4, -2, 2, 12, 0, 16, 16, s); box(r.torso, true, -4, 4, -2, 2, 12, .28f, 16, 32, s);
        box(r.rArm, false, -a, 1, -2, 2, 12, 0, 40, 16, s); box(r.rArm, false, -a, 1, -2, 2, 12, .25f, 40, 32, s); box(r.lArm, false, -1, a, -2, 2, 12, 0, 32, 48, s); box(r.lArm, false, -1, a, -2, 2, 12, .25f, 48, 48, s); return this;
    }

    public Mesh legs(Rig r, boolean skirt) {
        n = 0; float s = r.scale; box(r.rLeg, false, -2, 2, -2, 2, 12, 0, 0, 16, s); box(r.lLeg, false, -2, 2, -2, 2, 12, -.01f, 16, 48, s); if (skirt) { skirt(r); return this; }
        box(r.rLeg, false, -2, 2, -2, 2, 12, .25f, 0, 32, s); box(r.lLeg, false, -2, 2, -2, 2, 12, .24f, 0, 48, s); return this;
    }

    // ---- free shapes: a skirt, long hair, flowers and a bag. All in the space of the body before its scale.

    private float s = 1; private final Vector3f e1 = new Vector3f(), e2 = new Vector3f();
    private static Vector3f v(float x, float y, float z) { return new Vector3f(x, y, z); }
    private static Vector3f on(Vector3f p, Quaternionf r, float x, float y, float z) { return new Vector3f(x, y, z).rotate(r).add(p); }

    private void put(Vector3f p, float u, float w) { if (n + 8 > d.length) d = Arrays.copyOf(d, d.length * 2); d[n++] = p.x * s; d[n++] = p.y * s; d[n++] = p.z * s; d[n++] = u / 64; d[n++] = w / 64; d[n++] = m.x; d[n++] = m.y; d[n++] = m.z; }

    /** Four corners as seen from outside: upper left, upper right, lower right, lower left. */
    private void quad(Vector3f ul, Vector3f ur, Vector3f lr, Vector3f ll, float u0, float v0, float u1, float v1) {
        e1.set(ul).sub(lr); e2.set(ll).sub(ur); m.set(e1).cross(e2); if (m.lengthSquared() < 1e-9f) m.set(0, 1, 0); m.normalize(); put(ur, u1, v0); put(ul, u0, v0); put(ll, u0, v1); put(lr, u1, v1);
    }

    /** A box around a middle point; every side shows the same part of the picture. */
    private void block(Vector3f c, Quaternionf r, float hx, float hy, float hz, float u, float w, float uw, float uh) {
        Vector3f[] q = new Vector3f[8]; for (int i = 0; i < 8; i++) q[i] = on(c, r, (i & 1) == 0 ? -hx : hx, (i & 2) == 0 ? -hy : hy, (i & 4) == 0 ? -hz : hz); float U = u + uw, V = w + uh;
        quad(q[6], q[7], q[5], q[4], u, w, U, V); quad(q[3], q[2], q[0], q[1], u, w, U, V); quad(q[7], q[3], q[1], q[5], u, w, U, V); quad(q[2], q[6], q[4], q[0], u, w, U, V); quad(q[2], q[3], q[7], q[6], u, w, U, V); quad(q[4], q[5], q[1], q[0], u, w, U, V);
    }

    /** A flat band from a to b, for straps and stems. */
    private void bar(Vector3f a, Vector3f b, Vector3f side, float hw, float ht, float u, float w, float uw, float uh) {
        Vector3f y = new Vector3f(b).sub(a); float len = y.length(); if (len < 1e-3f) return; y.div(len); Vector3f x = new Vector3f(side).sub(new Vector3f(y).mul(side.dot(y))).normalize(), z = new Vector3f(x).cross(y);
        block(new Vector3f(a).add(b).mul(.5f), new org.joml.Matrix3f(x, y, z).getNormalizedRotation(new Quaternionf()), hw, len / 2 + ht * .6f, ht, u, w, uw, uh);
    }

    /** One wide skirt around both legs, however they move. It wears the picture of the legs, so every outfit can have one. */
    private void skirt(Rig r) {
        s = r.scale; final int rows = 12; Vector3f[][] o = new Vector3f[rows][12]; Quaternionf q = new Quaternionf(); Vector3f c = new Vector3f();
        for (int i = 0; i < rows; i++) {
            float k = i / 11f, x0 = 9, x1 = -9, z0 = 9, z1 = -9, flare = .31f + 1.1f * k * k + .3f * k;
            if (i == 0) { q.set(r.torso[0].r); c.set(r.torso[0].p); x0 = -4; x1 = 4; z0 = -2; z1 = 2; }
            else {
                Rig.Ring a = r.rLeg[i], b = r.lLeg[i]; q.set(a.r).slerp(b.r, .5f); if (i < 5) q.set(new Quaternionf(r.hipRot).slerp(q, .25f + .15f * i)); c.set(a.p).add(b.p).mul(.5f); float off = r.raise * Rig.smooth((i - 1.5f) / 3.5f); if (r.hang > 0) { Vector3f z = v(0, 0, 1).rotate(r.hipRot); q.slerp(new Quaternionf().rotationY((float) Math.atan2(z.x, z.z)), r.hang); c.lerp(v(0, -i, 0).add(r.torso[0].p), r.hang); } Quaternionf back = new Quaternionf(q).conjugate();
                for (Rig.Ring l : new Rig.Ring[] { a, b }) for (int j = 0; j < 4; j++) { Vector3f g = on(l.p, l.r, (j & 1) == 0 ? -2 : 2, 0, (j & 2) == 0 ? -2 : 2); if (off > 0 && l == a) g.lerp(on(b.p, b.r, (j & 1) == 0 ? -4.5f : 0, 0, (j & 2) == 0 ? -2 : 2), off); g.sub(c).rotate(back); x0 = Math.min(x0, g.x); x1 = Math.max(x1, g.x); z0 = Math.min(z0, g.z); z1 = Math.max(z1, g.z); }
            }
            flare += r.swirl * 2.7f * k * (.35f + .65f * k); if (r.twist != 0) q.rotateY(r.twist * k); c.add(r.drag.x * k * k, 0, r.drag.z * k * k);
            x0 -= flare; x1 += flare; z0 -= flare; z1 += flare; float f = .12f + .5f * k, w = x1 - x0, h = z1 - z0;
            // once around: front from right to left, left side, back, right side; every second point stands out as a fold
            float[][] p = { { x0, z1 }, { x0 + w * .25f, z1 + f }, { x0 + w * .5f, z1 - f * .4f }, { x0 + w * .75f, z1 + f }, { x1, z1 }, { x1 + f, z0 + h * .5f }, { x1, z0 }, { x0 + w * .75f, z0 - f }, { x0 + w * .5f, z0 + f * .4f }, { x0 + w * .25f, z0 - f }, { x0, z0 }, { x0 - f, z0 + h * .5f } };
            for (int j = 0; j < 12; j++) o[i][j] = on(c, q, p[j][0], r.swirl == 0 ? 0 : r.swirl * k * k * (1.5f + 1.1f * (float) Math.sin(j * Math.PI / 2 + r.wave)), p[j][1]);
        }
        float[] u = { 4, 6, 20, 22, 24, 26, 28, 30, 12, 14, 0, 2 }; boolean[] left = { false, false, true, true, true, true, true, true, false, false, false, false };
        for (int i = 0; i + 1 < rows; i++) { float a = i, b = i + 1; for (int j = 0; j < 12; j++) { int k = (j + 1) % 12; float w = left[j] ? 52 : 20; quad(o[i][j], o[i][k], o[i + 1][k], o[i + 1][j], u[j], w + a, u[j] + 2, w + b); } }
    }

    /** Everything that is not part of a skin. flowers and bag: 0 none, 1 left, 2 right; hair: 0 none, 1 long, 2 curls. */
    public Mesh extras(Rig r, int flowers, int bag, int hair) {
        n = 0; s = r.scale; if (hair == 1) hair(r); if (hair == 2) curls(r); if (bag > 0) bag(r, bag == 1); if (flowers > 0) flowers(r, flowers == 1); return this;
    }

    /** An object from a file at one of the places on or beside the body. With no model it is the bunch of sunflowers. */
    public Mesh thing(Rig r, Thing t, String at, float[] off, float[] rot, float size) {
        n = 0; s = r.scale; Vector3f p = new Vector3f(); Quaternionf q = Thing.place(r, at, p); p.add(new Vector3f(off[0], off[1], off[2]).rotate(q)); q.mul(Thing.turn(rot)); if (t == null) { bunch(p, q, false, size * .88f); return this; }
        if (d.length < t.size()) d = new float[t.size()];
        for (; n < t.size(); n += 8) { v.set(t.d[n], t.d[n + 1], t.d[n + 2]).mul(size).rotate(q).add(p).mul(s); m.set(t.d[n + 5], t.d[n + 6], t.d[n + 7]).rotate(q); d[n] = v.x; d[n + 1] = v.y; d[n + 2] = v.z; d[n + 3] = t.d[n + 3]; d[n + 4] = t.d[n + 4]; d[n + 5] = m.x; d[n + 6] = m.y; d[n + 7] = m.z; }
        return this;
    }

    /** Loose curls that stand out from the head: full on top, falling over the forehead, thinner to the neck. */
    private void curls(Rig r) {
        java.util.Random g = new java.util.Random(12); Rig.Ring h = r.head;
        for (int i = 0; i < 62; i++) {
            float a = (g.nextFloat() - .5f) * 8.2f, b = (g.nextFloat() - .5f) * 8.2f, x, y, z, k = .62f + g.nextFloat() * .5f; int f = i < 26 ? 0 : i < 36 ? 1 : i < 44 ? 2 : i < 52 ? 3 : 4;
            if (f == 0) { x = a; z = b; y = 8.35f + g.nextFloat() * .5f - (x * x + z * z) * .014f; } else if (f == 1) { x = (i - 26 - 4.5f) * .88f; y = 7.1f - g.nextFloat() * 1.3f; z = 4.45f + g.nextFloat() * .3f; } else if (f == 4) { x = a; y = 8 - g.nextFloat() * 5.4f; z = -4.5f; } else { x = f == 2 ? -4.45f : 4.45f; z = b; y = 8 - g.nextFloat() * (z > 1.5f ? 2 : 4); }
            block(on(h.p, h.r, x, y, z), new Quaternionf(h.r).rotateY(g.nextFloat() * 1.4f - .7f).rotateX(g.nextFloat() * 1.4f - .7f).rotateZ(g.nextFloat() * 1.4f - .7f), k, k * .8f, k, 16 + g.nextInt(12), 48 + g.nextInt(12), 3, 3);
        }
    }

    private void hair(Rig r) {
        Rig.Ring h = r.head; Rig.Ring[] t = r.torso; Vector3f[][] o = new Vector3f[7][];
        float[][] c = { { 4.3f, -4.1f, -4.75f }, { 4.45f, -3.7f, -5.2f }, { 4.4f, -2.1f, -4.7f }, { 4.35f, -2.1f, -4.25f }, { 3.9f, -2.1f, -3.9f }, { 3.2f, -2.1f, -3.5f }, { 2.2f, -2.1f, -2.9f } }; int[] at = { 0, 0, 12, 10, 8, 6, 4 }; float[] down = { 0, 3, 5.4f, 7.6f, 9.8f, 12, 14.6f };
        for (int i = 0; i < 7; i++) { Rig.Ring g = i < 2 ? h : t[at[i]]; float y = i == 0 ? 3.6f : i == 1 ? .4f : 0, w = c[i][0], in = c[i][1], ou = c[i][2]; o[i] = new Vector3f[] { on(g.p, g.r, w, y, in), on(g.p, g.r, w * .8f, y, ou), on(g.p, g.r, 0, y, ou - .25f), on(g.p, g.r, -w * .8f, y, ou), on(g.p, g.r, -w, y, in) }; }
        if (r.loose > 0 || r.swirl > 0 || r.drag.lengthSquared() > 0) for (int i = 2; i < 7; i++) { float k = (i - 1) / 5f; for (int j = 0; j < 5; j++) {
            Vector3f g = o[i][j]; if (r.loose > 0) g.lerp(new Vector3f(o[1][j]).add(0, -(down[i] - down[1]), 0), r.loose);
            Vector3f f = new Vector3f(g).sub(h.p); f.y = 0; if (f.lengthSquared() > .01f) { f.normalize(); Vector3f side = new Vector3f(f.z, 0, -f.x); g.add(f.mul(r.swirl * 2.6f * k * k)).add(side.mul(r.twist * 5.5f * k * k)).add(0, r.swirl * 1.3f * k * k, 0); } g.add(r.drag.x * .45f * k, 0, r.drag.z * .45f * k); } }
        for (int i = 0; i < 6; i++) { float a = 48 + down[i] * 16 / 14.6f, b = 48 + down[i + 1] * 16 / 14.6f; float[] u = { 0, 2, 8, 14, 16 }; for (int j = 0; j < 4; j++) quad(o[i][j], o[i][j + 1], o[i + 1][j + 1], o[i + 1][j], u[j], a, u[j + 1], b); }
    }

    /** Sunflowers in black paper with a golden edge, held upright in a fist. */
    private void flowers(Rig r, boolean left) {
        Rig.Ring h = (left ? r.lArm : r.rArm)[11]; Quaternionf q = new Quaternionf(h.r).rotateX((float) Math.toRadians(80)); bunch(on(h.p, h.r, left ? .5f : -.5f, 0, 0), q, left, .88f);
    }

    private void bunch(Vector3f p, Quaternionf q, boolean left, float k) {
        final int first = n;
        float[] y = { -4.6f, 1.6f, 6.4f }, w = { 1.1f, 2.25f, 3.7f }, tv = { 32, 23, 16 };      // the paper
        for (int i = 0; i < 2; i++) for (int j = 0; j < 8; j++) { double a = j * Math.PI / 4, b = (j + 1) * Math.PI / 4; float sa = (float) Math.sin(a), ca = (float) Math.cos(a), sb = (float) Math.sin(b), cb = (float) Math.cos(b), t = .55f * (i + 1); float hi = y[i + 1] + (i == 1 ? .5f : 0);
            quad(on(p, q, sa * w[i + 1], hi - (i == 1 && j % 2 == 0 ? 1 : 0), ca * w[i + 1]), on(p, q, sb * w[i + 1], hi - (i == 1 && j % 2 == 1 ? 1 : 0), cb * w[i + 1]), on(p, q, sb * w[i], y[i], cb * w[i]), on(p, q, sa * w[i], y[i], ca * w[i]), j * 4, tv[i + 1], j * 4 + 4, tv[i]); }
        block(on(p, q, 0, -5.3f, 0), q, .55f, .9f, .55f, 40, 32, 8, 8); block(on(p, q, 0, -2.7f, 0), q, 1.38f, .38f, 1.38f, 48, 32, 8, 8); block(on(p, q, 0, -2.7f, 0), new Quaternionf(q).rotateY(.785f), 1.38f, .36f, 1.38f, 48, 32, 8, 8);   // stems and a golden ribbon
        for (int j = 0; j < 4; j++) { double a = new double[] { 1.55, .82, -.85, 2.35 }[j] * (left ? -1 : 1); float sa = (float) Math.sin(a), ca = (float) Math.cos(a); quad(on(p, q, sa * .6f, 10.6f, ca * .6f), on(p, q, sa * 5, 10.6f, ca * 5), on(p, q, sa * 4, 4.2f, ca * 4), on(p, q, sa * .5f, 4.2f, ca * .5f), j % 2 * 8 + 32, 0, j % 2 * 8 + 40, 14); }
        for (int j = 0; j < 5; j++) { Quaternionf l = new Quaternionf(q).rotateY((float) (j * Math.PI * .4 + .5)).rotateX(1.05f); quad(on(on(p, q, 0, 4.4f, 0), l, -1.7f, 6.4f, 0), on(on(p, q, 0, 4.4f, 0), l, 1.7f, 6.4f, 0), on(on(p, q, 0, 4.4f, 0), l, 1.7f, 1, 0), on(on(p, q, 0, 4.4f, 0), l, -1.7f, 1, 0), 48, 0, 64, 16); }
        sun(on(p, q, .3f, 8.3f, 2.1f), new Quaternionf(q).rotateX(.8f), 3.4f); sun(on(p, q, left ? 2.6f : -2.6f, 7.6f, -.7f), new Quaternionf(q).rotateZ(left ? -.75f : .75f).rotateX(-.95f + .5f), 2.75f); sun(on(p, q, left ? -1.3f : 1.3f, 8.2f, -2.2f), new Quaternionf(q).rotateX(-.85f).rotateZ(left ? .3f : -.3f), 3);
        final float px = p.x * s, py = p.y * s, pz = p.z * s; for (int i = first; i < n; i += 8) { d[i] = px + (d[i] - px) * k; d[i + 1] = py + (d[i + 1] - py) * k; d[i + 2] = pz + (d[i + 2] - pz) * k; }     // the whole bouquet a little smaller, around the fist
    }

    /** One sunflower; its face looks along the y axis of the rotation. */
    private void sun(Vector3f c, Quaternionf r, float w) {
        for (int i = 0; i < 2; i++) { Quaternionf q = new Quaternionf(r).rotateY(i * .55f); float y = -.25f * i, k = w * (1 + .08f * i), lift = .55f; Vector3f mid = on(c, q, 0, y, 0);
            // four quarters whose outer corners bend up a little, so the flower is a shallow bowl
            for (int j = 0; j < 4; j++) { Quaternionf t = new Quaternionf(q).rotateY((float) (j * Math.PI / 2)); float u = i * 16; quad(on(c, t, -k, y + lift, -k), on(c, t, 0, y + lift * .4f, -k), mid, on(c, t, -k, y + lift * .4f, 0), u, 0, u + 8, 8); } }
        block(on(c, r, 0, .2f, 0), r, w * .3f, .38f, w * .3f, 6, 6, 4, 4);
    }

    private void bag(Rig r, boolean left) {
        float g = left ? 1 : -1; Vector3f o = r.torso[10].p; Quaternionf ch = r.chestRot; Vector3f down = new Vector3f(0, -1, 0).rotate(ch).add(0, -1.3f, 0).normalize(), fwd = new Vector3f(0, 0, 1).rotate(ch); fwd.y = 0; if (fwd.lengthSquared() < .01f) fwd.set(0, 0, 1); fwd.normalize();
        Vector3f z = new Vector3f(fwd).sub(new Vector3f(down).mul(fwd.dot(down))).normalize(), yy = new Vector3f(down).negate(), x = new Vector3f(yy).cross(z); Quaternionf q = new org.joml.Matrix3f(x, yy, z).getNormalizedRotation(new Quaternionf());
        Vector3f c = on(o, ch, g * 5.5f, 1.8f, -2.6f).add(new Vector3f(down).mul(11.4f)).add(new Vector3f(z).mul(-1.1f)); Quaternionf tilt = new Quaternionf(q).rotateX(-.12f);
        // body: a little longer at the bottom, rounded corners from three slices, a flap and two silver rings
        block(c, tilt, .95f, 2.05f, 3.35f, 0, 32, 20, 14); block(on(c, tilt, 0, -.25f, 0), tilt, .8f, 1.5f, 3.85f, 0, 34, 20, 12); block(on(c, tilt, 0, -2.1f, 0), tilt, .7f, .35f, 2.9f, 0, 42, 20, 4); block(on(c, tilt, 0, 1.15f, 0), tilt, 1.12f, 1.05f, 3.45f, 0, 32, 20, 8);
        Vector3f f = on(c, tilt, 0, 2.3f, 2.7f), b = on(c, tilt, 0, 2.3f, -2.7f); for (Vector3f e : new Vector3f[] { f, b }) block(e, tilt, .42f, .5f, .28f, 32, 32, 8, 8);
        // the strap runs from the front ring under the arm, up the chest, over the shoulder and down the back
        Vector3f[] l = { on(f, tilt, 0, .4f, 0), on(o, ch, g * 4.5f, -6.4f, 1.6f), on(o, ch, g * 3.75f, -4.6f, 2.55f), on(o, ch, g * 3.6f, 1.6f, 2.55f), on(o, ch, g * 3.6f, 2.5f, 1.6f), on(o, ch, g * 3.6f, 2.5f, -1.6f), on(o, ch, g * 3.7f, 1.4f, -2.6f), on(o, ch, g * 4.4f, -4, -2.7f), on(b, tilt, 0, .4f, 0) }; Vector3f sd = new Vector3f(1, 0, 0).rotate(ch);
        for (int i = 0; i + 1 < l.length; i++) bar(l[i], l[i + 1], i == 1 ? new Vector3f(sd).add(new Vector3f(0, 0, -g).rotate(ch)) : i == 0 || i == l.length - 2 ? z : sd, .42f, .13f, 24, 32, 8, 8);
    }
}
