package ours.avatars.rig;

import java.util.LinkedHashMap;
import java.util.Map;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/**
 * Everything the two of you can do together, as a pure function of time. Nothing is stored and nothing is random, so both avatars always agree,
 * hands meet and feet stay where they were put. Space is in pixels around the middle of the couple: he starts on the -z side looking at +z.
 */
public final class Scenes {
    public static final Map<String, String> NAMES = new LinkedHashMap<>();
    static {
        NAMES.put("hands", "Holding hands"); NAMES.put("view", "Arm around you"); NAMES.put("rail", "Leaning on a railing"); NAMES.put("sit", "Sitting together"); NAMES.put("hug", "Hug"); NAMES.put("behind", "Hug from behind"); NAMES.put("foreheads", "Foreheads together"); NAMES.put("kiss", "Kiss");
        NAMES.put("ask", "May I have this dance?"); NAMES.put("waltz", "Waltz"); NAMES.put("slow", "Slow dance"); NAMES.put("dance", "Our dance (whole story)"); NAMES.put("song", "Our dance to our music");
    }
    public static final double STORY = 48;                  // seconds of the whole dance
    private static final float TAU = (float) (Math.PI * 2), RAD = (float) (Math.PI / 180);

    private final Pose[] p = new Pose[2]; private final Rig[] r = { new Rig(), new Rig() };
    private Scenes(Pose him, Pose her) { p[0] = him; p[1] = her; }

    static double ease(double t, double a, double b) { double x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10); }
    static float bump(double t, double a, double b, double c, double d) { return (float) (ease(t, a, b) * (1 - ease(t, c, d))); }
    static float mix(float a, float b, double k) { return (float) (a + (b - a) * k); }
    static float sin(double x) { return (float) Math.sin(x); }
    static float cos(double x) { return (float) Math.cos(x); }

    /** The same for a scene that listens to the music; song is the second inside it, or below zero while it is quiet. */
    public static void play(String name, double t, double song, Pose him, Pose her) { if (name.equals("song")) Dance.play(t, song, him, her); else play(name, t, him, her); }

    /** Fills both poses. Offsets are measured from the middle of the couple. */
    public static void play(String name, double t, Pose him, Pose her) {
        him.calm(); her.calm();
        Scenes s = new Scenes(him, her);
        switch (name) {
            case "hands" -> s.hands(t); case "view" -> s.view(t); case "rail" -> s.rail(t); case "sit" -> s.sit(t); case "hug" -> s.close(t, true, false); case "behind" -> s.behind(t); case "foreheads" -> s.close(t, false, false); case "kiss" -> s.close(t, false, true);
            case "song" -> Dance.play(t, Dance.second(t), him, her);
            case "ask" -> s.dance(t % 9.6, Mode.ASK); case "waltz" -> s.dance(t, Mode.WALTZ); case "slow" -> s.dance(t, Mode.SLOW); default -> s.dance(t % STORY, Mode.STORY);
        }
    }

    // ---- standing and sitting side by side: he is at +x, she at -x, both look along +z

    private void base(int i, float x, float y, float z, float yaw) { p[i].off.set(x, y, z); p[i].yaw = yaw; for (Quaternionf q : p[i].q) q.identity(); }

    private void breathe(int i, double t, float more) { float b = sin(t * 1.7 + i * 1.3) * (1 + more); p[i].at(Joint.CHEST).rotateX(-b * 1.1f * RAD); p[i].at(Joint.L_COLLAR).rotateZ(b * .9f * RAD); p[i].at(Joint.R_COLLAR).rotateZ(-b * .9f * RAD); }

    private void arm(int i, boolean left, Vector3f to, float px, float py, float pz) { r[i].reach(p[i], true, left, to, new Vector3f(px, py, pz).rotateY(p[i].yaw)); }

    private void stand(int i, float w, float turnOut) {
        for (int k = 0; k < 2; k++) { boolean l = k == 0; float m = l ? 1 : -1; Vector3f f = new Vector3f(m * w * p[i].scale, 0, l ? .5f : -.4f).rotateY(p[i].yaw).add(p[i].off.x, 0, p[i].off.z); r[i].step(p[i], l, f, p[i].yaw + m * turnOut, 0); }
    }

    private void hands(double t) {
        float s = sin(t * .8), g = 8.3f; float w = (p[0].scale + p[1].scale) / 2;
        base(0, g * w, -.08f, 0, -.05f); base(1, -g * w, -.08f, 0, .05f);
        for (int i = 0; i < 2; i++) { float m = i == 0 ? 1 : -1; p[i].rot(Joint.HIPS, 0, 0, m * (1.2f + .5f * s)); p[i].rot(Joint.WAIST, 0, 0, m * -1.4f); breathe(i, t, 0); r[i].solve(p[i]); stand(i, 2.2f, .12f); }
        Vector3f joined = new Vector3f(.2f * s, 12.6f, 1.2f + 1.1f * sin(t * .8 + .5)); arm(0, false, joined, -.2f, -.3f, -1); arm(1, true, joined, .2f, -.3f, -1); rest(0, true, t); rest(1, false, t);
        double k = .5 + .5 * Math.sin(t * .42); float a = (float) ease(k, .55, .95), b = (float) ease(1 - k, .62, .95);          // now and then one looks at the other
        r[0].look(p[0], new Vector3f(mix(g, -g, a), 28, mix(60, 3, a)), .85f, 4 * RAD); r[1].look(p[1], new Vector3f(mix(-g, g, b), mix(29, 31, b), mix(60, 3, b)), .85f, -7 * RAD);
    }

    private void rest(int i, boolean left, double t) { float m = left ? 1 : -1; arm(i, left, r[i].onChest(m * 6.1f, -8.7f, .8f + .25f * sin(t * .9 + i)), m * .5f, 0, -1); }

    private void view(double t) {
        float s = sin(t * .75), g = 5.2f, w = (p[0].scale + p[1].scale) / 2; base(0, g * w, -.1f, 0, -.04f); base(1, -g * w, -.1f, .2f, .06f);
        p[0].rot(Joint.HIPS, 0, 0, -.6f + .5f * s); p[0].rot(Joint.WAIST, 0, -2, 1.5f); p[1].rot(Joint.HIPS, 0, 0, -1.5f + .5f * s); p[1].rot(Joint.CHEST, 1, 0, -4);
        p[0].rot(Joint.R_COLLAR, -14, -6, 6);
        for (int i = 0; i < 2; i++) { breathe(i, t, 0); r[i].solve(p[i]); stand(i, 2.2f, .1f); }
        arm(0, false, r[1].onChest(-2.6f, -2.4f, -3.1f), -.1f, -1, -.6f); arm(1, true, r[0].onWaist(-1.0f, 2.2f, 3f), .1f, -1, .35f); rest(0, true, t); arm(1, false, r[1].onWaist(3.2f, 1.2f, 3.1f), -1, -.4f, .1f);
        lean(0, 0, .08f + .02f * s, 7); lean(1, .05f, .06f + .02f * s, -15);
    }

    /** Head straight ahead with a small nod and a lean in degrees (minus leans to the avatar's left). */
    private void lean(int i, float turn, float nod, float deg) { p[i].at(Joint.HEAD).rotationY(turn).rotateX(nod).rotateZ(deg * RAD); r[i].head.r.set(r[i].torso[12].r).mul(p[i].at(Joint.HEAD)); }

    public static final float RAIL = 7.2f;                  // how far in front of their feet the middle of the railing is
    /** Side by side at a railing one block high: she looks into the distance, he looks at her. Here she stands on his left, at +x. */
    private void rail(double t) {
        float s = sin(t * .62), w = (p[0].scale + p[1].scale) / 2, top = 16; base(0, -8f * w, -.25f, -1.2f, .2f); base(1, 7.6f * w, -.25f, -.9f, -.04f);
        p[0].rot(Joint.HIPS, 9, 0, 1.6f + .5f * s); p[0].rot(Joint.WAIST, 6, 8, -1.5f); p[0].rot(Joint.CHEST, -1, -6, 0); p[1].rot(Joint.HIPS, 11, 0, 1.8f + .4f * s); p[1].rot(Joint.WAIST, 7, -2, -1); p[1].rot(Joint.CHEST, 3, -2, 0);
        for (int i = 0; i < 2; i++) breathe(i, t, 0);
        r[0].solve(p[0]); r[1].solve(p[1]);
        for (int i = 0; i < 2; i++) for (int k = 0; k < 2; k++) { boolean l = k == 0, free = i == 0 ? !l : l; float m = l ? 1 : -1, c = p[i].scale; Vector3f f = new Vector3f(m * (free ? 1.9f : 2.3f) * c, 0, free ? -2.7f * c : .9f).rotateY(p[i].yaw).add(p[i].off.x, 0, p[i].off.z); if (free) f.y = .7f * c; r[i].step(p[i], l, f, p[i].yaw + m * .1f, free ? .4f : 0); }
        float y0 = top + 2.1f, y1 = top + 2.1f * p[1].scale; Vector3f his = new Vector3f(p[0].off.x - 1.2f, y0, RAIL + .6f), hers = new Vector3f(p[1].off.x - 4.6f + .1f * s, y1 + .1f, RAIL + 1.5f + .1f * s);
        arm(0, false, his, -.75f, -1, 0); Vector3f hang = new Vector3f(r[0].lShoulder).mul(p[0].scale).add(.2f + .15f * s, -8.75f * p[0].scale, .9f); arm(0, true, hang, .4f, 0, -1);
        arm(1, false, hers, -.2f, -1, -.1f); arm(1, true, new Vector3f(p[1].off.x - 1.2f, y1 - .25f, RAIL + .5f), 1, -1.1f, -.1f);
        // the wrist turns the flowers: up, a little forward and towards him, whatever the arm does
        Quaternionf up = new Quaternionf().rotationZ(.34f + .02f * s).rotateX(.6f + .03f * sin(t * .9)).rotateX((float) Math.toRadians(-80)), fore = new Quaternionf(r[1].chestRot).mul(p[1].at(Joint.R_COLLAR)).mul(p[1].at(Joint.R_SHOULDER)).mul(p[1].at(Joint.R_ELBOW)); p[1].at(Joint.R_WRIST).set(fore.conjugate().mul(up));
        r[1].gaze(p[1], new Vector3f(-7 + 3.5f * sin(t * .23), 27 + 1.2f * sin(t * .31), 60), .12f + .025f * s); p[0].rot(Joint.HEAD, -28 + .9f * s, 43 + 1.3f * sin(t * .37), -24 + .6f * s);      // turned to her, as he was posed by hand
    }

    private void sit(double t) {
        float s = sin(t * .7), g = 5.1f, w = (p[0].scale + p[1].scale) / 2; base(0, g * w, -2 * p[0].scale, 0, -.03f); base(1, -g * w, -2 * p[1].scale, 0, .05f);
        for (int i = 0; i < 2; i++) {
            p[i].rot(Joint.HIPS, -3, 0, 0); p[i].rot(Joint.WAIST, 3, 0, i == 0 ? 1 : -4); breathe(i, t, 0); float kick = i == 1 ? 13 : 3;
            for (int k = 0; k < 2; k++) { boolean l = k == 0; float q = sin(t * 1.5 + k * 2.4 + i); p[i].rot(l ? Joint.L_THIGH : Joint.R_THIGH, 86, 4, 1); p[i].rot(l ? Joint.L_KNEE : Joint.R_KNEE, 76 - kick * q, 0, 0); p[i].rot(l ? Joint.L_ANKLE : Joint.R_ANKLE, -8 - 6 * q, 0, 0); }
            r[i].solve(p[i]);
        }
        arm(0, false, r[1].onChest(-2.4f, -3f, -3.1f), -.1f, -1, -.6f); Vector3f lap = new Vector3f(.2f, 13.1f, 5.2f); arm(1, true, lap, .4f, -1, -.4f); arm(0, true, new Vector3f(2.4f, 13.6f, 5.4f), 1, -.5f, 0); arm(1, false, new Vector3f(-6.2f * w, 13.2f, 4.6f), -1, -.5f, 0);
        lean(0, .1f, .06f, 8 + s); lean(1, .1f, .07f, -16 + s);
    }

    private void close(double t, boolean hug, boolean kiss) {
        float s = sin(t * .8), d = hug ? 2.75f : kiss ? 4.1f : 4.35f; base(0, hug ? 1.9f : 0, -.12f, -d * p[0].scale, 0); base(1, hug ? -1.9f : 0, -.12f, d * p[1].scale, TAU / 2);
        for (int i = 0; i < 2; i++) { p[i].rot(Joint.HIPS, 1, 0, 1.2f * s * (i == 0 ? 1 : -1)); p[i].rot(Joint.WAIST, hug ? 3 : 2, 0, 0); p[i].rot(Joint.CHEST, hug ? 4 : 1, 0, 0); breathe(i, t, .4f); r[i].solve(p[i]); stand(i, 2.1f, .1f); }
        if (hug) {
            arm(0, true, r[1].onChest(1.5f, -5.6f, -2.9f), 1, -.4f, 0); arm(0, false, r[1].onChest(-1.8f, -2.6f, -2.9f), -1, .2f, 0); arm(1, true, r[0].onChest(2.2f, -.9f, -2.9f), 1, .35f, 0); arm(1, false, r[0].onChest(-1.6f, -4.4f, -2.9f), -1, -.2f, 0);
            lean(0, -.35f, .22f + .02f * s, -9); lean(1, -.45f, .12f + .02f * s, -14);
        } else if (kiss) { neck(1, 0, 1); waist(0, 1, 1); lean(0, .12f, .13f + .01f * s, 12); lean(1, .12f, -.1f - .01f * s, 10);
        } else { neck(1, 0, 1); waist(0, 1, 1); lean(0, 0, .16f + .02f * s, 2 * s); lean(1, 0, -.03f - .02f * s, -2 * s); }
    }

    private void behind(double t) {
        float s = sin(t * .75); base(0, 2.9f, -.1f, -3.5f * p[0].scale, .06f); base(1, 0, -.1f, 1.9f * p[1].scale, 0);
        for (int i = 0; i < 2; i++) { p[i].rot(Joint.HIPS, 0, 0, .9f * s); p[i].rot(Joint.WAIST, i == 0 ? 3 : 0, 0, 0); p[i].rot(Joint.CHEST, i == 0 ? 4 : -2, 0, i == 0 ? 0 : 2); breathe(i, t, 0); r[i].solve(p[i]); stand(i, 2.2f, .1f); }
        arm(0, true, r[1].onWaist(.9f, 1.4f, 3f), 1, -.5f, -.1f); arm(0, false, r[1].onWaist(-1.2f, 3f, 3f), -1, -.4f, -.1f); arm(1, true, r[1].onWaist(1.4f, 3.7f, 4.3f), 1, -.4f, .3f); arm(1, false, r[1].onWaist(-1f, 1.9f, 4.3f), -1, -.4f, .3f);
        lean(0, -.1f, .1f + .02f * s, -7); lean(1, .06f, -.02f + .02f * s, 13);
    }

    private void neck(int i, int o, float k) { arm(i, true, r[o].onChest(-3.4f, 2.6f, 0), 1, .1f, .1f); arm(i, false, r[o].onChest(3.4f, 2.6f, 0), -1, .1f, .1f); }
    private void waist(int i, int o, float k) { arm(i, true, r[o].onWaist(-4.6f, 1.2f, .4f), 1, -.2f, -.1f); arm(i, false, r[o].onWaist(4.6f, 1.2f, .4f), -1, -.2f, -.1f); }

    // ---- dancing

    private enum Mode { ASK, WALTZ, SLOW, STORY }
    private Mode mode;
    private static final double BEAT = .8, STEP = 1.6;       // she steps, he steps: each foot once in two beats

    private float apart(double t) {
        return switch (mode) { case WALTZ -> 9.6f + .25f * cos(t * TAU / STEP); case SLOW -> 8.75f; case ASK -> 17;
            case STORY -> (float) (17 - 7.4 * ease(t, 5.4, 7.6) + 4.6 * bump(t, 19, 20.6, 23, 24.8) - .85 * bump(t, 25.4, 27, 36, 37.4) + 7.4 * ease(t, 37.4, 39.8) + 8.5 * bump(t, 40, 41.8, 43.4, 45.6)); };
    }
    /** How far the couple has turned around its middle. */
    private double turned(double t) {
        return switch (mode) { case ASK -> 0; case WALTZ -> t * TAU / 14.4; case SLOW -> t * TAU / 36;
            case STORY -> { double a = 6.6, b = 37.6, x = Math.max(0, Math.min(b - a, t - a)), k = 2.2, L = b - a; double u = x < k ? x * x / (2 * k) : x > L - k ? L - k - (L - x) * (L - x) / (2 * k) : x - k / 2; yield 2 * TAU * u / (L - k); } };
    }
    private double spin(double t) { return mode == Mode.STORY ? 2 * TAU * ease(t, 20.2, 23.6) : mode == Mode.WALTZ ? TAU * (Math.floor(t / 28.8) + ease(t % 28.8, 21.8, 24.4)) : 0; }
    private float spinning(double t) { return mode == Mode.STORY ? bump(t, 19.9, 20.5, 23.2, 23.9) : mode == Mode.WALTZ ? bump(t % 28.8, 21.5, 22, 24.1, 24.7) : 0; }
    private float lifted(double t) { return mode == Mode.STORY ? bump(t, 19, 20.4, 23.3, 24.8) : mode == Mode.WALTZ ? bump(t % 28.8, 20.8, 22, 24.1, 25.4) : 0; }

    /** Where a dancer stands: x, z, yaw. */
    private double[] path(int i, double t) {
        double th = turned(t), lift = mode == Mode.WALTZ ? lifted(t) * 4 : 0, d = (apart(t) + lift) / 2 * (i == 0 ? -1 : 1), side = mode == Mode.ASK ? 0 : 1.1 * (mode == Mode.STORY ? bump(t, 6, 8, 36, 38) : 1) * (i == 0 ? -1 : 1) * (mode == Mode.SLOW ? .15 : 1);
        double yaw = th + (i == 0 ? 0 : TAU / 2 + spin(t)); return new double[] { d * Math.sin(th) + side * .5 * Math.cos(th), d * Math.cos(th) - side * .5 * Math.sin(th), yaw };
    }

    private Vector3f home(int i, int foot, double t, float[] yaw) {
        double[] q = path(i, t); float m = foot == 0 ? 1 : -1; yaw[0] = (float) q[2] + m * .1f; return new Vector3f(m * 2.25f * p[i].scale, 0, foot == 0 ? .3f : -.3f).rotateY((float) Math.IEEEremainder(q[2], TAU)).add((float) q[0], 0, (float) q[1]);
    }

    /** Feet stay on the ground until it is their turn, then travel to where the body is going to be. */
    private void feet(int i, double t) {
        for (int f = 0; f < 2; f++) {
            double ph = t / STEP + (f == (i == 0 ? 0 : 1) ? 0 : .5), k = Math.floor(ph), x = ph - k, start = t - x * STEP, sw = .46; float[] y0 = new float[1], y1 = new float[1], yn = new float[1];
            Vector3f a = home(i, f, start - STEP + STEP * (sw + (1 - sw) / 2), y0), b = home(i, f, start + STEP * (sw + (1 - sw) / 2), y1); float move = a.distance(b) + Math.abs(y1[0] - y0[0]) * 2, go = (float) ease(x, 0, sw), up = x < sw ? sin(Math.PI * x / sw) * Math.min(1.7f, move * .45f) : 0;
            Vector3f at = a.lerp(b, go); float yaw = y0[0] + (y1[0] - y0[0]) * go, s = spinning(t); if (s > 0) { Vector3f n = home(i, f, t, yn); at.lerp(n, s); yaw += (yn[0] - yaw) * s; up = up * (1 - s) + s * .55f; } at.y = up * p[i].scale;
            r[i].step(p[i], f == 0, at, (float) Math.IEEEremainder(yaw, TAU), Math.min(.5f, up * .16f + s * .3f));
        }
    }

    private void dance(double t, Mode m) {
        mode = m; double beat = t / BEAT * TAU / 2; boolean story = m == Mode.STORY || m == Mode.ASK;
        float moving = m == Mode.STORY ? bump(t, 6.2, 8.2, 36.5, 38.5) : m == Mode.ASK ? 0 : 1, sp = spinning(t), lift = lifted(t), close = m == Mode.SLOW ? 1 : m == Mode.STORY ? bump(t, 25.2, 27.2, 36, 37.6) : 0;
        float bow = m == Mode.STORY ? bump(t, 41, 42.2, 43.2, 44.6) : 0, offer = story ? (float) ease(t, .9, 2.1) : 1, take = story ? (float) ease(t, 2.7, 4.1) : 1, end = m == Mode.STORY ? (float) ease(t, 40, 41.2) : m == Mode.ASK ? (float) ease(t, 7.6, 9) : 0, both = m == Mode.STORY ? bump(t, 36.4, 38, 40, 41.2) : 0;
        float hold = m == Mode.STORY ? bump(t, 5.6, 7.6, 36.2, 37.8) : m == Mode.ASK ? 0 : 1;
        for (int i = 0; i < 2; i++) {
            double[] q = path(i, t); float sway = sin(beat + (i == 0 ? 0 : Math.PI)) * moving * (1 - sp), s = i == 0 ? 1 : -1; base(i, (float) q[0], (-.1f - 1f * moving * (.5f + .5f * cos(beat * 2)) - .4f * bow) * p[i].scale, (float) q[1], (float) Math.IEEEremainder(q[2], TAU));
            p[i].rot(Joint.HIPS, 0, 0, 2.6f * sway); p[i].rot(Joint.WAIST, (i == 0 ? 2.5f * offer * (1 - hold) : 1.5f * take * (1 - hold)) + (i == 0 ? 30 : 13) * bow + 1.5f * close, 4 * sway * (1 - close), -3.4f * sway - (i == 1 ? 3f : 0) * sp); p[i].rot(Joint.CHEST, (i == 0 ? 14 : 5) * bow - 4 * lift * i, 0, -1.6f * sway); breathe(i, t, 0);
            if (lift > 0) { p[i].at(i == 0 ? Joint.L_COLLAR : Joint.R_COLLAR).rotateZ((i == 0 ? 1 : -1) * 24 * RAD * lift); }
            r[i].solve(p[i]); feet(i, t);
        }
        Vector3f fwd = new Vector3f(0, 0, 1).rotateY((float) Math.IEEEremainder(turned(t), TAU)), lft = new Vector3f(1, 0, 0).rotateY((float) Math.IEEEremainder(turned(t), TAU)), mid = new Vector3f(p[0].off).add(p[1].off).mul(.5f); mid.y = 0; float sw = sin(beat) * moving;
        // the joined hands: first held out between you, then to the side at shoulder height, high above her for the twirl
        Vector3f out = new Vector3f(mid).add(new Vector3f(lft).mul(2.6f)).add(0, 18.6f + .25f * sin(t * 1.9), 0), side = new Vector3f(mid).add(new Vector3f(lft).mul(10.6f)).add(0, 21.2f + .8f * sw, 0).add(new Vector3f(fwd).mul(.7f * sw)), high = new Vector3f(p[1].off).add(new Vector3f(fwd).mul(-2.6f)).add(new Vector3f(lft).mul(1.4f)); high.y = 31.5f;
        Vector3f J = new Vector3f(out).lerp(side, hold).lerp(high, lift);
        // his left hand
        Vector3f h = new Vector3f(r[0].onChest(6.1f, -8.7f, .8f)).lerp(new Vector3f(J).add(new Vector3f(fwd).mul(-1.1f * (1 - hold))), offer * (1 - end)); h.lerp(r[1].onWaist(-4.6f, 1.2f, .4f), close); arm(0, true, h, 1, -.55f, -.35f * (1 - hold));
        // her right hand
        h = new Vector3f(r[1].onChest(-6.1f, -8.7f, .8f)).lerp(new Vector3f(J).add(new Vector3f(fwd).mul(1.1f * (1 - hold))).add(0, .9f * (1 - hold), 0), take * (1 - end)); h.lerp(r[0].onChest(3.4f, 2.6f, 0), close); h.lerp(r[1].onHead(-2.2f, 9.2f, 1.5f), sp); h.lerp(r[1].onChest(-6.6f, -7f, 2.6f), bow); arm(1, false, h, -1, -.5f + .8f * close + sp, 0);
        // his right hand
        Vector3f out2 = new Vector3f(mid).add(new Vector3f(lft).mul(-2.6f)).add(0, 18.2f, 0); h = new Vector3f(r[0].onChest(-6.1f, -8.7f, .8f)).lerp(r[1].onWaist(4.5f, 2.2f, -.4f), hold * (1 - lift)); h.lerp(r[0].onChest(-8.8f, -5.2f, 3.2f), lift); h.lerp(new Vector3f(out2).add(new Vector3f(fwd).mul(-1)), both); h.lerp(r[0].onChest(1.5f, -4f, 3.4f), bow); arm(0, false, h, -1, -.5f, -.1f);
        // her left hand
        h = new Vector3f(r[1].onChest(6.1f, -8.7f, .8f)).lerp(r[0].onChest(-4.6f, 2.5f, .4f), hold * (1 - lift)); h.lerp(r[1].onChest(10.4f, .6f, 2.6f + sin(t * 3)), lift * (1 - .6f * sp)); h.lerp(new Vector3f(out2).add(new Vector3f(fwd).mul(1)).add(0, .9f, 0), both); h.lerp(r[1].onChest(6.6f, -7f, 2.6f), bow); arm(1, true, h, 1, -.35f + .5f * close, 0);
        if (m == Mode.WALTZ || story) { float shy = story ? bump(t, .6, 1.6, 2.4, 3.2) : 0; r[0].look(p[0], r[1].eyes(), .92f * (1 - .8f * bow), 3 * RAD * sw); r[1].look(p[1], shy > 0 ? r[0].eyes().add(0, -5 * shy, 0) : r[0].eyes(), (1 - sp) * (1 - .6f * bow), -5 * RAD * (1 - sp) + -2 * RAD * sw); }
        if (close > 0) for (int i = 0; i < 2; i++) { Quaternionf c = new Quaternionf().rotationX(i == 0 ? .17f : -.02f).rotateZ((i == 0 ? 2.5f : -2.5f) * RAD * sw); p[i].at(Joint.HEAD).slerp(c, close); }
    }
}
