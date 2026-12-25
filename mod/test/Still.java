import java.util.*; import ours.avatars.rig.*;
/** Prints one moment of a scene as plain joint angles, one JSON object per avatar. */
public class Still {
    /** java Still scene time her-size, or: java Still pose name size seat-height, for one ready-made pose on a seat (thighs 2 thick, half a pixel sunk in). */
    public static void main(String[] a) {
        if (a[0].equals("pose")) { Pose p = Poses.make(a[1]); float s = Float.parseFloat(a[2]); p.off.y = (Float.parseFloat(a[3]) / s + 1.5f - 12) * s; print(p); return; }
        Pose[] p = { new Pose(), new Pose() }; p[1].scale = Float.parseFloat(a[2]); Scenes.play(a[0], Double.parseDouble(a[1]), p[0], p[1]);
        for (Pose q : p) print(q);
    }
    static void print(Pose q) { StringJoiner j = new StringJoiner(",", "{", "}"); for (Joint k : Joint.ALL) { float[] e = Pose.toAngles(k, q.at(k)); for (int i = 0; i < 3; i++) e[i] = Math.round(e[i] * 20) / 20f + 0f; if (e[0] != 0 || e[1] != 0 || e[2] != 0) j.add(String.format(Locale.ROOT, "\"%s\":[%.2f,%.2f,%.2f]", k.name(), e[0], e[1], e[2])); } System.out.println(String.format(Locale.ROOT, "{\"j\":%s,\"off\":[0,%.2f,0],\"turn\":0,\"sec\":1}", j, q.off.y)); }
}
