package ours.avatars;

import org.joml.Quaternionf;
import org.joml.Vector3f;
import ours.avatars.rig.Dance;
import ours.avatars.rig.Pose;
import ours.avatars.rig.Rig;
import ours.avatars.rig.Scenes;
import ours.avatars.rig.Solo;

/** Where an avatar's body is at one moment: data and time in, a solved skeleton and its place in the world out. */
public final class Body {
    public final Pose pose = new Pose(), other = new Pose(); private final Pose next = new Pose();
    public final Rig rig = new Rig();
    public double x, y, z;      // the origin of the skeleton's space in the world
    public float yaw;           // its turn in radians
    /** For a dance to music: the second inside the piece, the one of the piece before it, and how far to change over from that one (1 = done). */
    public double song = -1, before = -1, over = 1; private final Pose him = new Pose(), her = new Pose();

    public static double seconds(AvatarData d, double gameTime) { return (gameTime - d.start) / 20; }

    /** still shows the plain pose without any movement, for editing. */
    public Body update(AvatarData d, double px, double py, double pz, float yawDeg, double gameTime, boolean still) {
        pose.calm(); double t = seconds(d, gameTime); x = px; y = py; z = pz; yaw = (float) -Math.toRadians(yawDeg); pose.scale = d.scale;
        if (d.scene != null) {
            AvatarData.Scene s = d.scene; x = s.x; y = s.y; z = s.z; yaw = (float) -Math.toRadians(s.yaw); other.scale = s.other;
            boolean he = s.role == 0; Pose a = he ? pose : other, b = he ? other : pose;
            if (!s.name.equals("song")) Scenes.play(s.name, Math.max(0, t) * s.speed, a, b);
            else { Dance.play(t, song, a, b); if (over < 1) { him.scale = a.scale; her.scale = b.scale; Dance.play(t, before, him, her); float k = (float) (1 - over * over * (3 - 2 * over)); a.blend(him, k); b.blend(her, k); } }
        } else {
            if (d.play && !still && d.frames.size() > 1) film(d, Math.max(0, t)); else d.pose.to(pose);
            if (!still) Solo.add(d.solo, gameTime / 20, pose);
        }
        rig.solve(pose); return this;
    }

    private void film(AvatarData d, double t) {
        int n = d.frames.size(), legs = d.back ? 2 * (n - 1) : n; double total = 0;
        for (int i = 0; i < legs; i++) total += sec(d, i, n);
        t %= total; int i = 0; while (i < legs - 1 && t >= sec(d, i, n)) t -= sec(d, i++, n);
        d.frames.get(at(i, n, d.back)).to(pose); d.frames.get(at(i + 1, n, d.back)).to(next); next.scale = pose.scale;
        double k = Math.min(1, t / sec(d, i, n)); pose.blend(next, (float) (k * k * (3 - 2 * k)));
    }
    /** The i-th stop: around the frames in a circle, or to the end and back again. */
    private static int at(int i, int n, boolean back) { if (!back) return i % n; int c = 2 * (n - 1); i %= c; return i < n ? i : c - i; }
    private static float sec(AvatarData d, int i, int n) { int a = at(i, n, d.back), b = at(i + 1, n, d.back); return d.frames.get(d.back ? Math.min(a, b) : a).sec; }

    public Vector3f toWorldDir(Vector3f v) { return v.rotateY(yaw); }
    public double[] world(Vector3f p) { Vector3f v = new Vector3f(p).rotateY(yaw); return new double[] { x + v.x / 16, y + v.y / 16, z + v.z / 16 }; }
    public Vector3f local(double wx, double wy, double wz) { return new Vector3f((float) (wx - x) * 16, (float) (wy - y) * 16, (float) (wz - z) * 16).rotateY(-yaw); }
    public Quaternionf turn() { return new Quaternionf().rotationY(yaw); }
}
