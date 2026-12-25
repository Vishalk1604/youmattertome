import java.util.*; import org.joml.*; import ours.avatars.rig.*;
/** Compares his hand-made pose from the editor with the railing scene: where he looks and where his hands are. */
public class Edit {
    static void say(String n, Pose p, Rig her) { Rig r = new Rig().solve(p); Vector3f f = new Vector3f(0, 0, 1).rotate(r.head.r), u = new Vector3f(0, 1, 0).rotate(r.head.r), e = r.eyes(), d = her.eyes().sub(e); System.out.printf(Locale.ROOT, "%-7s looks %.0f deg left, %.0f up, roll %.0f; her eyes are at %.0f deg left, %.0f up; right hand %s left hand %s%n", n, java.lang.Math.toDegrees(java.lang.Math.atan2(f.x, f.z)), java.lang.Math.toDegrees(java.lang.Math.asin(f.y)), java.lang.Math.toDegrees(java.lang.Math.acos(u.y)), java.lang.Math.toDegrees(java.lang.Math.atan2(d.x, d.z)), java.lang.Math.toDegrees(java.lang.Math.atan2(d.y, java.lang.Math.hypot(d.x, d.z))), r.hand(false), r.hand(true)); }
    public static void main(String[] a) { Pose him = new Pose(), her = new Pose(); her.scale = .9f; Scenes.play("rail", 0, him, her); Rig h = new Rig().solve(her); say("scene", him, h); him.rot(Joint.CHEST, -1, -6, 0); him.rot(Joint.HEAD, -28, 43, -24); say("edited", him, h); }
}
