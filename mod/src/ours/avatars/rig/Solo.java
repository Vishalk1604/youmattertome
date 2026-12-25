package ours.avatars.rig;

import java.util.LinkedHashMap;
import java.util.Map;

/** Small movements for one avatar, laid over the pose you made. */
public final class Solo {
    public static final Map<String, String> NAMES = new LinkedHashMap<>();
    static { NAMES.put("still", "Statue"); NAMES.put("breathe", "Alive (breathing)"); NAMES.put("sway", "Swaying"); NAMES.put("wave", "Waving"); NAMES.put("look", "Looking around"); NAMES.put("twirl", "Twirling"); NAMES.put("draw", "Drawing or writing"); }

    public static void add(String name, double t, Pose p) {
        float r = (float) (Math.PI / 180), b = (float) Math.sin(t * 1.7);
        if (name.equals("still")) return;
        p.at(Joint.CHEST).rotateX(-b * 1.1f * r); p.at(Joint.L_COLLAR).rotateZ(b * .9f * r); p.at(Joint.R_COLLAR).rotateZ(-b * .9f * r); p.at(Joint.HEAD).rotateX(b * .7f * r);
        switch (name) {
            case "sway" -> { float s = (float) Math.sin(t * 1.3); p.at(Joint.WAIST).rotateZ(3 * s * r); p.at(Joint.CHEST).rotateZ(2 * s * r); p.at(Joint.HEAD).rotateZ(-4 * s * r); }
            case "wave" -> { float s = (float) Math.sin(t * 7), k = (float) (Scenes.bump(t % 6, .3, .9, 3.6, 4.2)); Pose w = new Pose().set(p); w.rot(Joint.R_SHOULDER, 20, 0, 118); w.rot(Joint.R_ELBOW, 42, 0, 26 * s); w.rot(Joint.R_WRIST, 0, 0, 10 * s); p.blend(w, k); }
            case "look" -> { float a = (float) (Math.sin(t * .5) + .5 * Math.sin(t * .83 + 1)); p.at(Joint.HEAD).rotateY(26 * a * r).rotateX((float) Math.sin(t * .61) * 8 * r); }
            case "twirl" -> { p.yaw += (float) (Math.PI * 2 * Scenes.ease(t % 5, .5, 2.6)); float k = Scenes.bump(t % 5, .2, .9, 2.2, 3); Pose w = new Pose().set(p); w.rot(Joint.L_SHOULDER, 10, 0, 82); w.rot(Joint.R_SHOULDER, 10, 0, 82); w.rot(Joint.L_ELBOW, 24, 0, 0); w.rot(Joint.R_ELBOW, 24, 0, 0); w.off.set(p.off); w.yaw = p.yaw; p.blend(w, k); }
            case "draw" -> {      // little strokes with the right hand; now and then a look up from the page
                float up = Scenes.bump(t % 21, 13, 14.2, 17.6, 19), w = 1 - Scenes.bump(t % 21, 12.4, 13, 18.8, 19.4), x = w * (float) (1.5 * Math.sin(t * 6.1) + .8 * Math.sin(t * 9.7 + 1)) + (float) Math.sin(t * .37) * 3, z = w * (float) (1.6 * Math.sin(t * 7.3 + 2) + .7 * Math.sin(t * 11.9)) + (float) Math.sin(t * .53) * 2;
                p.at(Joint.R_SHOULDER).rotateLocalY(x * r); p.at(Joint.R_ELBOW).rotateX(-z * r); p.at(Joint.R_WRIST).rotateZ(w * (float) Math.sin(t * 8.3) * 2.5f * r); p.at(Joint.HEAD).rotateLocalX((-32 * up + 1.5f * (float) Math.sin(t * .7)) * r).rotateLocalY((.5f * x + 9 * up) * r); p.at(Joint.CHEST).rotateX(-4 * up * r);
            }
            default -> { }
        }
    }
}
