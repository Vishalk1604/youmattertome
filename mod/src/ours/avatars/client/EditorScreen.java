package ours.avatars.client;

import com.mojang.blaze3d.Blaze3D;
import com.mojang.blaze3d.platform.InputConstants;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.BooleanSupplier;
import java.util.function.Consumer;
import java.util.function.Supplier;
import net.minecraft.client.Camera;
import net.minecraft.client.CameraType;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Util;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;
import org.joml.Quaternionf;
import org.joml.Vector3f;
import ours.avatars.AvatarData;
import ours.avatars.AvatarEntity;
import ours.avatars.Body;
import ours.avatars.rig.Joint;
import ours.avatars.rig.Pose;
import ours.avatars.rig.Poses;
import ours.avatars.rig.Rig;
import ours.avatars.rig.Scenes;
import ours.avatars.rig.Solo;
import ours.avatars.rig.Thing;

/** The posing screen: the world stays visible, joints are dragged on the avatar itself, everything else sits in the panel on the right. */
public final class EditorScreen extends Screen {
    private enum Tab { POSE("Pose"), PLACE("Place"), OUTFIT("Outfit"), COUPLE("Couple"), MOTION("Motion"); final String label; Tab(String l) { label = l; } }
    private enum Grab { NONE, CONTROL, JOINT, RING, ORBIT, PAN }
    private static final int W = 200, L = 104, ROW = 15;
    private static Tab tab = Tab.POSE; private static AvatarData.Frame clip;

    private final Map<UUID, Local> all = new LinkedHashMap<>(); private final Set<UUID> gone = new HashSet<>(); private final UUID first;
    private Local sel; private Joint joint = Joint.R_WRIST; private boolean both, hidden, alone; private int part, frame = -1, step = 1; private String poseName = "", note = ""; private long noteUntil;
    private final List<Ui.El> side = new ArrayList<>(), left = new ArrayList<>(); private int scroll, tall, py; private EditBox box; private boolean rebuild = true;
    private int vw = 640, vh = 360; private float k = 1; private double mx, my;
    // undo
    private final List<Map<UUID, Local.Shot>> undo = new ArrayList<>(), redo = new ArrayList<>(); private Map<UUID, Local.Shot> before;
    // dragging
    private Grab grab = Grab.NONE; private Ui.El held; private double gx, gy; private Vec3 grabAt, grabHit; private AvatarData.Frame grabPose; private Joint hoverJoint; private boolean hoverRing;
    // camera
    private ArmorStand eye; private CameraType cameraBefore; private double fx, fy, fz, panX, panY; private float yaw, pitch = 12, dist = 4; private long last; private final Body body = new Body();

    public EditorScreen(UUID first) { super(Component.literal("Avatars")); this.first = first; }

    Map<Joint, double[]> dotAt = Map.of(); double[] ringAt;

    // ---- life of the screen

    @Override protected void init() { rebuild = true; scan(); if (sel == null && first != null && all.containsKey(first)) select(all.get(first)); }
    @Override public boolean isPauseScreen() { return false; }
    @Override public void extractBackground(GuiGraphicsExtractor g, int a, int b, float c) { }

    @Override public void tick() {
        if (minecraft.level == null || minecraft.player == null) return;
        scan(); for (Local l : all.values()) if (l.dirty) l.send();
    }

    @Override public void removed() {
        for (Local l : all.values()) { l.still = l.unseen = false; if (l.dirty && minecraft.level != null) l.send(); }
        if (cameraBefore != null) { minecraft.options.setCameraType(cameraBefore); cameraBefore = null; if (minecraft.player != null) minecraft.setCameraEntity(minecraft.player); } OursClient.closed();
    }

    /** Finds the avatars around, and lets them show the editor's version. */
    private void scan() {
        if (minecraft == null || minecraft.level == null || minecraft.player == null) return; Set<UUID> seen = new HashSet<>();
        for (Entity e : minecraft.level.entitiesForRendering()) if (e instanceof AvatarEntity a && a.distanceToSqr(minecraft.player) < 110 * 110) {
            seen.add(a.getUUID()); if (gone.contains(a.getUUID())) { a.held = null; continue; }
            Local l = all.get(a.getUUID()); if (l == null) { l = new Local(a); all.put(l.id, l); rebuild = true; } a.held = l;
        }
        gone.retainAll(seen); if (sel == null && first != null && all.containsKey(first)) select(all.get(first));
    }

    private void select(Local l) {
        if (sel == l) return; sel = l; frame = -1; scroll = 0; rebuild = true; panX = panY = 0; if (l == null) { release(); return; }
        double[] f = focus(l); if (cameraBefore == null) {
            Vec3 e = minecraft.player.getEyePosition(); double dx = f[0] - e.x, dy = f[1] - e.y, dz = f[2] - e.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
            yaw = d > .5 ? (float) Math.toDegrees(Math.atan2(-dx, dz)) : minecraft.player.getYRot(); pitch = (float) Math.clamp(d > .5 ? -Math.toDegrees(Math.asin(dy / d)) : 10, -15, 40); dist = (float) Math.clamp(d, 2.6, 4.6); fx = f[0]; fy = f[1]; fz = f[2];
            cameraBefore = minecraft.options.getCameraType(); eye = new ArmorStand(minecraft.level, fx, fy, fz); look(0); minecraft.options.setCameraType(CameraType.THIRD_PERSON_BACK); minecraft.setCameraEntity(eye);
        }
    }
    private void release() { if (cameraBefore != null) { minecraft.options.setCameraType(cameraBefore); cameraBefore = null; minecraft.setCameraEntity(minecraft.player); } }

    private double now() { return minecraft.level.getGameTime() + (double) minecraft.getDeltaTracker().getGameTimeDeltaPartialTick(false); }
    private boolean still(Local l) { return l == sel && l.data.scene == null && (tab == Tab.POSE || tab == Tab.MOTION && frame >= 0 && !l.data.play); }
    private Body solve(Local l) { return body.update(l.data, l.x, l.y, l.z, l.yaw, now(), l.still); }
    private double[] focus(Local l) { if (l.data.scene != null) return new double[] { l.data.scene.x, l.data.scene.y + 1.0, l.data.scene.z }; Body b = solve(l); double[] p = b.world(new Vector3f(b.pose.off.x, 0, b.pose.off.z)); return new double[] { p[0], l.y + Math.max(.3, 1.0 * l.data.scale + b.pose.off.y / 24), p[2] }; }

    /** Moves the camera, which hangs behind an invisible helper that only this screen knows. */
    private void look(double dt) {
        if (cameraBefore == null || sel == null) return; double[] f = focus(sel); double s = grab == Grab.JOINT || grab == Grab.RING ? 0 : dt <= 0 ? 1 : 1 - Math.exp(-dt * 9);   // the view holds still while something is dragged
        fx += (f[0] - fx) * s; fy += (f[1] - fy) * s; fz += (f[2] - fz) * s;
        double t = Math.tan(Math.toRadians(minecraft.options.fov().get()) / 2) * 2 * dist / vh, right = hidden ? 0 : (W - L) / 2.0 * t, r = Math.toRadians(yaw), cx = -Math.cos(r), cz = -Math.sin(r), side = right - panX, up = panY, p = Math.toRadians(pitch);
        double ux = -Math.sin(r) * Math.sin(p), uy = Math.cos(p), uz = Math.cos(r) * Math.sin(p);
        eye.snapTo(fx + cx * side + ux * up, fy + uy * up - eye.getEyeHeight(), fz + cz * side + uz * up, yaw, pitch); eye.yHeadRot = eye.yHeadRotO = yaw; eye.getAttribute(Attributes.CAMERA_DISTANCE).setBaseValue(dist);
    }

    // ---- between the screen and the world

    private record View(Vec3 at, Vec3 f, Vec3 r, Vec3 u, double tx, double ty) { }
    private View view() {
        Camera c = minecraft.gameRenderer.mainCamera(); Vec3 at = c.position(), f = new Vec3(new Vector3f(c.forwardVector())), u = new Vec3(new Vector3f(c.upVector())), r = new Vec3(new Vector3f(c.leftVector())).scale(-1);
        Vec3 q = minecraft.gameRenderer.projectPointToScreen(at.add(f.scale(4)).add(r).add(u)); return new View(at, f, r, u, .25 / q.x, .25 / q.y);
    }
    private Vec3 ray(View v, double x, double y) { return v.f.add(v.r.scale((x / vw * 2 - 1) * v.tx)).add(v.u.scale((1 - y / vh * 2) * v.ty)); }
    /** Screen place of a world point, or null when it is behind the camera. */
    private double[] screen(View v, double wx, double wy, double wz) { Vec3 d = new Vec3(wx, wy, wz).subtract(v.at); double z = d.dot(v.f); return z < .05 ? null : new double[] { (d.dot(v.r) / z / v.tx * .5 + .5) * vw, (.5 - d.dot(v.u) / z / v.ty * .5) * vh, z }; }
    /** Where the mouse meets the plane through a point that faces the camera. */
    private Vec3 onPlane(View v, double x, double y, Vec3 p) { Vec3 d = ray(v, x, y); return v.at.add(d.scale(p.subtract(v.at).dot(v.f) / d.dot(v.f))); }
    private Vec3 onGround(View v, double x, double y, double h) { Vec3 d = ray(v, x, y); double t = (h - v.at.y) / d.y; return t > 0 && t < 60 ? v.at.add(d.scale(t)) : null; }

    private static Vector3f spot(Rig r, Joint j) {
        Vector3f p = switch (j) {
            case HEAD -> new Vector3f(0, 4, 0).rotate(r.head.r).add(r.head.p); case HIPS -> r.torso[0].p; case WAIST -> r.torso[4].p; case CHEST -> r.torso[9].p; case L_COLLAR -> r.lShoulder; case R_COLLAR -> r.rShoulder;
            case L_SHOULDER -> r.lArm[2].p; case R_SHOULDER -> r.rArm[2].p; case L_ELBOW -> r.lArm[6].p; case R_ELBOW -> r.rArm[6].p; case L_WRIST -> r.lArm[11].p; case R_WRIST -> r.rArm[11].p;
            case L_THIGH -> r.lLeg[2].p; case R_THIGH -> r.rLeg[2].p; case L_KNEE -> r.lLeg[6].p; case R_KNEE -> r.rLeg[6].p; case L_ANKLE -> r.lLeg[10].p; case R_ANKLE -> r.rLeg[10].p; };
        return new Vector3f(p).mul(r.scale);
    }
    private boolean dots() { return sel != null && tab == Tab.POSE && sel.data.scene == null && !hidden; }

    // ---- dragging a joint

    private void dragJoint(double x, double y, boolean shift) {
        View v = view(); Vec3 h = onPlane(v, x, y, grabAt); Vector3f d = new Vector3f((float) (h.x - grabHit.x), (float) (h.y - grabHit.y), (float) (h.z - grabHit.z)).mul(16).rotateY((float) Math.toRadians(sel.yaw));
        Pose p = grabPose.to(new Pose()); p.scale = sel.data.scale; Rig r = new Rig().solve(p); AvatarData.Frame f = grabPose.copy(); boolean l = joint.side > 0; Joint sh = l ? Joint.L_SHOULDER : Joint.R_SHOULDER, el = l ? Joint.L_ELBOW : Joint.R_ELBOW, th = l ? Joint.L_THIGH : Joint.R_THIGH, kn = l ? Joint.L_KNEE : Joint.R_KNEE, an = l ? Joint.L_ANKLE : Joint.R_ANKLE;
        switch (joint) {
            case L_WRIST, R_WRIST, L_ELBOW, R_ELBOW -> {
                boolean end = joint == Joint.L_WRIST || joint == Joint.R_WRIST; Vector3f hand = r.hand(l), root = new Vector3f(l ? r.lShoulder : r.rShoulder).mul(r.scale), mid = new Vector3f(hand).add(root).mul(.5f), pole = spot(r, el).sub(mid); if (!end) pole.add(d); if (pole.length() < .5f) pole.set(l ? .4f : -.4f, -.4f, -1).rotateY(p.yaw);
                r.reach(p, true, l, end ? hand.add(d) : hand, pole); keep(f, p, sh, el);
            }
            case L_ANKLE, R_ANKLE, L_KNEE, R_KNEE -> {
                boolean end = joint == an; Vector3f foot = spot(r, an), root = new Vector3f(l ? r.lHip : r.rHip).mul(r.scale), mid = new Vector3f(foot).add(root).mul(.5f), pole = spot(r, kn).sub(mid); if (!end) pole.add(d); if (pole.length() < .5f) pole.set(0, .1f, 1).rotate(r.hipRot);
                leg(p, r, l, end ? foot.add(d) : foot, pole); keep(f, p, th, kn, an);
            }
            case HIPS -> {
                Vector3f a = spot(r, Joint.L_ANKLE), b = spot(r, Joint.R_ANKLE), pa = spot(r, Joint.L_KNEE).sub(new Vector3f(a).add(new Vector3f(r.lHip).mul(r.scale)).mul(.5f)), pb = spot(r, Joint.R_KNEE).sub(new Vector3f(b).add(new Vector3f(r.rHip).mul(r.scale)).mul(.5f)); if (pa.length() < .5f) pa.set(0, .1f, 1).rotate(r.hipRot); if (pb.length() < .5f) pb.set(0, .1f, 1).rotate(r.hipRot);
                Quaternionf qa = new Quaternionf(r.lLeg[12].r), qb = new Quaternionf(r.rLeg[12].r); p.off.add(d); r.solve(p); Vector3f o = new Vector3f(p.off).rotateY(-p.yaw); f.off = new float[] { o.x, o.y, o.z };
                if (!shift) { leg(p, r, true, a, pa, qa); leg(p, r, false, b, pb, qb); keep(f, p, Joint.L_THIGH, Joint.L_KNEE, Joint.L_ANKLE, Joint.R_THIGH, Joint.R_KNEE, Joint.R_ANKLE); }
            }
            default -> {        // like turning a ball under the mouse
                Quaternionf parent = switch (joint) { case HEAD -> r.torso[12].r; case CHEST -> new Quaternionf(r.hipRot).mul(p.at(Joint.WAIST)); case WAIST -> r.hipRot; case L_COLLAR, R_COLLAR -> r.chestRot; case L_THIGH, R_THIGH -> r.hipRot; default -> new Quaternionf(r.chestRot).mul(p.at(l ? Joint.L_COLLAR : Joint.R_COLLAR)); };
                Vector3f up = new Vector3f((float) v.u.x, (float) v.u.y, (float) v.u.z).rotateY((float) Math.toRadians(sel.yaw)), right = new Vector3f((float) v.r.x, (float) v.r.y, (float) v.r.z).rotateY((float) Math.toRadians(sel.yaw)); float s = .014f, m = joint == Joint.L_THIGH || joint == Joint.R_THIGH || joint == Joint.L_SHOULDER || joint == Joint.R_SHOULDER ? -1 : 1;
                Quaternionf turn = new Quaternionf().rotationAxis((float) (x - gx) * s * m, up).mul(new Quaternionf().rotationAxis((float) (y - gy) * s * m, right)); if (m < 0) turn = new Quaternionf().rotationAxis((float) (x - gx) * s, new Vector3f(up).cross(right).negate()).mul(new Quaternionf().rotationAxis((float) (y - gy) * s, right));
                p.at(joint).set(new Quaternionf(parent).conjugate().mul(turn).mul(parent).mul(new Quaternionf(p.at(joint)))); keep(f, p, joint);
            }
        }
        f.off = new float[] { near(f.off[0]), near(f.off[1]), near(f.off[2]) }; sel.data.pose = f; sel.changed();
    }
    private static float near(float v) { return Math.round(v * 20) / 20f; }
    private static void leg(Pose p, Rig r, boolean l, Vector3f to, Vector3f pole) { leg(p, r, l, to, pole, new Quaternionf((l ? r.lLeg : r.rLeg)[12].r)); }
    private static void leg(Pose p, Rig r, boolean l, Vector3f to, Vector3f pole, Quaternionf foot) { r.reach(p, false, l, to, pole); Quaternionf shin = new Quaternionf(r.hipRot).mul(p.at(l ? Joint.L_THIGH : Joint.R_THIGH)).mul(p.at(l ? Joint.L_KNEE : Joint.R_KNEE)); p.at(l ? Joint.L_ANKLE : Joint.R_ANKLE).set(shin.conjugate().mul(foot)); }
    private void keep(AvatarData.Frame f, Pose p, Joint... js) { for (Joint j : js) { f.put(j, p.at(j)); if (both && j.side != 0) mirrorTo(f, j); } }
    private static void mirrorTo(AvatarData.Frame f, Joint j) { float[] a = f.get(j); f.put(j.mirror(), a[0], a[1], a[2]); }

    // ---- actions

    private void change(Runnable r) { before = shots(); r.run(); commit(); }
    private Map<UUID, Local.Shot> shots() { Map<UUID, Local.Shot> m = new LinkedHashMap<>(); for (Local l : all.values()) m.put(l.id, l.shot()); return m; }
    private void commit() { if (before != null && !before.equals(shots())) { undo.add(before); if (undo.size() > 100) undo.removeFirst(); redo.clear(); } before = null; }
    private void swap(List<Map<UUID, Local.Shot>> from, List<Map<UUID, Local.Shot>> to) {
        before = null; if (from.isEmpty()) return; to.add(shots()); Map<UUID, Local.Shot> m = from.removeLast(); for (Local l : new ArrayList<>(all.values())) if (!m.containsKey(l.id)) drop(l);
        for (Local.Shot s : m.values()) { Local l = all.get(s.id()); if (l == null) { gone.remove(s.id()); l = new Local(s.id(), new AvatarData(), 0, 0, 0, 0); all.put(l.id, l); } if (!l.shot().equals(s)) l.restore(s); } rebuild = true;
    }
    private void drop(Local l) { all.remove(l.id); gone.add(l.id); Local.delete(l.id); if (sel == l) select(null); rebuild = true; }
    private void say(String s) { note = s; noteUntil = Util.getMillis() + 4000; }

    private Vec3 place() {
        HitResult h = minecraft.player.pick(24, 1, false); if (h.getType() != HitResult.Type.MISS) return h.getLocation(); Vec3 f = minecraft.player.getLookAngle(); return new Vec3(minecraft.player.getX() + f.x * 3, minecraft.player.getY(), minecraft.player.getZ() + f.z * 3);
    }
    private Local add(boolean her, Vec3 at, float yaw) { AvatarData d = new AvatarData(); d.name = her ? "Her" : "Me"; d.head = d.top = d.legs = her ? "her.png" : "me.png"; d.scale = her ? .96f : 1; d.pose.from(Poses.make("Standing")); Local l = new Local(UUID.randomUUID(), d, at.x, at.y, at.z, yaw); all.put(l.id, l); l.changed(); return l; }
    private void addNew(int who) { change(() -> { Vec3 at = place(); float y = net.minecraft.util.Mth.wrapDegrees(minecraft.player.getYRot() + 180); if (who < 2) select(add(who == 1, at, y)); else { Local a = add(false, at, y), b = add(true, at, y); scene(a, b, "hands", at, y); select(a); } }); rebuild = true; }

    private Local partner(Local l) { if (l.data.scene != null && !l.data.scene.partner.isEmpty()) try { Local p = all.get(UUID.fromString(l.data.scene.partner)); if (p != null && p.data.scene != null) return p; } catch (IllegalArgumentException e) { return null; } return null; }
    private Local other(Local l) { Local p = partner(l), best = null; if (p != null) return p; for (Local o : all.values()) if (o != l && (best == null || far(o, l) < far(best, l))) best = o; return best; }
    private static double far(Local a, Local b) { return (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z); }

    private void scene(Local he, Local she, String name, Vec3 mid, float yaw) {
        long t = minecraft.level.getGameTime(); for (int i = 0; i < 2; i++) { Local l = i == 0 ? he : she, o = i == 0 ? she : he; AvatarData.Scene s = l.data.scene == null ? new AvatarData.Scene() : l.data.scene; s.name = name; s.role = i; s.partner = o.id.toString(); s.other = o.data.scale; s.x = mid.x; s.y = mid.y; s.z = mid.z; s.yaw = yaw; l.data.scene = s; l.data.start = t; }
        settle(he); settle(she);
    }
    /** The entity itself stands where the scene begins. */
    private void settle(Local l) { Body b = new Body().update(l.data, l.x, l.y, l.z, l.yaw, l.data.start, false); double[] p = b.world(new Vector3f(b.pose.off.x, 0, b.pose.off.z)); l.x = p[0]; l.y = b.y; l.z = p[2]; l.yaw = net.minecraft.util.Mth.wrapDegrees((float) -Math.toDegrees(b.yaw + b.pose.yaw)); l.changed(); }
    private void pair(Local l, Consumer<AvatarData.Scene> c) { Local p = partner(l); c.accept(l.data.scene); settle(l); if (p != null) { c.accept(p.data.scene); settle(p); } }

    private void startScene(String name) {
        Local o = other(sel); if (o == null) { say("Add the other one first"); return; }
        change(() -> { AvatarData.Scene s = sel.data.scene; if (s != null && partner(sel) == o) { boolean he = s.role == 0; scene(he ? sel : o, he ? o : sel, name, new Vec3(s.x, s.y, s.z), s.yaw); return; }
            boolean her = sel.data.head.toLowerCase().contains("her"); Local a = her ? o : sel, b = her ? sel : o; leave(o); leave(sel); scene(a, b, name, new Vec3(sel.x, sel.y, sel.z), sel.yaw); }); rebuild = true;
    }
    private void leave(Local l) { Local p = partner(l); l.data.scene = null; l.changed(); if (p != null) { p.data.scene = null; p.changed(); } }
    /** Turns this very moment of a scene into ordinary poses that can be changed joint by joint. */
    private void freeze(Local l) {
        Local p = partner(l); double t = now(); Body a = new Body().update(l.data, l.x, l.y, l.z, l.yaw, t, false), b = p == null ? null : new Body().update(p.data, p.x, p.y, p.z, p.yaw, t, false); freeze(l, a); if (p != null) freeze(p, b); rebuild = true; tab = Tab.POSE;
    }
    private void freeze(Local l, Body b) { double[] w = b.world(new Vector3f(b.pose.off.x, 0, b.pose.off.z)); l.x = w[0]; l.y = b.y; l.z = w[2]; l.yaw = net.minecraft.util.Mth.wrapDegrees((float) -Math.toDegrees(b.yaw + b.pose.yaw)); l.data.pose.from(b.pose); l.data.pose.off = new float[] { 0, near(b.pose.off.y), 0 }; l.data.scene = null; l.data.play = false; l.data.solo = "breathe"; l.changed(); }

    private void nudge(double dx, double dy, double dz) { if (sel.data.scene != null) pair(sel, s -> { s.x += dx; s.y += dy; s.z += dz; }); else { sel.x += dx; sel.y += dy; sel.z += dz; sel.changed(); } }
    private void moveTo(double x, double y, double z) { double[] c = centre(); nudge(x - c[0], y - c[1], z - c[2]); }
    private double[] centre() { AvatarData.Scene s = sel.data.scene; return s != null ? new double[] { s.x, s.y, s.z } : new double[] { sel.x, sel.y, sel.z }; }
    private float facing() { return sel.data.scene != null ? sel.data.scene.yaw : sel.yaw; }
    private void face(float y) { float w = net.minecraft.util.Mth.wrapDegrees(y); if (sel.data.scene != null) pair(sel, s -> s.yaw = w); else { sel.yaw = w; sel.changed(); } }
    private void ground() {
        double[] c = centre(); Vec3 a = new Vec3(c[0], c[1] + 1.2, c[2]); HitResult h = minecraft.level.clip(new net.minecraft.world.level.ClipContext(a, a.add(0, -40, 0), net.minecraft.world.level.ClipContext.Block.COLLIDER, net.minecraft.world.level.ClipContext.Fluid.NONE, minecraft.player)); if (h.getType() != HitResult.Type.MISS) moveTo(c[0], h.getLocation().y, c[2]);
    }

    // ---- the panels

    private Ui.Button button(Supplier<String> s, BooleanSupplier on, Runnable r) { return new Ui.Button(s, on, r); }
    private Ui.Button button(String s, Runnable r) { return new Ui.Button(() -> s, () -> false, r); }
    private void row(Ui.El... e) { int n = e.length, x0 = vw - W + 6, w = W - 14, each = (w - (n - 1) * 3) / n; for (int i = 0; i < n; i++) if (e[i] != null) { e[i].at(x0 + i * (each + 3), py, i == n - 1 ? w - i * (each + 3) : each, ROW); side.add(e[i]); } py += ROW + 3; }
    private void title(String s) { py += 4; Ui.El t = new Ui.Text(() -> s, Ui.GOLD).at(vw - W + 6, py, W - 14, 10); side.add(t); py += 13; }
    private void words(String s) { for (var line : font.getSplitter().splitLines(s, W - 16, net.minecraft.network.chat.Style.EMPTY)) { String t = line.getString(); side.add(new Ui.Text(() -> t, Ui.DIM).at(vw - W + 6, py, W - 14, 9)); py += 10; } py += 3; }
    private void grid(int cols, List<Ui.El> l) { for (int i = 0; i < l.size(); i += cols) { Ui.El[] r = new Ui.El[cols]; for (int c = 0; c < cols && i + c < l.size(); c++) r[c] = l.get(i + c); row(r); } }
    private void write(String hint, String value, int max, Consumer<String> to) { box = new EditBox(font, vw - W + 6, py, W - 14, ROW, Component.literal(hint)); box.setMaxLength(max); box.setValue(value); box.setResponder(to); boxY = py; py += ROW + 3; }
    private int boxY;

    private void build() {
        rebuild = false; side.clear(); left.clear(); String typed = box != null && box.isFocused() ? box.getValue() : null; box = null; int y = 20;
        for (Local l : all.values()) { left.add(button(() -> l.data.name, () -> l == sel, () -> select(l)).at(6, y, L - 12, ROW)); y += ROW + 2; } y += 4;
        left.add(button("+ Me", () -> addNew(0)).tip("Adds you where your crosshair pointed").at(6, y, (L - 15) / 2, ROW)); left.add(button("+ Her", () -> addNew(1)).tip("Adds her where your crosshair pointed").at(9 + (L - 15) / 2, y, (L - 15) / 2, ROW)); y += ROW + 2;
        left.add(button("+ Both of us", () -> addNew(2)).tip("Adds you both, holding hands").at(6, y, L - 12, ROW)); y += ROW + 6;
        Ui.Button dup = button("Copy avatar", () -> change(() -> { Local n = new Local(UUID.randomUUID(), AvatarData.read(sel.data.write()), sel.x + 1, sel.y, sel.z, sel.yaw); n.data.scene = null; all.put(n.id, n); n.changed(); select(n); })), del = button("Remove avatar", () -> change(() -> { Local l = sel; leave(l); drop(l); })); dup.usable = del.usable = () -> sel != null;
        left.add(dup.at(6, y, L - 12, ROW)); y += ROW + 2; left.add(del.tip("Undo brings it back").at(6, y, L - 12, ROW));
        Ui.Button u = button("Undo", () -> swap(undo, redo)), r = button("Redo", () -> swap(redo, undo)); u.usable = () -> !undo.isEmpty(); r.usable = () -> !redo.isEmpty(); int b = vh - 2 * ROW - 8, half = (L - 15) / 2;
        left.add(u.tip("Ctrl+Z").at(6, b, half, ROW)); left.add(r.tip("Ctrl+Y").at(9 + half, b, half, ROW)); left.add(button("Done", this::onClose).at(6, b + ROW + 3, L - 12, ROW));
        py = 26; if (sel == null) { title(all.isEmpty() ? "Nobody here yet" : "Pick someone on the left"); words("Look at the spot where you want to stand, press J, then add yourself, her, or both of you."); tall = py; return; }
        switch (tab) { case POSE -> pose(); case PLACE -> placeTab(); case OUTFIT -> outfit(); case COUPLE -> couple(); case MOTION -> motion(); }
        tall = py; if (typed != null && box != null) box.setFocused(true); scroll = Math.clamp(scroll, 0, Math.max(0, tall - vh + 6));
    }

    private void inScene() { words("They are together in: " + Scenes.NAMES.getOrDefault(sel.data.scene.name, sel.data.scene.name) + "."); row(button("Keep this moment as a pose", () -> change(() -> freeze(sel))).tip("Stops here, so you can move every joint by hand")); row(button("Leave the scene", () -> { change(() -> leave(sel)); rebuild = true; })); }

    private Ui.El pick(Joint j, String s) { return button(() -> s, () -> joint == j || both && joint.mirror() == j, () -> { joint = j; }); }
    private static double[] range(Joint j, int axis) {
        return switch (j) { case HEAD -> new double[] { -80, 80 }; case WAIST, CHEST -> new double[] { -70, 70 }; case L_COLLAR, R_COLLAR -> new double[] { -45, 45 }; case L_ANKLE, R_ANKLE -> new double[] { -80, 80 }; case L_WRIST, R_WRIST -> new double[] { -95, 95 }; case L_ELBOW, R_ELBOW, L_KNEE, R_KNEE -> axis == 0 ? new double[] { 0, 155 } : new double[] { -95, 95 }; default -> new double[] { -180, 180 }; };
    }
    private void pose() {
        if (sel.data.scene != null) { inScene(); return; }
        words("Drag the dots on the avatar. Or pick a joint here:");
        row(pick(Joint.R_COLLAR, "R collar"), pick(Joint.HEAD, "Head"), pick(Joint.L_COLLAR, "L collar")); row(pick(Joint.R_SHOULDER, "R arm"), pick(Joint.CHEST, "Chest"), pick(Joint.L_SHOULDER, "L arm")); row(pick(Joint.R_ELBOW, "R elbow"), pick(Joint.WAIST, "Waist"), pick(Joint.L_ELBOW, "L elbow")); row(pick(Joint.R_WRIST, "R hand"), pick(Joint.HIPS, "Hips"), pick(Joint.L_WRIST, "L hand"));
        row(pick(Joint.R_THIGH, "R leg"), null, pick(Joint.L_THIGH, "L leg")); row(pick(Joint.R_KNEE, "R knee"), null, pick(Joint.L_KNEE, "L knee")); row(pick(Joint.R_ANKLE, "R foot"), null, pick(Joint.L_ANKLE, "L foot"));
        py += 2; row(new Ui.Angle(this, "Bend", 0)); row(new Ui.Angle(this, "Turn", 1)); row(new Ui.Angle(this, "Tilt", 2));
        row(button(() -> both ? "Both sides: on" : "Both sides: off", () -> both, () -> both = !both).tip("Moves the left and right side together"), button("Reset joint", () -> change(() -> { sel.data.pose.j.remove(joint.name()); if (both) sel.data.pose.j.remove(joint.mirror().name()); sel.changed(); })));
        row(button(() -> alone ? "Only this one is shown" : "Hide the others", () -> alone, () -> alone = !alone).tip("Only while you work on this page"));
        row(button("Flip left/right", () -> change(this::flip)), button("Reset all", () -> change(() -> { sel.data.pose.j.clear(); sel.data.pose.off = new float[3]; sel.changed(); })));
        Ui.Button paste = button("Paste pose", () -> change(() -> { sel.data.pose = clip.copy(); sel.changed(); })); paste.usable = () -> clip != null; row(button("Copy pose", () -> { clip = sel.data.pose.copy(); say("Pose copied"); }), paste);
        title("Ready-made poses"); List<Ui.El> l = new ArrayList<>(); for (String n : Poses.names()) l.add(button(n, () -> change(() -> { sel.data.pose.from(Poses.make(n)); sel.changed(); }))); grid(2, l);
        title("My poses"); write("Name", poseName, 40, s -> poseName = s); row(button("Save this pose", () -> { String n = poseName.isBlank() ? "Pose " + (Library.poses().size() + 1) : poseName.strip(); Library.put(n, sel.data.pose); poseName = ""; say("Saved: " + n); rebuild = true; }));
        List<Ui.El> m = new ArrayList<>(); for (String n : Library.poses().keySet()) { Ui.Button b = button(n, () -> change(() -> { sel.data.pose = Library.poses().get(n).copy(); sel.changed(); })); b.right = () -> { Library.remove(n); say("Deleted: " + n); rebuild = true; }; m.add(b.tip("Right-click deletes it")); } grid(2, m);
    }
    private void flip() {
        AvatarData.Frame a = sel.data.pose, f = a.copy(); for (Joint j : Joint.ALL) { float[] q = a.get(j); if (j.side == 0) f.put(j, q[0], -q[1], -q[2]); else f.put(j.mirror(), q[0], q[1], q[2]); } f.off[0] = -f.off[0]; sel.data.pose = f; sel.changed();
    }
    Joint joint() { return joint; }
    double[] limits(int axis) { return range(joint, axis); }
    double angleOf(int axis) { return sel == null ? 0 : sel.data.pose.get(joint)[axis]; }
    void setAngle(int axis, double v) { float[] a = sel.data.pose.get(joint).clone(); a[axis] = (float) v; sel.data.pose.put(joint, a[0], a[1], a[2]); if (both && joint.side != 0) mirrorTo(sel.data.pose, joint); sel.changed(); }

    private void placeTab() {
        boolean s = sel.data.scene != null; words(s ? "Drag the gold ring to move you both." : "Drag the gold ring at the feet to move around.");
        row(new Ui.Slider("Facing", "°", -180, 180, 0, 1, this::facing, v -> face((float) v))); row(new Ui.Slider("Size", "x", .5, 2, 1, .01, () -> sel.data.scale, v -> { sel.data.scale = (float) v; Local p = partner(sel); if (p != null) { p.data.scene.other = (float) v; settle(p); settle(sel); } sel.changed(); }));
        if (!s) row(new Ui.Slider("Body height", " px", -12, 24, 0, .25, () -> sel.data.pose.off[1], v -> { sel.data.pose.off[1] = (float) v; sel.changed(); }).tip("Lower to sit or kneel, higher to jump"));
        title("Small steps"); String[] n = { "1/16", "1/4", "1/2", "1" }; row(button(() -> "Step: " + n[step] + " block", () -> false, () -> step = (step + 1) % 4)); String[] d = { "West", "East", "North", "South", "Down", "Up" }; List<Ui.El> l = new ArrayList<>();
        for (int i = 0; i < 6; i++) { int a = i; l.add(button(d[i], () -> change(() -> { double v = new double[] { .0625, .25, .5, 1 }[step] * (a % 2 == 0 ? -1 : 1); nudge(a < 2 ? v : 0, a > 3 ? v : 0, a == 2 || a == 3 ? v : 0); }))); } grid(2, l);
        title("Quick"); row(button("To the ground", () -> change(this::ground)), button("Middle of block", () -> change(() -> { double[] c = centre(); moveTo(Math.floor(c[0]) + .5, c[1], Math.floor(c[2]) + .5); }))); row(button("Bring to me", () -> change(() -> { var p = minecraft.player; moveTo(p.getX(), p.getY(), p.getZ()); })), button("Look at me", () -> change(() -> { double[] c = centre(); face((float) Math.toDegrees(Math.atan2(-(minecraft.player.getX() - c[0]), minecraft.player.getZ() - c[2]))); })));
        row(button("Look where I look", () -> change(() -> face(minecraft.player.getYRot()))));
    }

    private void outfit() {
        title("Name"); write("Name", sel.data.name, 40, s -> { sel.data.name = s; sel.changed(); }); title("Outfit"); words("Choose what to change, then click a skin. Keep the head and change only the clothes, for example."); String[] n = { "All", "Head", "Top", "Legs" }; Ui.El[] b = new Ui.El[4]; for (int i = 0; i < 4; i++) { int a = i; b[i] = button(() -> n[a], () -> part == a, () -> part = a); } row(b); py += 2;
        int i = 0, x0 = vw - W + 6, w = (W - 14 - 9) / 4, h = 80; for (String f : Skins.files()) { side.add(new Ui.Tile(f, () -> switch (part) { case 1 -> f.equals(sel.data.head); case 2 -> f.equals(sel.data.top); case 3 -> f.equals(sel.data.legs); default -> f.equals(sel.data.head) && f.equals(sel.data.top) && f.equals(sel.data.legs); }, this::wear).at(x0 + i % 4 * (w + 3), py + i / 4 * (h + 3), w, h)); i++; } py += (i + 3) / 4 * (h + 3) + 3;
        title("Extras"); String[] hand = { "no", "left hand", "right hand" }, arm = { "no", "left", "right" }, locks = { "flat", "long", "curls" };
        row(button(() -> "Sunflowers: " + hand[sel.data.flowers], () -> sel.data.flowers > 0, () -> change(() -> { sel.data.flowers = (sel.data.flowers + 1) % 3; sel.changed(); })).tip("Click again for the other hand"));
        row(button(() -> "Shoulder bag: " + arm[sel.data.bag], () -> sel.data.bag > 0, () -> change(() -> { sel.data.bag = (sel.data.bag + 1) % 3; sel.changed(); })).tip("Click again for the other shoulder"));
        row(button(() -> "Long skirt", () -> sel.data.skirt, () -> change(() -> { sel.data.skirt = !sel.data.skirt; sel.changed(); })).tip("In the colours of the legs"), button(() -> "Hair: " + locks[sel.data.hair], () -> sel.data.hair > 0, () -> change(() -> { sel.data.hair = (sel.data.hair + 1) % 3; sel.changed(); })).tip("Hair that stands out from the head"));
        things();
        words("New outfits: drop skin files (.png) onto this window, or put them in the folder."); row(button("Open the folder", () -> Blaze3D.openPath(Skins.DIR)), button("Look again", () -> { Skins.reload(); rebuild = true; }));
    }
    private String thing;       // the object whose place the sliders change
    private AvatarData.Item item(String n) { if (sel != null) for (AvatarData.Item i : sel.data.things) if (i.name.equals(n)) return i; return null; }
    private Ui.Slider move(String label, String unit, double min, double max, double rest, double step, java.util.function.ToDoubleFunction<AvatarData.Item> get, java.util.function.ObjDoubleConsumer<AvatarData.Item> set) {
        String n = thing; return new Ui.Slider(label, unit, min, max, rest, step, () -> { AvatarData.Item i = item(n); return i == null ? rest : get.applyAsDouble(i); }, v -> { AvatarData.Item i = item(n); if (i != null) { set.accept(i, v); sel.changed(); } });
    }
    private void things() {
        title("Things"); words("Objects around " + sel.data.name + ". Click one to add it or to move it."); List<Ui.El> l = new ArrayList<>();
        for (String n : Things.NAMES) l.add(button(() -> Character.toUpperCase(n.charAt(0)) + n.substring(1), () -> item(n) != null, () -> { if (item(n) == null) change(() -> { sel.data.things.add(Things.fresh(n)); sel.changed(); }); thing = n; rebuild = true; })); grid(2, l);
        if (thing == null || item(thing) == null) return; String n = thing;
        row(button(() -> "At: " + (item(n) == null ? "" : item(n).at), () -> false, () -> change(() -> { AvatarData.Item i = item(n); if (i == null) return; int k = 0; while (k < Thing.PLACES.length && !Thing.PLACES[k].equals(i.at)) k++; i.at = Thing.PLACES[(k + 1) % Thing.PLACES.length]; sel.changed(); })).tip("It follows this part of the body"), button("Remove the " + n, () -> { change(() -> { sel.data.things.removeIf(i -> i.name.equals(n)); sel.changed(); }); rebuild = true; }));
        row(move("To the left", " px", -40, 40, 0, .25, i -> i.off[0], (i, v) -> i.off[0] = (float) v)); row(move("Up", " px", -20, 40, 0, .25, i -> i.off[1], (i, v) -> i.off[1] = (float) v)); row(move("Forward", " px", -40, 40, 0, .25, i -> i.off[2], (i, v) -> i.off[2] = (float) v));
        row(move("Turn around", "°", -180, 180, 0, 1, i -> i.rot[0], (i, v) -> i.rot[0] = (float) v)); row(move("Lean forward", "°", -180, 180, 0, 1, i -> i.rot[1], (i, v) -> i.rot[1] = (float) v)); row(move("Lean sideways", "°", -180, 180, 0, 1, i -> i.rot[2], (i, v) -> i.rot[2] = (float) v)); row(move("Size", "x", .3, 3, 1, .01, i -> i.size, (i, v) -> i.size = (float) v));
    }
    private void wear(String f) { change(() -> { AvatarData d = sel.data; if (part < 2) d.head = f; if (part == 0 || part == 2) d.top = f; if (part == 0 || part == 3) d.legs = f; sel.changed(); }); }

    private void couple() {
        Local o = other(sel); if (o == null) { words("This needs two avatars. Add the other one on the left."); return; }
        words(sel.data.name + " and " + o.data.name + ":"); List<Ui.El> l = new ArrayList<>(); for (var e : Scenes.NAMES.entrySet()) l.add(button(e::getValue, () -> sel.data.scene != null && sel.data.scene.name.equals(e.getKey()), () -> startScene(e.getKey()))); grid(1, l); if (sel.data.scene == null) return;
        title("Together"); row(new Ui.Slider("Facing", "°", -180, 180, 0, 1, this::facing, v -> face((float) v))); row(new Ui.Slider("Speed", "x", .25, 2, 1, .05, () -> sel.data.scene.speed, v -> pair(sel, s -> s.speed = (float) v)));
        row(button("From the start", () -> change(() -> { long t = minecraft.level.getGameTime(); Local p = partner(sel); sel.data.start = t; sel.changed(); if (p != null) { p.data.start = t; p.changed(); } })), button("Swap places", () -> change(() -> pair(sel, s -> s.role = 1 - s.role)))); inScene();
    }

    private void motion() {
        if (sel.data.scene != null) { inScene(); return; }
        title("Small movement"); List<Ui.El> l = new ArrayList<>(); for (var e : Solo.NAMES.entrySet()) l.add(button(e::getValue, () -> sel.data.solo.equals(e.getKey()), () -> change(() -> { sel.data.solo = e.getKey(); sel.changed(); }))); grid(2, l);
        title("My own animation"); words("Pose, add a frame, pose again, add the next one. The avatar moves softly from one to the other."); List<AvatarData.Frame> fs = sel.data.frames; Ui.Button add = button("+ Add this pose as a frame", () -> { change(() -> { AvatarData.Frame f = sel.data.pose.copy(); f.sec = 1; int at = frame < 0 ? fs.size() : frame + 1; fs.add(at, f); frame = at; sel.data.play = false; sel.changed(); }); rebuild = true; }); add.usable = () -> fs.size() < AvatarData.MAX_FRAMES; row(add);
        l = new ArrayList<>(); for (int i = 0; i < fs.size(); i++) { int a = i; l.add(button(() -> String.valueOf(a + 1), () -> frame == a, () -> { frame = a; change(() -> { sel.data.pose = fs.get(a).copy(); sel.data.play = false; sel.changed(); }); rebuild = true; }).tip("Shows frame " + (a + 1))); } grid(6, l);
        if (frame >= 0 && frame < fs.size()) {
            int a = frame; row(new Ui.Slider("Time to the next", " s", .1, 6, 1, .05, () -> a < fs.size() ? fs.get(a).sec : 1, v -> { if (a < fs.size()) { fs.get(a).sec = (float) v; sel.changed(); } }));
            row(button("Save pose in it", () -> change(() -> { float s = fs.get(a).sec; fs.set(a, sel.data.pose.copy()); fs.get(a).sec = s; sel.changed(); say("Frame " + (a + 1) + " updated"); })).tip("Change the pose on the Pose page first"), button("Delete frame", () -> { change(() -> { fs.remove(a); frame = Math.min(a, fs.size() - 1); sel.changed(); }); rebuild = true; }));
            row(button("Earlier", () -> moveFrame(-1)), button("Later", () -> moveFrame(1)));
        }
        if (fs.size() > 1) { row(button(() -> sel.data.play ? "Stop" : "Play", () -> sel.data.play, () -> change(() -> { sel.data.play = !sel.data.play; sel.data.start = minecraft.level.getGameTime(); sel.changed(); })), button(() -> sel.data.back ? "There and back" : "Round and round", () -> sel.data.back, () -> change(() -> { sel.data.back = !sel.data.back; sel.changed(); }))); row(button("Start everyone at once", () -> change(() -> { long t = minecraft.level.getGameTime(); for (Local o : all.values()) if (o.data.scene == null && o.data.frames.size() > 1) { o.data.play = true; o.data.start = t; o.changed(); } })).tip("So that two animations fit together")); }
    }
    private void moveFrame(int d) { change(() -> { List<AvatarData.Frame> f = sel.data.frames; int to = frame + d; if (to < 0 || to >= f.size()) return; AvatarData.Frame x = f.remove(frame); f.add(to, x); frame = to; sel.changed(); }); }

    // ---- drawing

    @Override public void extractRenderState(GuiGraphicsExtractor g, int rmx, int rmy, float partial) {
        if (minecraft.level == null || minecraft.player == null) return; var win = minecraft.getWindow(); int gui = Math.max(1, win.getGuiScale()), own = Math.max(1, Math.min(win.getHeight() / 350, win.getWidth() / 560)); k = gui / (float) own; int w = (int) Math.ceil(win.getWidth() / (double) own), h = (int) Math.ceil(win.getHeight() / (double) own); if (w != vw || h != vh) { vw = w; vh = h; rebuild = true; }
        mx = rmx * k; my = rmy * k; long n = System.nanoTime(); double dt = last == 0 ? 0 : Math.min(.1, (n - last) / 1e9); last = n; for (Local l : all.values()) { l.still = still(l); l.unseen = alone && sel != null && l != sel && dots(); } look(dt); if (rebuild) build();
        g.pose().pushMatrix(); g.pose().scale(1 / k, 1 / k); String tip = null;
        if (hidden) g.text(font, "H shows the panels again", 6, vh - 14, 0x90FFFFFF, true);
        else {
            world(g); int x0 = vw - W; g.fill(x0, 0, vw, vh, Ui.PANEL); g.fill(x0, 0, x0 + 1, vh, Ui.EDGE); g.fill(0, 0, L, vh, Ui.PANEL); g.fill(L - 1, 0, L, vh, Ui.EDGE); g.centeredText(font, "You two", L / 2, 7, Ui.GOLD);
            boolean in = mx > x0 && my > 22; for (Ui.El e : left) { boolean o = e.in(mx, my); e.draw(g, font, o); if (o && e.tip != null) tip = e.tip; }
            int tw = (W - 8) / 5; for (Tab t : Tab.values()) { int tx = x0 + 5 + t.ordinal() * tw; boolean o = my < 20 && mx >= tx && mx < tx + tw - 1; g.fill(tx, 4, tx + tw - 1, 19, t == tab ? Ui.ON : o ? Ui.HOVER : Ui.BTN); g.centeredText(font, t.label, tx + (tw - 1) / 2, 8, t == tab ? 0xFFFFFFFF : Ui.TEXT); }
            g.enableScissor(x0 + 1, 22, vw, vh); g.pose().pushMatrix(); g.pose().translate(0, -scroll); for (Ui.El e : side) if (e.y + e.h > scroll && e.y < scroll + vh) { boolean o = in && held == null && e.in(mx, my + scroll) || held == e; e.draw(g, font, o); if (o && e.tip != null && held == null) tip = e.tip; }
            if (box != null) { box.setY(boxY); box.extractRenderState(g, (int) mx, (int) my + scroll, partial); } g.pose().popMatrix(); if (tall > vh) { int len = Math.max(20, (vh - 22) * (vh - 22) / tall), at = 22 + (int) ((vh - 22 - len) * (scroll / (double) Math.max(1, tall - vh + 6))); g.fill(vw - 4, at, vw - 2, at + len, Ui.EDGE); } g.disableScissor();
            String help = sel == null ? "" : "Right-drag: look around   Wheel: closer   H: hide panels"; if (Util.getMillis() < noteUntil) help = note; int mid = L + (vw - W - L) / 2; if (!help.isEmpty()) { int hw = Math.min(font.width(help), vw - W - L - 12); g.fill(mid - hw / 2 - 4, vh - 16, mid + hw / 2 + 4, vh - 3, 0x90100C14); g.centeredText(font, Ui.fit(font, help, hw + 2), mid, vh - 13, Util.getMillis() < noteUntil ? Ui.GOLD : Ui.TEXT); }
        }
        g.pose().popMatrix(); if (tip != null) g.setTooltipForNextFrame(font, Component.literal(tip), rmx, rmy);
    }

    /** The dots and the ring, drawn over the world. */
    private void world(GuiGraphicsExtractor g) {
        hoverJoint = null; hoverRing = false; if (sel == null) return; View v = view(); boolean free = grab == Grab.NONE && mx > L && mx < vw - W;
        if (tab == Tab.PLACE || tab == Tab.COUPLE) {
            double[] c = centre(); double r = sel.data.scene != null ? .95 : .55; double best = 1e9; for (int i = 0; i < 48; i++) { double a = i * Math.PI / 24; double[] p = screen(v, c[0] + Math.cos(a) * r, c[1] + .03, c[2] + Math.sin(a) * r); if (p == null) continue; best = Math.min(best, Math.hypot(p[0] - mx, p[1] - my)); }
            ringAt = screen(v, c[0] + r, c[1] + .03, c[2]); hoverRing = free && best < 9; int col = hoverRing || grab == Grab.RING ? 0xFFFFFFFF : Ui.GOLD; for (int i = 0; i < 96; i++) { double a = i * Math.PI / 48; double[] p = screen(v, c[0] + Math.cos(a) * r, c[1] + .03, c[2] + Math.sin(a) * r); if (p != null) { int x = (int) p[0], y = (int) p[1]; g.fill(x - 1, y - 1, x + 1, y + 1, col); } }
            double f = Math.toRadians(facing()); for (int i = 0; i < 7; i++) { double q = r + .08 + i * .05; double[] p = screen(v, c[0] - Math.sin(f) * q, c[1] + .03, c[2] + Math.cos(f) * q); if (p != null) { int s = i > 3 ? 7 - i : 1; g.fill((int) p[0] - s, (int) p[1] - s, (int) p[0] + s, (int) p[1] + s, col); } }
        }
        if (!dots()) return; Body b = solve(sel); Map<Joint, double[]> at = new HashMap<>(); dotAt = at; double best = 8;
        for (Joint j : Joint.ALL) { if (j == Joint.L_COLLAR || j == Joint.R_COLLAR) continue; double[] w = b.world(spot(b.rig, j)), p = screen(v, w[0], w[1], w[2]); if (p == null) continue; at.put(j, p); double d = Math.hypot(p[0] - mx, p[1] - my) + p[2] * .3; if (free && d < best + p[2] * .3 && (hoverJoint == null || d < Math.hypot(at.get(hoverJoint)[0] - mx, at.get(hoverJoint)[1] - my) + at.get(hoverJoint)[2] * .3)) hoverJoint = j; }
        at.forEach((j, p) -> { boolean s = j == joint || both && j.mirror() == joint, o = j == hoverJoint; int r = s || o ? 4 : 3, x = (int) Math.round(p[0]), y = (int) Math.round(p[1]); g.fill(x - r, y - r, x + r, y + r, 0xD0201826); g.fill(x - r + 1, y - r + 1, x + r - 1, y + r - 1, o ? 0xFFFFFFFF : s ? Ui.GOLD : j.side > 0 ? 0xFF9CC7E8 : j.side < 0 ? Ui.ROSE : 0xFFD8D0E4); });
        Joint n = grab == Grab.JOINT ? joint : hoverJoint; if (n != null && at.containsKey(n)) { double[] p = at.get(n); int x = (int) p[0] + 8, y = (int) p[1] - 4; g.fill(x - 2, y - 2, x + font.width(n.label) + 2, y + 10, 0xC0201826); g.text(font, n.label, x, y, Ui.TEXT, true); }
    }

    // ---- mouse and keys

    @Override public boolean mouseClicked(MouseButtonEvent e, boolean twice) {
        double x = e.x() * k, y = e.y() * k; int b = e.button() == InputConstants.MOUSE_BUTTON_LEFT ? 0 : e.button() == InputConstants.MOUSE_BUTTON_RIGHT ? 1 : 2; before = shots(); gx = x; gy = y; if (box != null) box.setFocused(false);
        if (!hidden) {
            if (x >= vw - W) {
                if (y < 21) { int i = (int) ((x - (vw - W + 5)) / ((W - 8) / 5)); if (i >= 0 && i < 5) { tab = Tab.values()[i]; scroll = 0; rebuild = true; } return true; }
                if (box != null && y + scroll >= boxY && y + scroll < boxY + ROW) { box.setFocused(true); box.mouseClicked(new MouseButtonEvent(x, y + scroll, e.buttonInfo()), twice); return true; }
                for (Ui.El q : List.copyOf(side)) if (q.in(x, y + scroll) && q.press(x, y + scroll, b, twice)) { grab = Grab.CONTROL; held = b == 0 && !twice ? q : null; return true; } return true;
            }
            if (x < L) { for (Ui.El q : List.copyOf(left)) if (q.in(x, y) && q.press(x, y, b, twice)) return true; return true; }
        }
        if (sel == null) return true; if (b == 1) grab = Grab.ORBIT; else if (b == 2) grab = Grab.PAN;
        else if (b == 0 && dots() && hoverJoint != null) { joint = hoverJoint; Body s = solve(sel); double[] w = s.world(spot(s.rig, joint)); grabAt = new Vec3(w[0], w[1], w[2]); grabHit = onPlane(view(), x, y, grabAt); grabPose = sel.data.pose.copy(); grab = Grab.JOINT; }
        else if (b == 0 && hoverRing) { double[] c = centre(); grabAt = new Vec3(c[0], c[1], c[2]); grabHit = onGround(view(), x, y, c[1]); if (grabHit != null) grab = Grab.RING; }
        else if (b == 0) grab = Grab.ORBIT; return true;
    }

    @Override public boolean mouseDragged(MouseButtonEvent e, double dx, double dy) {
        double x = e.x() * k, y = e.y() * k; dx *= k; dy *= k; boolean shift = e.hasShiftDown();
        switch (grab) {
            case CONTROL -> { if (held != null) held.drag(x); } case ORBIT -> { yaw += (float) dx * .5f; pitch = Math.clamp(pitch + (float) dy * .4f, -60, 88); } case PAN -> { double t = 2 * dist * view().ty / vh; panX += dx * t; panY += dy * t; }
            case JOINT -> { if (Math.hypot(x - gx, y - gy) > 1.5) dragJoint(x, y, shift); } case RING -> { Vec3 h = onGround(view(), x, y, grabAt.y); if (h != null) moveTo(grabAt.x + h.x - grabHit.x, grabAt.y, grabAt.z + h.z - grabHit.z); } default -> { }
        } return true;
    }

    @Override public boolean mouseReleased(MouseButtonEvent e) { grab = Grab.NONE; held = null; commit(); return true; }

    @Override public boolean mouseScrolled(double x, double y, double sx, double sy) {
        if (!hidden && x * k >= vw - W) scroll = Math.clamp((int) (scroll - sy * 24), 0, Math.max(0, tall - vh + 6)); else dist = Math.clamp(dist * (float) Math.pow(.88, sy), 1.2f, 16); return true;
    }

    @Override public boolean keyPressed(KeyEvent e) {
        if (box != null && box.isFocused()) { if (e.key() == InputConstants.KEY_RETURN || e.key() == InputConstants.KEY_NUMPADENTER || e.key() == InputConstants.KEY_ESCAPE) { box.setFocused(false); return true; } box.keyPressed(e); return true; }
        boolean ctrl = e.hasControlDown(); switch (e.key()) { case InputConstants.KEY_H -> hidden = !hidden; case InputConstants.KEY_Z -> { if (ctrl) swap(undo, redo); } case InputConstants.KEY_Y -> { if (ctrl) swap(redo, undo); } case InputConstants.KEY_DELETE -> { if (sel != null) change(() -> { Local l = sel; leave(l); drop(l); }); } case InputConstants.KEY_J -> onClose(); default -> { return super.keyPressed(e); } } return true;
    }
    @Override public boolean charTyped(CharacterEvent e) { return box != null && box.isFocused() && box.charTyped(e); }

    @Override public void onFilesDrop(List<Path> files) { int n = Skins.add(files); say(n == 0 ? "Those are not Minecraft skins (64x64 .png)" : n == 1 ? "New outfit added" : n + " new outfits added"); tab = Tab.OUTFIT; rebuild = true; }
}
