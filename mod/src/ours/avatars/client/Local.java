package ours.avatars.client;

import com.google.gson.JsonObject;
import java.util.UUID;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import ours.avatars.AvatarData;
import ours.avatars.AvatarEntity;
import ours.avatars.Ours;

/** The editor's own copy of an avatar, shown at once while the world catches up. */
public final class Local {
    public final UUID id; public AvatarData data; public double x, y, z; public float yaw; public boolean still, unseen, dirty; public int version;

    public Local(UUID id, AvatarData data, double x, double y, double z, float yaw) { this.id = id; this.data = data; this.x = x; this.y = y; this.z = z; this.yaw = yaw; }
    public Local(AvatarEntity e) { this(e.getUUID(), AvatarData.read(e.json()), e.getX(), e.getY(), e.getZ(), e.getYRot()); }

    public void changed() { dirty = true; version++; }

    public void send() {
        dirty = false; JsonObject o = new JsonObject(); o.addProperty("id", id.toString()); o.addProperty("data", data.write()); o.addProperty("x", x); o.addProperty("y", y); o.addProperty("z", z); o.addProperty("yaw", yaw); ClientPlayNetworking.send(new Ours.Edit(o.toString()));
    }
    public static void delete(UUID id) { JsonObject o = new JsonObject(); o.addProperty("id", id.toString()); o.addProperty("del", true); ClientPlayNetworking.send(new Ours.Edit(o.toString())); }

    /** A frozen copy for undo. */
    public record Shot(UUID id, String json, double x, double y, double z, float yaw) { }
    public Shot shot() { return new Shot(id, data.write(), x, y, z, yaw); }
    public void restore(Shot s) { data = AvatarData.read(s.json); x = s.x; y = s.y; z = s.z; yaw = s.yaw; changed(); }
}
