package ours.avatars.rig;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.BiConsumer;
import org.joml.Vector3f;

/** Ready-made poses for one avatar, as starting points to change by hand. */
public final class Poses {
    private static final Map<String, BiConsumer<Pose, Rig>> ALL = new LinkedHashMap<>();
    public static Iterable<String> names() { return ALL.keySet(); }

    public static Pose make(String name) { Pose p = new Pose(); Rig r = new Rig(); ALL.getOrDefault(name, (a, b) -> { }).accept(p, r); return p; }

    private static void legs(Pose p, Rig r, float lx, float lz, float rx, float rz, float out) { r.solve(p); r.step(p, true, new Vector3f(lx, 0, lz), out, 0); r.step(p, false, new Vector3f(rx, 0, rz), -out, 0); }
    private static void hand(Pose p, Rig r, boolean left, Vector3f to, float px, float py, float pz) { r.reach(p, true, left, to, new Vector3f(px, py, pz)); }
    private static void rest(Pose p, Rig r, boolean left) { float m = left ? 1 : -1; hand(p, r, left, r.onChest(m * 6.1f, -8.7f, .7f), m * .5f, 0, -1); }
    private static void head(Pose p, float bend, float turn, float tilt) { p.rot(Joint.HEAD, bend, turn, tilt); }

    static {
        ALL.put("Standing", (p, r) -> { p.off.y = -.08f; legs(p, r, 2.2f, .3f, -2.2f, -.2f, .1f); rest(p, r, true); rest(p, r, false); });
        ALL.put("Relaxed", (p, r) -> { p.off.set(-.7f, -.15f, 0); p.rot(Joint.HIPS, 0, 0, -3); p.rot(Joint.WAIST, 0, 4, 4); p.rot(Joint.CHEST, 0, 0, 2); legs(p, r, 2.9f, 1.4f, -2.4f, -.3f, .25f); hand(p, r, false, r.onWaist(-5.2f, -.4f, .2f), -1, .1f, -.3f); rest(p, r, true); head(p, 3, 8, -5); });
        ALL.put("Hand held out", (p, r) -> { p.off.y = -.2f; p.rot(Joint.WAIST, 4, 0, 0); legs(p, r, 2.1f, 1.8f, -2.2f, -1.2f, .1f); hand(p, r, true, r.onChest(3.2f, -3.6f, 9), .6f, -1, 0); rest(p, r, false); head(p, 2, 4, 0); });
        ALL.put("Hand on heart", (p, r) -> { p.off.y = -.08f; legs(p, r, 2.1f, .3f, -2.1f, -.2f, .1f); hand(p, r, false, r.onChest(1.3f, -2.8f, 3.2f), -1, -.7f, .2f); rest(p, r, true); head(p, 8, 6, 5); });
        ALL.put("Arms crossed", (p, r) -> { p.off.y = -.08f; p.rot(Joint.CHEST, -3, 0, 0); legs(p, r, 2.6f, .3f, -2.6f, -.2f, .2f); hand(p, r, true, r.onChest(-2.6f, -4.2f, 3.6f), 1, -.8f, .3f); hand(p, r, false, r.onChest(2.6f, -3.1f, 4.6f), -1, -.8f, .3f); head(p, 0, -6, 4); });
        ALL.put("Hands behind back", (p, r) -> { p.off.y = -.08f; p.rot(Joint.CHEST, -4, 0, 0); legs(p, r, 1.9f, .2f, -1.9f, -.2f, .05f); hand(p, r, true, r.onWaist(.4f, -.6f, -3.6f), 1, .2f, -.4f); hand(p, r, false, r.onWaist(-.6f, .4f, -4.2f), -1, .2f, -.4f); head(p, -4, 0, 7); });
        ALL.put("Arms wide open", (p, r) -> { p.off.y = -.1f; p.rot(Joint.CHEST, -6, 0, 0); legs(p, r, 2.6f, .8f, -2.4f, -.6f, .2f); hand(p, r, true, r.onChest(12.4f, 1.6f, 3), .2f, -1, -.4f); hand(p, r, false, r.onChest(-12.4f, 1.6f, 3), -.2f, -1, -.4f); head(p, -8, 0, 0); });
        ALL.put("Waving", (p, r) -> { p.off.y = -.08f; p.rot(Joint.WAIST, 0, 0, -2); legs(p, r, 2.2f, .4f, -2.2f, -.2f, .1f); hand(p, r, false, r.onChest(-9.6f, 6.6f, 2), -1, -.6f, 0); rest(p, r, true); head(p, -4, 0, 6); });
        ALL.put("Blowing a kiss", (p, r) -> { p.off.y = -.08f; p.rot(Joint.WAIST, 5, 0, 0); legs(p, r, 2, 1, -2, -.9f, .1f); head(p, -4, 0, 7); hand(p, r, false, r.onChest(-1.6f, 1.4f, 6.4f), -1, -.7f, .1f); hand(p, r, true, r.onWaist(3.2f, 0, -3.2f), 1, 0, -.5f); });
        ALL.put("Thinking", (p, r) -> { p.off.y = -.08f; legs(p, r, 2.4f, .8f, -2.2f, -.2f, .15f); head(p, -9, 12, 8); hand(p, r, false, r.onChest(-.6f, -.4f, 5.4f), -1, -1, .2f); hand(p, r, true, r.onChest(-2.6f, -5.6f, 3.6f), 1, -.6f, .2f); });
        ALL.put("Looking at the stars", (p, r) -> { p.off.y = -.1f; p.rot(Joint.CHEST, -8, 0, 0); legs(p, r, 2.2f, .6f, -2.2f, -.4f, .1f); hand(p, r, false, r.onChest(-3.4f, 9.2f, 9.6f), -1, -.6f, 0); rest(p, r, true); head(p, -34, -8, 0); });
        ALL.put("Sitting on a seat", (p, r) -> { p.off.y = -2; for (Joint j : new Joint[] { Joint.L_THIGH, Joint.R_THIGH }) p.rot(j, 87, 3, 1); for (Joint j : new Joint[] { Joint.L_KNEE, Joint.R_KNEE }) p.rot(j, 84, 0, 0); r.solve(p); hand(p, r, true, new Vector3f(2.6f, 12.9f, 4.4f), 1, 0, -.3f); hand(p, r, false, new Vector3f(-2.6f, 12.9f, 4.4f), -1, 0, -.3f); head(p, 2, 0, 0); });
        ALL.put("Sitting and drawing", (p, r) -> {
            p.off.y = -2.5f; p.rot(Joint.WAIST, 9, 0, 0); p.rot(Joint.CHEST, 11, -3, 0); p.rot(Joint.L_THIGH, 66, 4, 1); p.rot(Joint.R_THIGH, 62, 4, 1); p.rot(Joint.L_KNEE, 62, 0, 0); p.rot(Joint.R_KNEE, 52, 0, 0); p.rot(Joint.L_ANKLE, -4, 0, 0); p.rot(Joint.R_ANKLE, -10, 0, 0);
            r.solve(p); Vector3f c = new Vector3f(); org.joml.Quaternionf q = Thing.place(r, "lap", c); hand(p, r, false, new Vector3f(-2.5f, 5.1f, -.6f).rotate(q).add(c), -1, -.5f, -.3f); hand(p, r, true, new Vector3f(4.6f, 4.2f, 1.2f).rotate(q).add(c), 1, -.4f, -.2f); head(p, 17, -5, 3);
        });
        ALL.put("Sitting on the ground", (p, r) -> { p.off.y = -10; p.rot(Joint.HIPS, -14, 0, 0); p.rot(Joint.WAIST, 6, 0, 0); p.rot(Joint.L_THIGH, 72, 6, 2); p.rot(Joint.R_THIGH, 110, 6, 2); p.rot(Joint.L_KNEE, 3, 0, 0); p.rot(Joint.R_KNEE, 78, 0, 0); r.solve(p); hand(p, r, true, new Vector3f(6.2f, .8f, -5.6f), .7f, 0, -1); hand(p, r, false, new Vector3f(-3, 8.2f, 5.6f), -1, .1f, 0); head(p, -4, 6, 0); });
        ALL.put("On one knee", (p, r) -> { p.off.y = -4; p.rot(Joint.WAIST, 3, 0, 0); p.rot(Joint.L_THIGH, 70.5f, 2, 0); p.rot(Joint.L_KNEE, 70.5f, 0, 0); p.rot(Joint.R_THIGH, -4, 0, 2); p.rot(Joint.R_KNEE, 90, 0, 0); p.rot(Joint.R_ANKLE, 8, 0, 0); r.solve(p); hand(p, r, true, r.onChest(1.4f, -1.4f, 8.6f), .8f, -1, 0); hand(p, r, false, r.onChest(-1.2f, -2.4f, 7.6f), -.8f, -1, 0); head(p, -16, 0, 0); });
        ALL.put("Walking", (p, r) -> { p.off.y = -.7f; p.rot(Joint.WAIST, 3, 5, 0); r.solve(p); r.step(p, true, new Vector3f(1.9f, .4f, 4), 0, -.25f); r.step(p, false, new Vector3f(-1.9f, 1, -3.6f), 0, .5f); hand(p, r, true, r.onChest(6, -8, -3.4f), .3f, 0, -1); hand(p, r, false, r.onChest(-5.6f, -7.4f, 4.6f), -.3f, 0, -1); });
        ALL.put("Twirl", (p, r) -> { p.off.y = .3f; p.rot(Joint.CHEST, -5, 10, 0); r.solve(p); r.step(p, true, new Vector3f(1.4f, .5f, 0), .2f, .3f); r.step(p, false, new Vector3f(-2.4f, 3.4f, -3.4f), -.5f, .7f); hand(p, r, true, r.onHead(1.4f, 9.8f, 1.2f), 1, .3f, .1f); hand(p, r, false, r.onChest(-10.6f, -.6f, 2.4f), -.2f, -1, -.2f); head(p, -6, 14, 6); });
        ALL.put("Leap", (p, r) -> { p.off.y = 6; p.rot(Joint.HIPS, 6, 0, 0); p.rot(Joint.CHEST, -10, 0, 0); p.rot(Joint.L_THIGH, 68, 0, 4); p.rot(Joint.L_KNEE, 18, 0, 0); p.rot(Joint.L_ANKLE, -20, 0, 0); p.rot(Joint.R_THIGH, -52, 0, 4); p.rot(Joint.R_KNEE, 26, 0, 0); p.rot(Joint.R_ANKLE, -26, 0, 0); r.solve(p); hand(p, r, true, r.onChest(9.4f, 7.2f, 2), .3f, -1, 0); hand(p, r, false, r.onChest(-9.4f, 7.2f, 2), -.3f, -1, 0); head(p, -12, 0, 0); });
        ALL.put("Lying down", (p, r) -> { p.off.y = -10; p.rot(Joint.HIPS, -90, 0, 0); p.rot(Joint.L_THIGH, 2, 0, 3); p.rot(Joint.R_THIGH, 34, 0, 3); p.rot(Joint.R_KNEE, 58, 0, 0); p.rot(Joint.R_ANKLE, -20, 0, 0); r.solve(p); hand(p, r, true, new Vector3f(3.2f, 1.6f, -20.4f), 1, 0, .2f); hand(p, r, false, new Vector3f(-1.4f, 5.2f, -5.4f), -1, .4f, .2f); head(p, 6, 0, 0); });
    }
}
