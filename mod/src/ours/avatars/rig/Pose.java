package ours.avatars.rig;

import org.joml.Quaternionf;
import org.joml.Vector3f;

/** A full body pose: one rotation per joint, plus where the body stands (in pixels, 16 to a block) and which way it faces. */
public final class Pose {
    public final Quaternionf[] q = new Quaternionf[Joint.ALL.length];
    public final Vector3f off = new Vector3f();
    public float yaw;        // radians, + turns to the avatar's left
    public float scale = 1;
    public float swirl, twist, hang;   // a skirt that swings out (0 to 1), lags behind a turn (radians) and hangs down by itself instead of following the legs (0 to 1)
    public float loose, wave, raise; public final Vector3f drag = new Vector3f();   // long hair that hangs free from the head (0 to 1), the phase of the ripples in a swinging skirt, how much the skirt lets go of a raised right leg (0 to 1), and how far hem and hair trail behind (pixels)

    /** Cloth and hair as they are when nothing moves. */
    public void calm() { swirl = twist = hang = loose = wave = raise = 0; drag.set(0); }

    public Pose() { for (int i = 0; i < q.length; i++) q[i] = new Quaternionf(); }

    public Quaternionf at(Joint j) { return q[j.ordinal()]; }

    public Pose set(Pose o) {
        for (int i = 0; i < q.length; i++) q[i].set(o.q[i]);
        off.set(o.off); yaw = o.yaw; scale = o.scale; swirl = o.swirl; twist = o.twist; hang = o.hang; loose = o.loose; wave = o.wave; raise = o.raise; drag.set(o.drag); return this;
    }

    /** Sets a joint from its three angles in degrees. The same numbers on both sides make a mirrored pose. */
    public Pose rot(Joint j, float bend, float turn, float tilt) { toQuat(j, bend, turn, tilt, at(j)); return this; }

    public static Quaternionf toQuat(Joint j, float bend, float turn, float tilt, Quaternionf out) {
        float m = j.side < 0 ? -1 : 1, r = (float) (Math.PI / 180);
        return out.rotationZYX(tilt * m * r, turn * m * r, bend * j.bendSign * r);
    }

    /** The three angles of a joint in degrees, the reverse of {@link #toQuat}. */
    public static float[] toAngles(Joint j, Quaternionf q) {
        float m = j.side < 0 ? -1 : 1, d = (float) (180 / Math.PI); Vector3f e = q.getEulerAnglesZYX(new Vector3f());
        return new float[] { e.x * j.bendSign * d, e.y * m * d, e.z * m * d };
    }

    /** Moves this pose towards another one, k from 0 to 1. */
    public Pose blend(Pose o, float k) {
        for (int i = 0; i < q.length; i++) q[i].slerp(o.q[i], k);
        off.lerp(o.off, k); scale += (o.scale - scale) * k; swirl += (o.swirl - swirl) * k; twist += (o.twist - twist) * k; hang += (o.hang - hang) * k; loose += (o.loose - loose) * k; wave += (o.wave - wave) * k; raise += (o.raise - raise) * k; drag.lerp(o.drag, k);
        float d = (float) Math.IEEEremainder(o.yaw - yaw, Math.PI * 2); yaw += d * k; return this;
    }
}
