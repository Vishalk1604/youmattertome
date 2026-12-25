package ours.avatars.rig;

import com.google.gson.Gson;
import java.util.List;
import java.util.Map;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/** A small object made of boxes, read from a file: something to hold, or to lie beside someone. */
public final class Thing {
    /** The places an object can belong to. */
    public static final String[] PLACES = { "right hand", "left hand", "lap", "seat", "ground", "chest", "head" };
    public static final class Part { Map<String, float[]> faces; float[] from, to, rot, pivot; }
    public static final class Model { float[] picture; public String at = "ground"; public float[] off, rot; public float size = 1; List<Part> parts; }

    public final Model model; public final float[] d;         // eight numbers per corner, like in Mesh
    private int n;

    public Thing(String json) {
        model = new Gson().fromJson(json, Model.class); if (model == null || model.parts == null || model.picture == null || model.picture.length < 2 || model.parts.size() > 400) throw new IllegalArgumentException("not a model"); model.off = three(model.off); model.rot = three(model.rot); if (!(model.size > 0)) model.size = 1; if (model.at == null) model.at = "ground";
        d = new float[model.parts.size() * 6 * 32]; for (Part p : model.parts) part(p);
    }
    public int size() { return n; }
    public static float[] three(float[] a) { return a == null || a.length != 3 || !Float.isFinite(a[0] + a[1] + a[2]) ? new float[3] : a; }
    public static Quaternionf turn(float[] r) { float k = (float) (Math.PI / 180); return new Quaternionf().rotationY(r[0] * k).rotateX(r[1] * k).rotateZ(r[2] * k); }

    private void part(Part p) {
        Quaternionf q = turn(new float[] { three(p.rot)[1], three(p.rot)[0], three(p.rot)[2] }); float[] c = three(p.pivot), a = three(p.from), b = three(p.to);
        side(p, "front", q, c, 0, 0, 1, a[0], b[1], b[2], b[0], b[1], b[2], b[0], a[1], b[2], a[0], a[1], b[2]); side(p, "back", q, c, 0, 0, -1, b[0], b[1], a[2], a[0], b[1], a[2], a[0], a[1], a[2], b[0], a[1], a[2]);
        side(p, "left", q, c, 1, 0, 0, b[0], b[1], b[2], b[0], b[1], a[2], b[0], a[1], a[2], b[0], a[1], b[2]); side(p, "right", q, c, -1, 0, 0, a[0], b[1], a[2], a[0], b[1], b[2], a[0], a[1], b[2], a[0], a[1], a[2]);
        side(p, "up", q, c, 0, 1, 0, a[0], b[1], a[2], b[0], b[1], a[2], b[0], b[1], b[2], a[0], b[1], b[2]); side(p, "down", q, c, 0, -1, 0, a[0], a[1], b[2], b[0], a[1], b[2], b[0], a[1], a[2], a[0], a[1], a[2]);
    }
    /** Corners as seen from outside: upper left, upper right, lower right, lower left. */
    private void side(Part p, String name, Quaternionf q, float[] c, float nx, float ny, float nz, float... v) {
        float[] t = p.faces == null ? null : p.faces.getOrDefault(name, p.faces.get("all")); if (t == null || t.length != 4) return; Vector3f m = new Vector3f(nx, ny, nz).rotate(q);
        for (int i : new int[] { 1, 0, 3, 2 }) { Vector3f o = new Vector3f(v[i * 3] - c[0], v[i * 3 + 1] - c[1], v[i * 3 + 2] - c[2]).rotate(q).add(c[0], c[1], c[2]); d[n++] = o.x; d[n++] = o.y; d[n++] = o.z; d[n++] = (t[0] + (i == 1 || i == 2 ? t[2] : 0)) / model.picture[0]; d[n++] = (t[1] + (i > 1 ? t[3] : 0)) / model.picture[1]; d[n++] = m.x; d[n++] = m.y; d[n++] = m.z; }
    }

    /** Where a place on the body is: its origin in p, its direction in the returned rotation (y is up, or out of the fist; z is forward). */
    public static Quaternionf place(Rig r, String at, Vector3f p) {
        final float right = (float) Math.PI / 2;
        switch (at == null ? "" : at) {
            case "right hand", "left hand" -> { Rig.Ring h = (at.startsWith("l") ? r.lArm : r.rArm)[11]; p.set(at.startsWith("l") ? .5f : -.5f, 0, 0).rotate(h.r).add(h.p); return new Quaternionf(h.r).rotateX(right); }
            case "lap" -> { p.set(r.lLeg[5].p).add(r.rLeg[5].p).mul(.5f); return new Quaternionf(r.lLeg[4].r).slerp(r.rLeg[4].r, .5f).rotateX(right); }
            case "chest" -> { p.set(r.torso[9].p); return new Quaternionf(r.chestRot); }
            case "head" -> { p.set(r.head.p); return new Quaternionf(r.head.r); }
            default -> { Vector3f f = new Vector3f(0, 0, 1).rotate(r.hipRot); p.set(r.torso[0].p); p.y = at != null && at.equals("seat") ? p.y - 2 : 0; return new Quaternionf().rotationY((float) Math.atan2(f.x, f.z)); }
        }
    }
}
