package ours.avatars.rig;

import org.joml.Quaternionf;
import org.joml.Vector3f;

/**
 * Turns a pose into places in space. One pixel is one unit, feet stand on y = 0, and an avatar with yaw 0 looks along +z with its left hand at +x.
 * Limbs bend along a soft curve around each joint, so there are no gaps or hard corners.
 */
public final class Rig {
    /** One slice through a limb: its middle and its rotation. */
    public static final class Ring { public final Vector3f p = new Vector3f(); public final Quaternionf r = new Quaternionf(); }

    public final Ring[] torso = rings(13), lArm = rings(13), rArm = rings(13), lLeg = rings(13), rLeg = rings(13);
    public final Ring head = new Ring();
    public final Vector3f lShoulder = new Vector3f(), rShoulder = new Vector3f(), lHip = new Vector3f(), rHip = new Vector3f();
    public final Quaternionf chestRot = new Quaternionf(), hipRot = new Quaternionf();
    public float scale = 1, swirl, twist, hang, loose, wave, raise;
    public final Vector3f drag = new Vector3f();
    private static final Quaternionf ONE = new Quaternionf();
    private final Quaternionf base = new Quaternionf(), a = new Quaternionf(), b = new Quaternionf(), c = new Quaternionf();
    private final Vector3f v = new Vector3f(), at = new Vector3f();

    private static Ring[] rings(int n) { Ring[] r = new Ring[n]; for (int i = 0; i < n; i++) r[i] = new Ring(); return r; }

    static float smooth(float x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

    /** Rotation at depth s of a chain with two joints j1 and j2 at depths s1 and s2, softened over w1 and w2 to each side. */
    private Quaternionf bend(Quaternionf base, float s, Quaternionf j1, float s1, float w1, Quaternionf j2, float s2, float w2, Quaternionf out) {
        out.set(base).mul(ONE.slerp(j1, smooth((s - s1 + w1) / (2 * w1)), b)); return out.mul(ONE.slerp(j2, smooth((s - s2 + w2) / (2 * w2)), c));
    }

    /** Lays 13 rings along a chain. dir is +1 upwards (torso) or -1 downwards (limbs); ring 0 sits at depth from. */
    private void chain(Ring[] out, Vector3f start, Quaternionf base, float dir, float from, Quaternionf j1, float s1, float w1, Quaternionf j2, float s2, float w2) {
        at.set(0, dir * from, 0).rotate(base).add(start); final int sub = 4; float s = from;
        for (int i = 0; i < 13; i++) {
            bend(base, s, j1, s1, w1, j2, s2, w2, out[i].r); out[i].p.set(at);
            for (int k = 0; k < sub && i < 12; k++) { bend(base, s + .5f / sub, j1, s1, w1, j2, s2, w2, a); at.add(v.set(0, dir / sub, 0).rotate(a)); s += 1f / sub; }
        }
    }

    public Rig solve(Pose p) {
        scale = p.scale; swirl = p.swirl; twist = p.twist; hang = p.hang; loose = p.loose; wave = p.wave; raise = p.raise; drag.set(p.drag).div(p.scale); base.rotationY(p.yaw).mul(p.at(Joint.HIPS)); hipRot.set(base); Vector3f hip = new Vector3f(0, 12, 0).add(p.off.x / p.scale, p.off.y / p.scale, p.off.z / p.scale);
        chain(torso, hip, base, 1, 0, p.at(Joint.WAIST), 4, 2.5f, p.at(Joint.CHEST), 8, 2.5f); chestRot.set(torso[10].r); head.p.set(torso[12].p); head.r.set(torso[12].r).mul(p.at(Joint.HEAD));
        lHip.set(2, 0, 0).rotate(base).add(hip); rHip.set(-2, 0, 0).rotate(base).add(hip);
        legs(p, true); legs(p, false); arm(p, true); arm(p, false); return this;
    }

    private void legs(Pose p, boolean left) {
        Quaternionf r = new Quaternionf(hipRot).mul(p.at(left ? Joint.L_THIGH : Joint.R_THIGH));
        chain(left ? lLeg : rLeg, left ? lHip : rHip, r, -1, 0, p.at(left ? Joint.L_KNEE : Joint.R_KNEE), 6, 2, p.at(left ? Joint.L_ANKLE : Joint.R_ANKLE), 10, 1);
    }

    private void arm(Pose p, boolean left) {
        Quaternionf cr = new Quaternionf(chestRot).mul(p.at(left ? Joint.L_COLLAR : Joint.R_COLLAR)); (left ? lShoulder : rShoulder).set(left ? 5 : -5, 0, 0).rotate(cr).add(torso[10].p);
        chain(left ? lArm : rArm, left ? lShoulder : rShoulder, cr.mul(p.at(left ? Joint.L_SHOULDER : Joint.R_SHOULDER)), -1, -2, p.at(left ? Joint.L_ELBOW : Joint.R_ELBOW), 4, 2, p.at(left ? Joint.L_WRIST : Joint.R_WRIST), 8, 1);
    }

    /** A point of the solved body in pixels of the shared space. */
    public Vector3f world(Vector3f p) { return new Vector3f(p).mul(scale); }
    public Vector3f hand(boolean left) { return world((left ? lArm : rArm)[11].p); }
    public Vector3f foot(boolean left) { return world((left ? lLeg : rLeg)[12].p); }
    public Vector3f eyes() { return new Vector3f(0, 4, 4).rotate(head.r).add(head.p).mul(scale); }
    /** A point fixed to the chest: x to the left, y up from the shoulders, z forward. */
    public Vector3f onChest(float x, float y, float z) { return new Vector3f(x, y, z).rotate(chestRot).add(torso[10].p).mul(scale); }
    public Vector3f onWaist(float x, float y, float z) { return new Vector3f(x, y, z).rotate(torso[4].r).add(torso[4].p).mul(scale); }
    public Vector3f onHead(float x, float y, float z) { return new Vector3f(x, y, z).rotate(head.r).add(head.p).mul(scale); }

    // ---- reaching

    /** Where the hand (or ankle) ends up, in the plane of the bend, for a given bend of the middle joint. */
    private static void planar(float ang, float mid, float end, float dirZ, float[] out) {
        float y = 0, z = 0, ey = 0, ez = 0, s = 0; final float st = .25f;
        while (s < end - 1e-4f) { float t = ang * smooth((s + st / 2 - mid + 2) / 4); y -= Math.cos(t) * st; z += Math.sin(t) * st * dirZ; s += st; if (s <= mid + 1e-4f) { ey = y; ez = z; } }
        out[0] = y; out[1] = z; out[2] = ey; out[3] = ez;
    }

    /**
     * Bends a limb so that its end touches a point. The pole says to which side the elbow or knee should point.
     * Call it after {@link #solve}; it changes the pose and updates the limb. Returns how far the end is away from the point.
     */
    public float reach(Pose p, boolean isArm, boolean left, Vector3f target, Vector3f pole) {
        float mid = isArm ? 4 : 6, end = isArm ? 9 : 10, dirZ = isArm ? 1 : -1, max = (float) (Math.PI * .83);
        Vector3f root = isArm ? (left ? lShoulder : rShoulder) : (left ? lHip : rHip), d = new Vector3f(target).div(scale).sub(root); float len = d.length(); float[] o = new float[4];
        float lo = 0, hi = max; for (int i = 0; i < 18; i++) { float m = (lo + hi) / 2; planar(m, mid, end, dirZ, o); if (o[0] * o[0] + o[1] * o[1] > len * len) lo = m; else hi = m; }
        float ang = (lo + hi) / 2; planar(ang, mid, end, dirZ, o); if (len < 1e-3f) d.set(0, -1, 0); d.normalize();
        Vector3f h = new Vector3f(0, o[0], o[1]).normalize(), e = new Vector3f(0, o[2], o[3]); e.sub(new Vector3f(h).mul(e.dot(h))); if (e.length() < .05f) e.set(0, 0, -dirZ).sub(new Vector3f(h).mul(-dirZ * h.z)); e.normalize();
        Vector3f w = new Vector3f(pole); w.sub(new Vector3f(d).mul(w.dot(d))); if (w.length() < 1e-3f) { w.set(0, -1, .01f).sub(new Vector3f(d).mul(-d.y)); } w.normalize();
        Vector3f n = new Vector3f(h).cross(e), m = new Vector3f(d).cross(w);
        org.joml.Matrix3f A = new org.joml.Matrix3f(h, e, n), B = new org.joml.Matrix3f(d, w, m); Quaternionf R = B.mul(A.transpose()).getNormalizedRotation(new Quaternionf());
        Joint js = isArm ? (left ? Joint.L_SHOULDER : Joint.R_SHOULDER) : (left ? Joint.L_THIGH : Joint.R_THIGH), je = isArm ? (left ? Joint.L_ELBOW : Joint.R_ELBOW) : (left ? Joint.L_KNEE : Joint.R_KNEE);
        Quaternionf parent = isArm ? new Quaternionf(chestRot).mul(p.at(left ? Joint.L_COLLAR : Joint.R_COLLAR)) : new Quaternionf(hipRot);
        p.at(js).set(parent.conjugate().mul(R)); p.at(je).rotationX(ang * -dirZ); if (isArm) arm(p, left); else legs(p, left);
        Vector3f got = isArm ? new Vector3f((left ? lArm : rArm)[11].p) : new Vector3f((left ? lLeg : rLeg)[10].p); return got.mul(scale).distance(target);
    }

    /** Puts a flat foot on the ground: the sole's middle at the point, toes along yaw, raised heel by lift degrees. */
    public void step(Pose p, boolean left, Vector3f sole, float yaw, float pitch) {
        Quaternionf f = new Quaternionf().rotationY(yaw).rotateX(pitch); Vector3f ankle = new Vector3f(0, 2 * scale, 0).rotate(f).add(sole);
        reach(p, false, left, ankle, new Vector3f(0, .15f, 1).rotateY(yaw)); Ring[] l = left ? lLeg : rLeg; Joint k = left ? Joint.L_KNEE : Joint.R_KNEE, t = left ? Joint.L_THIGH : Joint.R_THIGH;
        Quaternionf shin = new Quaternionf(hipRot).mul(p.at(t)).mul(p.at(k)); p.at(left ? Joint.L_ANKLE : Joint.R_ANKLE).set(shin.conjugate().mul(f)); legs(p, left);
    }

    /** Looks at a point with the head kept level however the body leans; tilt leans it sideways, in radians (plus is towards the avatar's right). */
    public void gaze(Pose p, Vector3f target, float tilt) {
        Vector3f d = new Vector3f(target).div(scale).sub(new Vector3f(0, 4, 0).rotate(torso[12].r).add(torso[12].p)), b = new Vector3f(0, 0, 1).rotate(torso[12].r); float by = (float) Math.atan2(b.x, b.z), y = (float) Math.IEEEremainder(Math.atan2(d.x, d.z) - by, Math.PI * 2), x = (float) -Math.atan2(d.y, Math.hypot(d.x, d.z));
        y = by + Math.max(-1.3f, Math.min(1.3f, y)); x = Math.max(-.7f, Math.min(.7f, x)); head.r.rotationY(y).rotateX(x).rotateZ(tilt); head.p.set(torso[12].p); p.at(Joint.HEAD).set(torso[12].r).conjugate().mul(head.r);
    }

    /** Turns the head towards a point, as far as a neck allows, then leans it by tilt radians. */
    public void look(Pose p, Vector3f target, float amount, float tilt) {
        Vector3f d = new Vector3f(target).div(scale).sub(new Vector3f(0, 4, 0).rotate(torso[12].r).add(torso[12].p)); d.rotate(new Quaternionf(torso[12].r).conjugate());
        float y = (float) Math.atan2(d.x, d.z), x = (float) -Math.atan2(d.y, Math.hypot(d.x, d.z)); y = Math.max(-1.25f, Math.min(1.25f, y)) * amount; x = Math.max(-.7f, Math.min(.7f, x)) * amount;
        p.at(Joint.HEAD).rotationY(y).rotateX(x).rotateZ(tilt); head.p.set(torso[12].p); head.r.set(torso[12].r).mul(p.at(Joint.HEAD));
    }
}
