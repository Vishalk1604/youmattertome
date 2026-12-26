import com.google.gson.*; import java.nio.file.*; import java.util.*; import org.joml.*; import ours.avatars.rig.*;
/**
 * The avatars of the couple for the website: takes their data out of data/world.json and writes data/avatars/avatars.json, where every corner belongs to one bone.
 * The shapes come from the mod's own code, so the website shows exactly the same bodies. It also writes check.json: where some corners are at a few moments.
 * usage: tools/mc/avatars.sh
 */
public class Avatars {
    static final int LAP = 66, ROOT = 67, SKIRT = 68, HAIR = 116, BONES = 141;
    record Body(Pose p, Rig r) { }
    static Matrix4f ring(Rig.Ring q) { return new Matrix4f().translate(q.p).rotate(q.r); }
    /** All places something can be fixed to, in the space of the body before its scale. */
    static Matrix4f[] bones(Rig r) {
        Matrix4f[] m = new Matrix4f[BONES]; int n = 0; for (Rig.Ring[] l : List.of(r.torso, r.lArm, r.rArm, r.lLeg, r.rLeg)) for (Rig.Ring q : l) m[n++] = ring(q); m[n++] = ring(r.head);
        Vector3f p = new Vector3f(); Quaternionf q = Thing.place(r, "lap", p); m[n++] = new Matrix4f().translate(p).rotate(q); m[n++] = new Matrix4f();
        for (int i = 0; i < 12; i++) for (int j = 0; j < 4; j++) m[n++] = row(r, i);
        for (int i : new int[] { 12, 10, 8, 6, 4 }) for (int j = 0; j < 5; j++) m[n++] = ring(r.torso[i]); return m;
    }
    /** One ring of the skirt: stretched around both legs, 8 units wide and deep before the stretching. The same sums as in Mesh.skirt. */
    static Matrix4f row(Rig r, int i) {
        float k = i / 11f, x0 = 9, x1 = -9, z0 = 9, z1 = -9, flare = .31f + 1.1f * k * k + .3f * k; Quaternionf q = new Quaternionf(); Vector3f c = new Vector3f();
        if (i == 0) { q.set(r.torso[0].r); c.set(r.torso[0].p); x0 = -4; x1 = 4; z0 = -2; z1 = 2; }
        else { Rig.Ring a = r.rLeg[i], b = r.lLeg[i]; q.set(a.r).slerp(b.r, .5f); if (i < 5) q.set(new Quaternionf(r.hipRot).slerp(q, .25f + .15f * i)); c.set(a.p).add(b.p).mul(.5f); Quaternionf back = new Quaternionf(q).conjugate();
            for (Rig.Ring l : new Rig.Ring[] { a, b }) for (int j = 0; j < 4; j++) { Vector3f g = new Vector3f((j & 1) == 0 ? -2 : 2, 0, (j & 2) == 0 ? -2 : 2).rotate(l.r).add(l.p).sub(c).rotate(back); x0 = java.lang.Math.min(x0, g.x); x1 = java.lang.Math.max(x1, g.x); z0 = java.lang.Math.min(z0, g.z); z1 = java.lang.Math.max(z1, g.z); } }
        x0 -= flare; x1 += flare; z0 -= flare; z1 += flare; return new Matrix4f().translate(c).rotate(q).translate((x0 + x1) / 2, 0, (z0 + z1) / 2).scale((x1 - x0) / 8, 1, (z1 - z0) / 8);
    }
    static float[] f3(JsonElement e) { float[] o = new float[3]; if (e != null) for (int i = 0; i < 3; i++) o[i] = e.getAsJsonArray().get(i).getAsFloat(); return o; }
    static float f(JsonObject o, String k, float d) { return o.has(k) ? o.get(k).getAsFloat() : d; }

    static Body at(JsonObject d, double t) {
        Pose p = new Pose(), o = new Pose(); p.scale = f(d, "scale", 1); JsonObject s = d.getAsJsonObject("scene");
        if (s != null) { o.scale = f(s, "other", 1); boolean he = s.get("role").getAsInt() == 0; Scenes.play(s.get("name").getAsString(), t * f(s, "speed", 1), he ? p : o, he ? o : p); }
        else { JsonObject q = d.getAsJsonObject("pose"); for (Joint j : Joint.ALL) { float[] a = f3(q.getAsJsonObject("j").get(j.name())); p.rot(j, a[0], a[1], a[2]); } float[] off = f3(q.get("off")); p.yaw = (float) java.lang.Math.toRadians(f(q, "turn", 0)); p.off.set(off).rotateY(p.yaw); Solo.add(d.get("solo").getAsString(), t, p); }
        return new Body(p, new Rig().solve(p));
    }
    static float[] copy(Mesh m) { return Arrays.copyOf(m.d, m.n); }
    /** Every corner of one avatar, in the order: name of the picture, corners. */
    static LinkedHashMap<String, float[]> shape(JsonObject d, Rig r, Map<String, Thing> things) {
        LinkedHashMap<String, float[]> o = new LinkedHashMap<>(); Mesh m = new Mesh(); String top = d.get("top").getAsString(); o.put("head|" + d.get("head").getAsString(), copy(m.head(r))); o.put("top|" + top, copy(m.top(r, SLIM.get(top)))); o.put("legs|" + d.get("legs").getAsString(), copy(m.legs(r, d.get("skirt").getAsBoolean())));
        int fl = d.get("flowers").getAsInt(), bag = d.get("bag").getAsInt(), hair = d.get("hair").getAsInt(); if (hair > 0) o.put("hair|extra", copy(m.extras(r, 0, 0, hair))); if (bag > 0) o.put("bag|extra", copy(m.extras(r, 0, bag, 0))); if (fl > 0) o.put("flowers|extra", copy(m.extras(r, fl, 0, 0)));
        int n = 0; for (JsonElement e : d.getAsJsonArray("things")) { JsonObject i = e.getAsJsonObject(); String k = i.get("name").getAsString(); o.put(i.get("at").getAsString() + n++ + "|" + (k.equals("sunflowers") ? "extra" : k), copy(m.thing(r, k.equals("sunflowers") ? null : things.get(k), i.get("at").getAsString(), f3(i.get("off")), f3(i.get("rot")), f(i, "size", 1)))); }
        return o;
    }
    static final Map<String, Boolean> SLIM = new HashMap<>();
    static double num(double v) { return java.lang.Math.round(v * 1e4) / 1e4; }

    public static void main(String[] a) throws Exception {
        Path root = Path.of(a[0]), out = root.resolve("data/avatars"), assets = root.resolve("mod/res/assets/ours"), skins = Path.of(System.getenv("APPDATA"), ".minecraft/ours_avatars/skins"); Files.createDirectories(out); JsonObject w = JsonParser.parseString(Files.readString(root.resolve("data/world.json"))).getAsJsonObject(); JsonArray list = new JsonArray(), checks = new JsonArray(); Set<String> pics = new TreeSet<>(); java.util.Random g = new java.util.Random(5); double worst = 0;
        for (JsonElement e : w.getAsJsonArray("entities")) {
            JsonObject en = e.getAsJsonObject(); if (!en.get("id").getAsString().equals("ours:avatar")) continue; JsonObject d = JsonParser.parseString(en.get("avatar").getAsString()).getAsJsonObject(), s = d.getAsJsonObject("scene"); String solo = d.get("solo").getAsString();
            if (s != null ? !Set.of("rail", "song").contains(s.get("name").getAsString()) : !Set.of("still", "breathe", "draw").contains(solo)) throw new Exception("src/engine/rig.js cannot play this yet: " + (s != null ? s.get("name") : solo)); if (d.has("play") && d.get("play").getAsBoolean()) throw new Exception("src/engine/rig.js cannot play own animations yet");
            for (String k : new String[] { "head", "top", "legs" }) { String f = d.get(k).getAsString(); Path p = Files.exists(skins.resolve(f)) ? skins.resolve(f) : assets.resolve("skins").resolve(f); Files.copy(p, out.resolve(f), StandardCopyOption.REPLACE_EXISTING); var i = javax.imageio.ImageIO.read(p.toFile()); int z = i.getWidth() / 64; boolean slim = true; for (int y = 20 * z; y < 32 * z; y++) if ((i.getRGB(54 * z + z / 2, y) >>> 24) > 0) slim = false; SLIM.put(f, slim); }
            Map<String, Thing> things = new HashMap<>(); for (JsonElement q : d.getAsJsonArray("things")) { String k = q.getAsJsonObject().get("name").getAsString(); if (k.equals("sunflowers")) continue; things.put(k, new Thing(Files.readString(assets.resolve("things/" + k + ".json")))); Files.copy(assets.resolve("things/" + k + ".png"), out.resolve(k + ".png"), StandardCopyOption.REPLACE_EXISTING); } Files.copy(assets.resolve("textures/extra.png"), out.resolve("extra.png"), StandardCopyOption.REPLACE_EXISTING);
            // which bone does each corner follow? Bend all joints at random a few times: only the right bone keeps the corner in the same place
            float scale = f(d, "scale", 1); boolean song = s != null && s.get("name").getAsString().equals("song"); Pose stand = new Pose(); stand.scale = scale; Body now = song ? new Body(stand, new Rig().solve(stand)) : at(d, 0); Matrix4f[] nb = bones(now.r); List<Rig> tries = new ArrayList<>(); List<Matrix4f[]> tb = new ArrayList<>(); List<List<float[]>> ts = new ArrayList<>();
            for (int k = 0; k < 5; k++) { Pose p = new Pose(); p.scale = scale; for (Joint j : Joint.ALL) p.rot(j, g.nextFloat() * 60 - 30, g.nextFloat() * 60 - 30, g.nextFloat() * 60 - 30); Rig r = new Rig().solve(p); tries.add(r); Matrix4f[] b = bones(r); for (Matrix4f q : b) q.invert(); tb.add(b); ts.add(new ArrayList<>(shape(d, r, things).values())); }
            JsonArray parts = new JsonArray(); int pi = 0; Matrix4f[] inv = new Matrix4f[BONES]; for (int i = 0; i < BONES; i++) inv[i] = new Matrix4f(nb[i]).invert(); Vector3f v = new Vector3f(), u = new Vector3f(); double far = 0; int corners = 0;
            for (var en2 : shape(d, now.r, things).entrySet()) {
                String[] key = en2.getKey().split("\\|"); float[] c = en2.getValue(); JsonArray vs = new JsonArray(); boolean skirt = key[0].equals("legs") && d.get("skirt").getAsBoolean(); int legs = 2 * 50 * 4;
                for (int i = 0; i < c.length; i += 8) {
                    int n = i / 8, bone = -1; double best = 9e9;
                    if (skirt && n >= legs) { int q = (n - legs) / 4; bone = SKIRT + (q / 12 + ((n & 3) > 1 ? 1 : 0)) * 4 + (q + ((n & 3) % 3 == 0 ? 1 : 0)) % 12 % 4; }
                    else if (key[0].equals("hair") && d.get("hair").getAsInt() == 1) { int q = n / 4, row = q / 4 + ((n & 3) > 1 ? 1 : 0), at = q % 4 + ((n & 3) % 3 == 0 ? 1 : 0); bone = row < 2 ? 65 : HAIR + (row - 2) * 5 + at; }
                    else if (key[0].equals("bag")) bone = 10; else if (key[0].startsWith("seat") || key[0].startsWith("ground")) bone = ROOT;
                    else { for (int b = 0; b < ROOT; b++) { double er = 0; Vector3f first = null; for (int k = 0; k < tries.size() && er < best; k++) { float[] t = ts.get(k).get(pi); v.set(t[i], t[i + 1], t[i + 2]).div(scale); tb.get(k)[b].transformPosition(v); if (first == null) first = new Vector3f(v); else er = java.lang.Math.max(er, v.distance(first)); } if (er < best) { best = er; bone = b; } } far = java.lang.Math.max(far, best); }
                    v.set(c[i], c[i + 1], c[i + 2]).div(scale); inv[bone].transformPosition(v); u.set(c[i + 5], c[i + 6], c[i + 7]); inv[bone].transformDirection(u).normalize(); JsonArray o = new JsonArray(); o.add(bone); for (float q : new float[] { v.x, v.y, v.z }) o.add(num(q)); o.add(num(c[i + 3])); o.add(num(c[i + 4])); for (float q : new float[] { u.x, u.y, u.z }) o.add(num(q)); vs.add(o); corners++;
                }
                JsonObject part = new JsonObject(); part.addProperty("part", key[0]); part.addProperty("picture", key[1].replace(".png", "")); part.add("v", vs); parts.add(part); pics.add(key[1].replace(".png", "")); pi++;
            }
            worst = java.lang.Math.max(worst, far); JsonObject o = new JsonObject(); JsonArray pos = new JsonArray(); o.add("name", d.get("name")); o.addProperty("scale", scale);
            if (s != null) { for (String k : new String[] { "x", "y", "z" }) pos.add(s.get(k)); o.add("yaw", s.get("yaw")); o.add("scene", s.get("name")); o.add("role", s.get("role")); o.add("speed", s.get("speed")); o.add("other", s.get("other")); }
            else { for (JsonElement q : en.getAsJsonArray("Pos")) pos.add(q); o.add("yaw", en.getAsJsonArray("Rotation").get(0)); o.addProperty("solo", solo); JsonObject q = d.getAsJsonObject("pose"); o.add("joints", q.getAsJsonObject("j")); o.add("off", q.get("off")); o.addProperty("turn", f(q, "turn", 0)); }
            o.add("at", pos); JsonArray feet = new JsonArray(); for (JsonElement q : en.getAsJsonArray("Pos")) feet.add(q); o.add("feet", feet); o.add("parts", parts); list.add(o);
            // for the test: real corners at a few moments, straight from the mod
            JsonArray ms = new JsonArray(); for (double t : song ? new double[] { 0, .4, 1.3, 2.4, 3.8, 5.1, 7.77, 11.2, 13.3, 15.9, 17.1, 19.5, 21.6, 22.7, 24.4, 26.9, 28.3, 30.4, 32.5, 34.6, 35.5, 50.1 } : new double[] { 0, 1.3, 7.77, 15.9, 16.4, 48.2, 333.3 }) { Body b = at(d, t); JsonObject m = new JsonObject(); m.addProperty("t", t); JsonArray ps = new JsonArray(); for (float[] c : shape(d, b.r, things).values()) { JsonArray q = new JsonArray(); for (int i = 0; i < c.length; i += 8 * 3) for (int k = 0; k < 3; k++) q.add(num(c[i + k])); ps.add(q); } m.add("parts", ps); ms.add(m); } checks.add(ms);
            System.out.printf(Locale.ROOT, "%-16s %d corners in %d parts, farthest from its bone %.4f px%n", d.get("name").getAsString(), corners, parts.size(), far);
        }
        JsonObject o = new JsonObject(); JsonArray p = new JsonArray(); pics.forEach(p::add); o.add("pictures", p); o.addProperty("bones", BONES); o.add("avatars", list); Files.writeString(out.resolve("avatars.json"), o.toString()); if (a.length > 1) Files.writeString(Path.of(a[1]), checks.toString()); if (worst > .02) throw new Exception("some corners do not follow a single bone");
    }
}
