package ours.avatars;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.joml.Quaternionf;
import ours.avatars.rig.Joint;
import ours.avatars.rig.Pose;
import ours.avatars.rig.Thing;

/** Everything about one avatar, kept as readable JSON inside the entity. */
public final class AvatarData {
    public static final Gson GSON = new GsonBuilder().disableHtmlEscaping().create();
    public static final int MAX = 32000, MAX_FRAMES = 40;

    public String name = "Avatar", head = "me.png", top = "me.png", legs = "me.png", solo = "breathe";
    public float scale = 1;
    public int flowers, bag;            // 0 none, 1 left, 2 right
    public int hair;                    // 0 none, 1 long, 2 curls
    public boolean skirt;
    public List<Item> things = new ArrayList<>();
    public Frame pose = new Frame();
    public List<Frame> frames = new ArrayList<>();
    public boolean play, back;
    public long start;
    public Scene scene;

    /** An object from the things folder: where it belongs, how far it is moved from there (pixels) and turned (degrees: around, forward, sideways). */
    public static final class Item { public String name = "", at = "ground"; public float[] off = new float[3], rot = new float[3]; public float size = 1; }

    /** One pose: three angles for each joint that is not at rest, how far the body is moved (pixels) and turned (degrees), and the seconds until the next one. */
    public static final class Frame {
        public Map<String, float[]> j = new TreeMap<>(); public float[] off = new float[3]; public float turn, sec = 1;

        public float[] get(Joint k) { float[] a = j.get(k.name()); return a == null || a.length != 3 ? new float[3] : a; }
        public void put(Joint k, float bend, float turn, float tilt) {
            float[] a = { round(bend), round(turn), round(tilt) };
            if (a[0] == 0 && a[1] == 0 && a[2] == 0) j.remove(k.name()); else j.put(k.name(), a);
        }
        public void put(Joint k, Quaternionf q) { float[] a = Pose.toAngles(k, q); put(k, a[0], a[1], a[2]); }
        public Pose to(Pose p) {
            for (Joint k : Joint.ALL) { float[] a = get(k); p.rot(k, a[0], a[1], a[2]); }
            p.yaw = (float) Math.toRadians(turn); p.off.set(off[0], off[1], off[2]).rotateY(p.yaw); return p;
        }
        public Frame from(Pose p) { j.clear(); for (Joint k : Joint.ALL) put(k, p.at(k)); off = new float[] { round(p.off.x), round(p.off.y), round(p.off.z) }; turn = 0; return this; }
        public Frame copy() { Frame f = new Frame(); j.forEach((k, v) -> f.j.put(k, v.clone())); f.off = off.clone(); f.turn = turn; f.sec = sec; return f; }
    }

    /** A scene shared by two avatars. Both store the same middle point, so they always fit together. */
    public static final class Scene {
        public String name = "hands", partner = ""; public int role; public double x, y, z; public float yaw, speed = 1, other = 1;
        public Scene copy() { Scene s = new Scene(); s.name = name; s.partner = partner; s.role = role; s.x = x; s.y = y; s.z = z; s.yaw = yaw; s.speed = speed; s.other = other; return s; }
    }

    static float round(float v) { v = Math.round(v * 20) / 20f; return v == 0 || !Float.isFinite(v) ? 0 : v; }

    public String write() { return GSON.toJson(this); }

    /** Reads saved data; anything missing or broken falls back to something harmless. */
    public static AvatarData read(String s) {
        AvatarData d = null;
        try { d = GSON.fromJson(s, AvatarData.class); } catch (RuntimeException e) { Ours.LOG.warn("An avatar has unreadable data, using a plain one"); }
        if (d == null) d = new AvatarData();
        if (d.name == null) d.name = "Avatar"; if (d.head == null) d.head = "me.png"; if (d.top == null) d.top = d.head; if (d.legs == null) d.legs = d.head; if (d.solo == null) d.solo = "breathe";
        d.flowers = Math.clamp(d.flowers, 0, 2); d.bag = Math.clamp(d.bag, 0, 2); d.hair = Math.clamp(d.hair, 0, 2);
        if (d.things == null) d.things = new ArrayList<>(); d.things.removeIf(i -> i == null || i.name == null); while (d.things.size() > 16) d.things.removeLast(); for (Item i : d.things) { if (i.at == null) i.at = "ground"; i.off = Thing.three(i.off); i.rot = Thing.three(i.rot); if (!(i.size >= .1f && i.size <= 6)) i.size = 1; }
        if (!(d.scale >= .2f && d.scale <= 4)) d.scale = 1;
        d.pose = fix(d.pose); if (d.frames == null) d.frames = new ArrayList<>(); d.frames.replaceAll(AvatarData::fix); while (d.frames.size() > MAX_FRAMES) d.frames.removeLast();
        if (d.scene != null) { if (d.scene.name == null) d.scene = null; else { if (d.scene.partner == null) d.scene.partner = ""; if (!(d.scene.speed > 0)) d.scene.speed = 1; if (!(d.scene.other >= .2f && d.scene.other <= 4)) d.scene.other = 1; } }
        return d;
    }

    private static Frame fix(Frame f) { if (f == null) f = new Frame(); if (f.j == null) f.j = new TreeMap<>(); if (f.off == null || f.off.length != 3) f.off = new float[3]; if (!(f.sec >= .05f)) f.sec = .05f; return f; }
}
