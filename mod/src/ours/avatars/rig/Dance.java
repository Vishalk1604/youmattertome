package ours.avatars.rig;

import org.joml.Quaternionf;
import org.joml.Vector3f;

/**
 * Our dance: a slow waltz made for one piece of music. All its moments are counted in bars of that music, so hands meet, feet land and turns end on the beat.
 * Without the music the two hold each other and sway. Everything is a pure function of two clocks: t runs for ever, s is the second inside the music.
 * Space is in pixels around the middle of the floor.
 */
public final class Dance {
    // ---- the music: when its first strong beat is, how long a bar and the whole piece are, after how many bars it begins anew and how often it is on the disc
    public static final double FIRST = 1.76, BAR = 1.9935, LENGTH = 35, ROUND = 18 * BAR, STEP = BAR / 3; public static final int ROUNDS = 4;
    private static final double TAU = Math.PI * 2, SLOW = -TAU / 96, CALM = .96;          // how fast they turn without music, and their steps then
    private static final float RAD = (float) (Math.PI / 180);

    private final Pose[] p = new Pose[2]; private final Rig[] r = { new Rig(), new Rig() }; private final double t0; private final boolean music;
    private Dance(Pose him, Pose her, double t0, boolean music) { p[0] = him; p[1] = her; this.t0 = t0; this.music = music; }

    static double ease(double t, double a, double b) { return Scenes.ease(t, a, b); }
    static double soft(double t, double a, double b) { double x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); }
    static double bump(double t, double a, double b, double c, double d) { return ease(t, a, b) * (1 - ease(t, c, d)); }
    static double mix(double a, double b, double k) { return a + (b - a) * k; }
    static float sin(double x) { return (float) Math.sin(x); }
    static float wrap(double x) { return (float) Math.IEEEremainder(x, TAU); }
    /** The bar we are in; 0 is the first strong beat. */
    static double bar(double s) { return (s - FIRST) / BAR; }

    /** s below zero or past the end means: no music. */
    public static void play(double t, double s, Pose him, Pose her) {
        boolean on = s >= 0 && s < LENGTH; double calm = on ? 1 - ease(s, 0, .75) * (1 - ease(s, LENGTH - .9, LENGTH)) : 1;
        if (calm < 1) new Dance(him, her, t - s, true).at(s);
        if (calm > 0) { Pose a = calm < 1 ? new Pose() : him, b = calm < 1 ? new Pose() : her; a.scale = him.scale; b.scale = her.scale; new Dance(a, b, 0, false).at(t); if (calm < 1) { him.blend(a, (float) calm); her.blend(b, (float) calm); } }
    }

    /** The second inside the piece at this many seconds after the disc started, or -1 in the quiet moment between two rounds. */
    public static double second(double played) { if (played < 0) return -1; double s = played % ROUND; return s < LENGTH ? s : -1; }

    // ---- the story, in bars. Each of these says how much of one figure there is, from 0 to 1.
    // 0 he offers his hand, 1 she lays hers in it, 1.6 he kisses it, 2.6 they waltz in a circle, 6 she turns under his arm, 8.4 she leans with her back against him,
    // 10.5 arms wide open, 11.4 she turns back to him, 13 he leans her back over his arm and holds her raised leg, 14 they kiss, 15 to 16.3 he lifts her up again

    private double b(double s, double b0, double b1, double b2, double b3) { return music ? bump(bar(s), b0, b1, b2, b3) : 0; }
    private double e(double s, double b0, double b1) { return music ? ease(bar(s), b0, b1) : 0; }

    private double hold(double s) { return e(s, 1.95, 2.65); }
    private double close(double s) { return music ? Math.max(1 - ease(s, 0, .95), e(s, 11.75, 12.35)) : 1; }
    private double lifted(double s) { return Math.max(Math.max(b(s, 5.0, 5.5, 6.35, 6.8), b(s, 7.15, 7.6, 7.85, 8.3)), Math.max(.55 * b(s, 9.65, 9.95, 10.1, 10.45), b(s, 10.75, 11.1, 11.6, 12.05))); }
    private double spinning(double s) { return Math.max(Math.max(b(s, 5.3, 5.55, 6.35, 6.65), b(s, 7.3, 7.5, 8.0, 8.35)), Math.max(b(s, 9.7, 9.9, 10.2, 10.5), b(s, 10.85, 11.1, 11.75, 12.1))); }
    /** She stands in front of him, her back against his chest, both arms around her. */
    private double wrapped(double s) { return b(s, 7.8, 8.4, 9.6, 10.0); }
    private double open(double s) { return b(s, 10.0, 10.5, 10.7, 11.15); }
    /** He holds her low over his arm. */
    private double low(double s) { return b(s, 12.35, 13.0, 15.05, 16.2); }
    /** Her right leg at his side, held in his hand. */
    private double raised(double s) { return b(s, 12.55, 13.1, 15.0, 15.8); }
    private double kissing(double s) { return b(s, 13.55, 14.0, 14.95, 15.4); }
    /** 1 while they walk the steps of the waltz, 0 while they stand. */
    private double moving(double s) { return e(s, 2.05, 2.8) * (1 - e(s, 12.1, 12.6)) * (1 - .75 * wrapped(s)); }

    // ---- where they stand

    /** How far the couple has turned in the music: two full circles more than without it, so that both always meet again. */
    private static final int N = (int) Math.round((LENGTH + 1) * 100); private static final double[] TURN = new double[N + 2]; private static final double END = LENGTH + .9;
    private static double pace(double s) { double b = bar(s); return soft(b, 2.0, 2.9) * (1 - .65 * soft(b, 5.0, 5.5) * (1 - soft(b, 6.4, 6.9))) * (1 - .72 * soft(b, 7.1, 7.7)) * (1 - soft(b, 11.9, 12.4)); }
    private static double idle(double s) { return SLOW * (1 - soft(s, 0, 1) * (1 - soft(s, LENGTH - 1, LENGTH))); }
    static {
        double all = 0, still = 0; for (int i = 0; i < LENGTH * 100; i++) { all += pace(i / 100.) / 100; still += idle(i / 100.) / 100; }
        double sum = 0, k = (2 * TAU + SLOW * LENGTH - still) / all; for (int i = 0; i < TURN.length; i++) { TURN[i] = sum; sum += (idle(i / 100.) + k * pace(i / 100.)) / 100; }
    }
    private double turned(double s) {
        if (!music) return SLOW * s; if (s <= 0) return SLOW * (t0 + s); if (s >= END) return TURN[(int) Math.round(END * 100)] + SLOW * (t0 + s - END);
        double x = s * 100; int i = (int) x; return SLOW * t0 + TURN[i] + (TURN[i + 1] - TURN[i]) * (x - i);
    }
    private double apart(double s) {
        double d = 8.8; if (!music) return d; d = mix(d, 18, ease(s, .05, 1.2)); d = mix(d, 10.2, e(s, 1.9, 2.65)); d -= 1.1 * b(s, .95, 1.5, 1.8, 2.1) + .5 * b(s, 5.05, 5.6, 6.3, 6.8); d = mix(d, 5.6, e(s, 7.85, 8.4)); d = mix(d, 19, e(s, 9.55, 10.45)); return mix(d, 8.8, e(s, 10.95, 12.1));
    }
    /** How far they have turned out of facing each other. */
    private double spin(double s, int i) {
        if (!music) return 0; double b = bar(s), open = ease(b, 9.75, 10.5); if (i == 0) return -.55 * open * (1 - ease(b, 10.95, 11.8));
        return TAU * soft(b, 5.35, 6.6) + Math.PI * soft(b, 7.35, 8.25) + Math.PI * soft(b, 9.7, 10.45) + .95 * open + (TAU - .95) * soft(b, 10.85, 12.05);
    }

    /** Where a dancer stands: x, z, yaw. The waltz leads them once around a small circle on the floor. */
    private double[] path(int i, double s) {
        double th = turned(s), m = i == 0 ? -1 : 1, wr = wrapped(s), cl = close(s), go = moving(s), d = (apart(s) / 2) * m + 2.4 * go * Math.sin(Math.PI * bar(s)) * (1 - cl * .6) * (1 - wr);
        double side = .55 * m * (hold(s) * (1 - cl) * (1 - wr) + .15) - 1.7 * m * b(s, 7.75, 8.35, 9.9, 10.35) + 1.5 * wr * Math.sin(Math.PI * bar(s)), round = music ? TAU * soft(bar(s), 2.2, 7.5) : 0, x = -8 * Math.sin(round), z = 8 * (1 - Math.cos(round));
        return new double[] { x + d * Math.sin(th) + side * Math.cos(th), z + d * Math.cos(th) - side * Math.sin(th), th + (i == 0 ? 0 : Math.PI) + spin(s, i) };
    }

    // ---- feet: each one stays where it landed until its next step, and lands on a beat

    private Vector3f home(int i, int foot, double s, float[] yaw) {
        double[] q = path(i, s); float m = foot == 0 ? 1 : -1, lo = (float) low(s), x = m * 2.1f, z = foot == 0 ? .35f : -.25f; yaw[0] = (float) q[2] + m * .1f;
        if (lo > 0) { if (i == 0) { x += lo * (foot == 0 ? 2.2f : -.6f); z += lo * (foot == 0 ? 4.6f : -3.6f); yaw[0] += m * .22f * lo; } else { x += lo * m * .2f; z += lo * (foot == 0 ? .4f : 1.6f); } }
        return new Vector3f(x * p[i].scale, 0, z).rotateY(wrap(q[2])).add((float) q[0], 0, (float) q[1]);
    }
    private void feet(int i, double s, double rise) {
        double one = music ? STEP : CALM, cycle = 2 * one, swing = one * .86, first = music ? FIRST : 0; float[] y0 = new float[1], y1 = new float[1], yn = new float[1]; float sp = (float) spinning(s) * i, lo = (float) low(s);
        for (int f = 0; f < 2; f++) {
            double land = first + (f == i ? 0 : one), k = Math.floor((s - land) / cycle), last = land + k * cycle, rest = (cycle - swing) / 2, x = (s - last - (cycle - swing)) / swing;
            Vector3f a = home(i, f, last + rest, y0), b = home(i, f, last + cycle + rest, y1); float far = a.distance(b) + Math.abs(y1[0] - y0[0]) * 1.6f, go = (float) soft(x, 0, 1), up = x > 0 ? sin(Math.PI * Math.min(1, x)) * Math.min(1.5f, far * .3f) : 0;
            Vector3f at = a.lerp(b, go); float yaw = y0[0] + (y1[0] - y0[0]) * go, tip = Math.min(.42f, up * .2f) + (float) (.2 * rise); if (i == 0 && f == 1) tip += .5f * lo; if (i == 1) tip += (f == 1 ? .35f : .12f) * lo;     // his back heel leaves the ground in the lunge
            if (sp > 0) { Vector3f n = home(i, f, s, yn); at.lerp(n, sp); yaw += (yn[0] - yaw) * sp; up = up * (1 - sp) + sp * .8f; tip += (.42f - tip) * sp; }
            at.y = (up + (float) rise * .35f) * p[i].scale; r[i].step(p[i], f == 0, at, wrap(yaw), tip);
            if (i == 1 && f == 1 && raised(s) > 0) leg(s, at, yaw, tip);
        }
    }

    /** Her right leg comes up beside his hip, the knee bent. */
    private void leg(double s, Vector3f ground, float yaw, float tip) {
        float k = (float) raised(s), th = wrap(turned(s)); Vector3f lft = new Vector3f(1, 0, 0).rotateY(th), fwd = new Vector3f(0, 0, 1).rotateY(th), hip = new Vector3f(r[1].rHip).mul(p[1].scale), from = new Vector3f(0, 2 * p[1].scale, 0).rotate(new Quaternionf().rotationY(yaw).rotateX(tip)).add(ground);
        Vector3f to = new Vector3f(hip).add(new Vector3f(lft).mul(LEG[0])).add(new Vector3f(fwd).mul(LEG[1])).add(0, LEG[2], 0); from.lerp(to, k); from.y += 1.2f * sin(Math.PI * k);
        r[1].reach(p[1], false, false, from, new Vector3f(fwd).mul(-1).add(new Vector3f(lft).mul(.55f * k)).add(0, .15f + 1.4f * k, 0)); p[1].at(Joint.R_ANKLE).slerp(new Quaternionf().rotationX(.5f), k); r[1].solve(p[1]);
    }
    static float[] LIPS = { 4.6f, 5.5f }, LEG = { 4.9f, -6.4f, -2.2f }, IN = { 4.2f, 1.0f };

    // ---- bodies, arms and heads

    /** A hand never passes right through its own shoulder; it goes round it on the side of the elbow. */
    private void arm(int i, boolean left, Vector3f to, float px, float py, float pz) {
        Vector3f pole = new Vector3f(px, py, pz).rotateY(p[i].yaw); float n = to.distance(shoulder(i, left)), min = 6 * p[i].scale; if (n < min) to.add(new Vector3f(pole).normalize().mul((min - n) * (min - n) / min * .9f)); r[i].reach(p[i], true, left, to, pole);
    }
    /** Moves the point where their hands meet until both can reach it. */
    private void join(Vector3f at, float k) {
        Vector3f a = new Vector3f(r[0].lShoulder).mul(p[0].scale), b = new Vector3f(r[1].rShoulder).mul(p[1].scale), q = new Vector3f(at); float la = 8.7f * p[0].scale, lb = 8.7f * p[1].scale;
        for (int i = 0; i < 12; i++) { q.sub(a); float n = Math.max(q.length(), .01f); q.mul(limit(n, la) / n).add(a).sub(b); n = Math.max(q.length(), .01f); q.mul(limit(n, lb) / n).add(b); } at.lerp(q, k);
    }
    private Vector3f shoulder(int i, boolean left) { return new Vector3f(left ? r[i].lShoulder : r[i].rShoulder).mul(p[i].scale); }
    /** The point itself, or the farthest an arm gets towards it. */
    private Vector3f near(int i, boolean left, Vector3f to) { Vector3f a = shoulder(i, left); float l = 8.75f * p[i].scale, n = to.sub(a).length(); return to.mul(limit(n, l) / Math.max(n, .01f)).add(a); }
    private static float limit(float n, float most) { float x = n / most, a = .86f; return x < a ? n : most * (1 - (1 - a) * (float) Math.exp(-(x - a) / (1 - a))); }
    private Vector3f rest(int i, boolean left, double t) { float m = left ? 1 : -1; return r[i].onChest(m * 6.1f, -8.7f, .7f + .25f * sin(t * .9 + i)); }
    /** From side to side, once in two bars. The upper body asks for a moment a little earlier, so the movement runs up through it. */
    private float sway(double s) { return (float) (music ? Math.sin(Math.PI * bar(s)) * Math.max(moving(s), wrapped(s)) : Math.sin(TAU * s / (4 * CALM)) * .8); }

    /** Leans part of a body by degrees: across to the couple's left, and along towards her. */
    private void lean(int i, Joint j, double rel, double across, double along, float bend, float turn) { double c = Math.cos(rel), z = Math.sin(rel); p[i].rot(j, bend + (float) (across * z + along * c), turn, (float) (along * z - across * c)); }

    private void at(double s) {
        double go = moving(s), bar = bar(s), u = bar - Math.floor(bar), rise = go * (.5 - .5 * Math.cos(TAU * (u - .1))), th = turned(s), clock = t0 + s;
        float s0 = sway(s), s1 = sway(s - .08), s2 = sway(s - .16), s3 = sway(s - .24), cl = (float) close(s), ho = (float) (hold(s) * (1 - cl)), lift = (float) lifted(s), sp = (float) spinning(s), op = (float) open(s), wr = (float) wrapped(s), lo = (float) low(s);
        float bow = music ? (float) bump(s, .85, 1.9, FIRST + 1.95 * BAR, FIRST + 2.5 * BAR) : 0, offer = music ? (float) ease(s, .95, 2.0) : 0, take = music ? (float) ease(s, FIRST + .55 * BAR, FIRST + BAR) : 0, heart = music ? (float) bump(s, 2.0, 2.6, 2.8, 3.45) : 0, dip = (float) b(s, .85, 1.1, 1.2, 1.55), shy = music ? (float) Math.max(bump(s, 1.6, 2.3, 3.4, 3.95), .15 * b(s, 1.35, 1.6, 1.8, 2.1)) : 0, kiss = (float) b(s, 1.1, 1.55, 1.78, 2.15), lips = (float) kissing(s), leg = (float) raised(s);
        float lead = (float) ((turned(s + .12) - turned(s - .04)) / .16) * ho * (1 - lift);     // shoulders go into the turn before the feet
        for (int i = 0; i < 2; i++) {
            double[] q = path(i, s); float m = i == 0 ? 1 : -1, b = sin(clock * 1.7 + i * 1.3), its = i == 0 ? 0 : sp, k = 1 - .8f * its; double rel = q[2] - th; for (Quaternionf z : p[i].q) z.identity(); p[i].yaw = wrap(q[2]);
            p[i].off.set((float) q[0], (float) (-.12 - .95 * go * (1 - rise / Math.max(.001, go)) - (i == 0 ? .35 * bow + 2.1 * lo : 1.5 * dip + 1.3 * lo) + .5 * its) * p[i].scale, (float) q[1]); double f = i == 0 ? IN[0] * lo : IN[1] * lo; p[i].off.add((float) (f * Math.sin(th)), 0, (float) (f * Math.cos(th)));
            lean(i, Joint.HIPS, rel, -1.9 * s0 * k, i == 0 ? 11 * lo : 30 * lo, i == 0 ? 3 * bow : 0, 0);
            lean(i, Joint.WAIST, rel, 1.2 * s1 * k + (i == 0 ? 7 * leg : 0), i == 0 ? 11 * lo : 9 * lo, (i == 0 ? 11 * bow + 7 * kiss + 3 * wr : 4 * dip) + 1.2f * cl * (1 - lo), (3 * s1 + 2.2f * lead) * ho * (1 - its) * (1 - wr));
            lean(i, Joint.CHEST, rel, 1.4 * s2 * k, i == 0 ? 11 * lo + LIPS[0] * lips : (12 - LIPS[1] * lips) * lo, i == 0 ? 7 * bow + 9 * kiss + 3 * wr : 1 - 3.5f * ho * (1 - wr) - 3 * lift - 2 * op, (2.2f * lead) * (1 - its) * (1 - wr)); if (i == 1) p[1].at(Joint.CHEST).rotateZ(-3 * RAD * lift * (1 - sp));
            p[i].at(Joint.CHEST).rotateX(-b * 1.1f * RAD); p[i].at(Joint.L_COLLAR).rotateZ(b * .9f * RAD); p[i].at(Joint.R_COLLAR).rotateZ(-b * .9f * RAD); if (lift > 0) p[i].at(i == 0 ? Joint.L_COLLAR : Joint.R_COLLAR).rotateZ(m * 34 * RAD * lift);
            r[i].solve(p[i]); feet(i, s, rise);
        }
        // skirt and hair swing out as she turns and follow a moment later
        p[0].calm(); p[1].calm(); p[1].hang = .8f; p[1].wave = (float) (clock * 5 % TAU); p[1].loose = lo; p[1].raise = leg; double[] now = path(1, s), was = path(1, s - .22); p[1].drag.set((float) (was[0] - now[0]), 0, (float) (was[1] - now[1])).mul(.75f);
        if (music) { double v = (spin(s + .02, 1) - spin(s - .16, 1)) / .18 + (turned(s) - turned(s - .16)) / .16; p[1].swirl = (float) (1 - Math.exp(-Math.pow(Math.abs(v) / 3.4, 1.5)) + .05 * go); p[1].twist = (float) (-Math.tanh(v / 4.4) * .6); } else p[1].twist = .05f * s2;

        Vector3f fwd = new Vector3f(0, 0, 1).rotateY(wrap(th)), lft = new Vector3f(1, 0, 0).rotateY(wrap(th)), mid = new Vector3f(p[0].off).add(p[1].off).mul(.5f), h; mid.y = 0;
        // his left and her right hand: in front of them, at his lips, to the side at shoulder height, stretched out between them, high above her
        Vector3f J = new Vector3f(mid).add(new Vector3f(lft).mul(1.9f)).add(new Vector3f(fwd).mul(.4f)).add(0, 17.9f + .2f * sin(clock * 1.9), 0); if (kiss > 0) { r[0].look(p[0], new Vector3f(J).add(new Vector3f(fwd).mul(1.5f)), .8f * kiss, 0); J.lerp(r[0].onHead(.3f, .9f, 5.0f).add(0, -.5f, 0), kiss); }
        J.lerp(new Vector3f(mid).add(new Vector3f(lft).mul(10.7f)).add(0, 21.3f + .7f * s2, 0).add(new Vector3f(fwd).mul(.8f * s2)), (float) hold(s)); J.lerp(new Vector3f(mid).add(new Vector3f(lft).mul(3.6f)).add(new Vector3f(fwd).mul(.6f)).add(0, 19.6f, 0), (float) e(s, 9.9, 10.5));
        Vector3f high = new Vector3f(p[1].off).add(new Vector3f(fwd).mul(-2.6f)).add(new Vector3f(lft).mul(1.8f)); high.y = 30.6f; J.lerp(high, lift); if (music) join(J, (float) e(s, .95, 1.3) * (1 - cl) * (1 - wr)); float flat = 1 - (float) hold(s);
        // his left hand
        h = rest(0, true, clock).lerp(new Vector3f(J).add(new Vector3f(fwd).mul(-1.3f * flat)).add(0, -.7f * flat, 0), offer); h.lerp(near(0, true, r[1].onWaist(1.1f, 1.5f, 3f)), wr); h.lerp(near(0, true, r[1].onWaist(-4.6f, 1.3f, .2f)), cl); if (leg > 0) h.lerp(near(0, true, new Vector3f(r[1].rLeg[5].p).add(new Vector3f(0, -2.0f, 0)).mul(p[1].scale)), leg); arm(0, true, h, 1, -.6f, -.3f * flat);
        // her right hand: to her heart first, then into his; when he holds her low it falls back, relaxed
        h = rest(1, false, clock).lerp(r[1].onChest(1.1f, -3.4f, 3.3f), heart).lerp(new Vector3f(J).add(new Vector3f(fwd).mul(.9f * flat)).add(0, .9f * flat, 0), take); h.lerp(near(1, false, r[1].onWaist(.4f, 2.2f, 4.2f)), wr); h.lerp(near(1, false, r[0].onChest(3.5f, 2.6f, -.4f)), cl);
        float fall = (float) b(s, 12.65, 13.15, 13.45, 13.95); if (fall > 0) h.lerp(near(1, false, shoulder(1, false).add(new Vector3f(lft).mul(5.2f)).add(new Vector3f(fwd).mul(4.4f + .3f * sin(clock * 1.4))).add(0, -4.6f, 0)), fall); arm(1, false, h, -1, -.55f + .8f * cl + .9f * lift - fall, .3f * wr);
        // his right hand: behind his back while he asks, then on her back; free while she turns
        h = rest(0, false, clock).lerp(r[0].onWaist(-1.3f, 1.4f, -3.3f), music ? (float) (ease(s, .9, 1.7) * (1 - e(s, 1.8, 2.3))) : 0); h.lerp(near(0, false, r[1].onChest(3.1f, -5.2f, -2.7f)), (float) hold(s)); h.lerp(r[0].onChest(-9.4f, -5.6f, 3.4f), lift * (1 - op)); h.lerp(near(0, false, r[1].onWaist(-1.2f, 3f, 3f)), wr); h.lerp(near(0, false, r[0].onChest(-12.5f, -2.6f, 1.2f)), op);
        h.lerp(near(0, false, r[1].onWaist(4.6f, 1.5f, -.4f)), cl); h.lerp(near(0, false, r[1].onChest(1.4f, -2.6f, -2.7f)), (float) b(s, 12.2, 12.75, 15.3, 16.2)); arm(0, false, h, -1 + .9f * op, -.5f - .6f * op, -.15f - .8f * bow - .3f * op);
        // her left hand: holds her skirt while she bows, then on his shoulder; it floats out while she turns
        h = rest(1, true, clock).lerp(r[1].onWaist(6.1f, -4.3f, 1.3f), music ? (float) (ease(s, 2.95, 3.65) * (1 - e(s, 1.3, 1.9))) : 0); h.lerp(near(1, true, r[0].onChest(-5.2f, 1.9f, .5f)), (float) hold(s)); h.lerp(r[1].onWaist(6.5f, -3.4f, .8f), lift * (1 - op)); h.lerp(near(1, true, r[1].onWaist(-.6f, 3.6f, 4.2f)), wr);
        h.lerp(near(1, true, r[1].onChest(12.6f, .4f, .4f)), op); h.lerp(near(1, true, r[0].onChest(-3.5f, 2.6f, -.4f)), cl); arm(1, true, h, 1 - .9f * op, -.35f + .5f * cl - .8f * op, -.1f - .3f * op + .4f * wr);

        // heads: they look at each other; she looks at the hand he offers, he at the hand he kisses; close together they rest against each other
        Vector3f hand = new Vector3f(J); r[0].look(p[0], r[1].eyes().lerp(hand, .85f * kiss), .94f, (3 * s3 + 4 * ho) * RAD); double turnedAway = Math.cos(spin(s, 1)); r[1].look(p[1], r[0].eyes().lerp(hand, shy * .5f), (1 - sp) * (float) soft(turnedAway, -.35, .35), (-3 * s3 - 6 * ho * (1 - wr) - 6 * shy) * RAD * (1 - sp));
        if (sp > 0) p[1].at(Joint.HEAD).rotateLocalY(.38f * sp * (float) Math.min(1, Math.abs(spin(s + .1, 1) - spin(s - .1, 1)) * 2));     // she looks where she turns
        float near = cl * (1 - lo);
        for (int i = 0; i < 2; i++) {
            if (wr > 0) p[i].at(Joint.HEAD).slerp(new Quaternionf().rotationY(i == 0 ? -.12f : .08f).rotateX((i == 0 ? .1f : -.03f) + .02f * s3).rotateZ((i == 0 ? -8 : 13) * RAD), wr * (1 - (i == 1 ? sp : 0)));
            if (near > 0) p[i].at(Joint.HEAD).slerp(new Quaternionf().rotationX(i == 0 ? .19f + .01f * sin(clock * .8) : -.04f).rotateZ((i == 0 ? 2.2f : -2.2f) * RAD * s3), near * (1 - (i == 1 ? sp : 0)));
        }
        if (lo > 0) p[1].at(Joint.HEAD).rotateX(-.22f * (float) b(s, 12.7, 13.1, 13.3, 13.9));      // her head falls back a little
        if (lips > 0) for (int i = 0; i < 2; i++) { Quaternionf old = new Quaternionf(p[i].at(Joint.HEAD)); r[i].look(p[i], r[1 - i].onHead(0, 3.2f, 0), 1, 11 * RAD); p[i].at(Joint.HEAD).set(old.slerp(p[i].at(Joint.HEAD), lips)); }
    }
}
