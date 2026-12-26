import org.joml.*; import ours.avatars.rig.*;
/** Numbers of our dance: do the hands meet, does anything jump, do planted feet slide, do the two bump into each other. */
public class CheckSong {
    static void range(String n, double a, double b, java.util.function.ToDoubleFunction<Double> f) { double w = 0, at = 0, sum = 0; int c = 0; for (double s = a; s <= b; s += .02) { double d = f.applyAsDouble(s); if (d > w) { w = d; at = s; } sum += d; c++; } System.out.printf("%-44s worst %.2f px at %.2f, mean %.2f%n", n, w, at, sum / c); }
    static Pose[] p = { new Pose(), new Pose() }; static Rig[] r = { new Rig(), new Rig() };
    static void at(double s) { p[0].scale = 1; p[1].scale = .9f; Dance.play(100 + s, s, p[0], p[1]); r[0].solve(p[0]); r[1].solve(p[1]); }
    public static void main(String[] a) {
        range("his left and her right hand, from the touch to 16.0", 3.76, 16.0, s -> { at(s); return r[0].hand(true).distance(r[1].hand(false)); }); range("the same, arms open and turning back 22.0 to 25.0", 22.0, 25.0, s -> { at(s); return r[0].hand(true).distance(r[1].hand(false)); });
        range("his hand under her knee, 27.9 to 31.6", 27.9, 31.6, s -> { at(s); return r[0].hand(true).distance(new Vector3f(r[1].rLeg[5].p).add(0, -2, 0).mul(.9f)); }); range("faces in the kiss: distance from touching", 29.8, 31.5, s -> { at(s); return java.lang.Math.abs(r[0].onHead(0, 4, 0).distance(r[1].onHead(0, 4, 0)) - 7.7); }); range("his lips to her hand", 4.9, 5.3, s -> { at(s); return r[0].onHead(0, 1.2f, 4).distance(r[1].hand(false)); });
        // jumps: the change of speed of hands, heads and hips from one 60th of a second to the next, over two whole rounds with the pause between
        String[] names = { "left hand", "right hand", "eyes", "hips", "left foot", "right foot" }; double dt = 1 / 60.; Vector3f[][] x1 = null, x0 = null; double[][] acc = new double[2][6], when = new double[2][6], sp = new double[2][6], spw = new double[2][6]; double slide = 0, sw = 0, low = 9, near = 99, nw = 0;
        for (double t = 0; t < 2 * Dance.ROUND; t += dt) { double s = t % Dance.ROUND; at0(t, s); Vector3f[][] x = new Vector3f[2][]; for (int i = 0; i < 2; i++) x[i] = new Vector3f[] { r[i].hand(true), r[i].hand(false), r[i].eyes(), r[i].onWaist(0, 0, 0), r[i].foot(true), r[i].foot(false) };
            if (x1 != null) for (int i = 0; i < 2; i++) for (int k = 0; k < 6; k++) { double v = x[i][k].distance(x1[i][k]) / dt; if (v > sp[i][k]) { sp[i][k] = v; spw[i][k] = s; } if (k > 3 && x[i][k].y < .16 && x1[i][k].y < .16 && v > slide) { slide = v; sw = s; } if (k > 3) low = java.lang.Math.min(low, x[i][k].y); if (x0 != null) { double q = new Vector3f(x[i][k]).sub(x1[i][k]).sub(new Vector3f(x1[i][k]).sub(x0[i][k])).length() / dt; if (q > acc[i][k]) { acc[i][k] = q; when[i][k] = s; } } }
            double head = r[0].onHead(0, 4, 0).distance(r[1].onHead(0, 4, 0)); if (head < near) { near = head; nw = s; } x0 = x1; x1 = x; }
        for (int i = 0; i < 2; i++) for (int k = 0; k < 6; k++) System.out.printf("%s %-11s fastest %5.1f px/s at %5.2f, hardest change of speed %5.1f px/s at %5.2f%n", i == 0 ? "his" : "her", names[k], sp[i][k], spw[i][k], acc[i][k], when[i][k]);
        System.out.printf("planted feet slide at most %.1f px/s (at %.2f), lowest foot %.2f, heads never nearer than %.2f px (at %.2f)%n", slide, sw, low, near, nw);
    }
    static void at0(double t, double s) { p[0].scale = 1; p[1].scale = .9f; Dance.play(100 + t, s < Dance.LENGTH ? s : -1, p[0], p[1]); r[0].solve(p[0]); r[1].solve(p[1]); }
}
