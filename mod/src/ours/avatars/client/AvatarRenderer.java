package ours.avatars.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.state.EntityRenderState;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.level.CameraRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.world.phys.AABB;
import org.joml.Quaternionf;
import org.joml.Vector3f;
import ours.avatars.AvatarData;
import ours.avatars.AvatarEntity;
import ours.avatars.Body;
import ours.avatars.rig.Mesh;

public final class AvatarRenderer extends EntityRenderer<AvatarEntity, AvatarRenderer.State> {
    private static final Identifier EXTRA = ours.avatars.Ours.id("textures/extra.png");
    public static final class State extends EntityRenderState { Drawn d; double bx, by, bz; }

    /** The finished shape of one avatar, kept until the moment changes. */
    public static final class Drawn {
        final Body body = new Body(); final Mesh[] mesh = { new Mesh(), new Mesh(), new Mesh(), new Mesh() }; final Skins.Skin[] skin = new Skins.Skin[3]; final List<Mesh> things = new ArrayList<>(); final List<Identifier> pictures = new ArrayList<>(); double time = Double.NaN; AvatarData of; int version;
    }

    public AvatarRenderer(EntityRendererProvider.Context c) { super(c); shadowRadius = .42f; }

    @Override public State createRenderState() { return new State(); }

    @Override public void extractRenderState(AvatarEntity e, State s, float partial) {
        super.extractRenderState(e, s, partial); Local l = e.held instanceof Local h ? h : null; s.d = null; if (l != null && l.unseen) { s.isInvisible = true; return; } AvatarData d = l == null ? e.data() : l.data; double time = e.level().getGameTime() + (double) partial;
        // two shapes per avatar, so that a frame that is still being drawn never changes
        Drawn[] two = e.drawn instanceof Drawn[] x ? x : new Drawn[] { new Drawn(), new Drawn() }; e.drawn = two; int version = l == null ? -1 : l.version;
        if (two[0].time != time || two[0].of != d || two[0].version != version) {
            Drawn t = two[1]; two[1] = two[0]; two[0] = t; t.time = time; t.of = d; t.version = version;
            e.listen(t.body, time); if (l == null) t.body.update(d, e.getX(), e.getY(), e.getZ(), e.getYRot(), time, false); else t.body.update(d, l.x, l.y, l.z, l.yaw, time, l.still);
            t.skin[0] = Skins.get(d.head); t.skin[1] = Skins.get(d.top); t.skin[2] = Skins.get(d.legs); t.mesh[0].head(t.body.rig); t.mesh[1].top(t.body.rig, t.skin[1].slim()); t.mesh[2].legs(t.body.rig, d.skirt); t.mesh[3].extras(t.body.rig, d.flowers, d.bag, d.hair); t.pictures.clear();
            for (AvatarData.Item i : d.things) { Things.Loaded o = Things.get(i.name); if (o == null) continue; int k = t.pictures.size(); if (k == t.things.size()) t.things.add(new Mesh()); t.things.get(k).thing(t.body.rig, o.thing(), i.at, i.off, i.rot, i.size); t.pictures.add(o.picture()); }
        }
        s.d = two[0]; Body b = s.d.body; double[] at = b.world(new Vector3f(b.pose.off.x, 0, b.pose.off.z)); s.x = at[0]; s.y = b.y; s.z = at[2]; s.bx = b.x - s.x; s.by = 0; s.bz = b.z - s.z;
    }

    @Override public void submit(State s, PoseStack ps, SubmitNodeCollector out, CameraRenderState cam) {
        if (s.d == null) return; ps.pushPose(); ps.translate(s.bx, s.by, s.bz); ps.rotate(new Quaternionf().rotationY(s.d.body.yaw)); ps.scale(1 / 16f, 1 / 16f, 1 / 16f); int light = s.lightCoords;
        for (int i = 0; i < 4; i++) { Mesh m = s.d.mesh[i]; if (m.n == 0) continue; out.submitCustomGeometry(ps, RenderTypes.entityCutout(i < 3 ? s.d.skin[i].id() : EXTRA), (pose, vc) -> put(m, pose, vc, light)); }
        for (int i = 0; i < s.d.pictures.size(); i++) { Mesh m = s.d.things.get(i); if (m.n > 0) out.submitCustomGeometry(ps, RenderTypes.entityCutout(s.d.pictures.get(i)), (pose, vc) -> put(m, pose, vc, light)); }
        ps.popPose(); super.submit(s, ps, out, cam);
    }

    private static void put(Mesh m, PoseStack.Pose pose, VertexConsumer vc, int light) {
        float[] d = m.d; for (int i = 0; i < m.n; i += 8) vc.addVertex(pose, d[i], d[i + 1], d[i + 2]).setColor(255, 255, 255, 255).setUv(d[i + 3], d[i + 4]).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, d[i + 5], d[i + 6], d[i + 7]);
    }

    @Override protected AABB getBoundingBoxForCulling(AvatarEntity e, float partial) {
        Local l = e.held instanceof Local h ? h : null; AvatarData d = l == null ? e.data() : l.data; double x = l == null ? e.getX() : l.x, y = l == null ? e.getY() : l.y, z = l == null ? e.getZ() : l.z;
        if (d.scene != null) { x = d.scene.x; y = d.scene.y; z = d.scene.z; } double r = (d.scene != null && d.scene.name.equals("song") ? 3 : 2.2) * Math.max(1, d.scale); return new AABB(x - r, y - r, z - r, x + r, y + r * 1.4, z + r);
    }
}
