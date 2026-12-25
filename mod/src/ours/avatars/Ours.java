package ours.avatars;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.util.UUID;
import java.util.function.Consumer;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.entity.player.Player;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Avatars of the two of you: the entity and the one message the editor sends to the world. */
public final class Ours implements ModInitializer {
    public static final Logger LOG = LoggerFactory.getLogger("ours");
    public static final ResourceKey<EntityType<?>> KEY = ResourceKey.create(Registries.ENTITY_TYPE, id("avatar"));
    public static final EntityType<AvatarEntity> AVATAR = EntityType.Builder.<AvatarEntity>of(AvatarEntity::new, MobCategory.MISC).sized(.7f, 1.9f).clientTrackingRange(12).updateInterval(2).noLootTable().fireImmune().build(KEY);
    /** Opens the editor; set by the client. */
    public static Consumer<AvatarEntity> open = e -> { };

    public static Identifier id(String path) { return Identifier.fromNamespaceAndPath("ours", path); }
    public static boolean mayEdit(Player p) { return p.isCreative(); }

    /** "Make this avatar look and stand like this" or, with del, "take it away". */
    public record Edit(String json) implements CustomPacketPayload {
        public static final Type<Edit> TYPE = new Type<>(id("edit"));
        public static final StreamCodec<FriendlyByteBuf, Edit> CODEC = StreamCodec.of((b, e) -> b.writeUtf(e.json, 120000), b -> new Edit(b.readUtf(120000)));
        @Override public Type<Edit> type() { return TYPE; }
    }

    @Override public void onInitialize() {
        Registry.register(BuiltInRegistries.ENTITY_TYPE, KEY, AVATAR);
        PayloadTypeRegistry.serverboundPlay().registerLarge(Edit.TYPE, Edit.CODEC, 400000);
        ServerPlayNetworking.registerGlobalReceiver(Edit.TYPE, (e, ctx) -> { try { edit(ctx.player(), JsonParser.parseString(e.json).getAsJsonObject()); } catch (RuntimeException x) { LOG.warn("Could not apply an avatar edit", x); } });
    }

    private static void edit(ServerPlayer player, JsonObject o) {
        if (!mayEdit(player) || !(player.level() instanceof ServerLevel level)) return;
        UUID id = UUID.fromString(o.get("id").getAsString()); Entity old = level.getEntity(id); if (old != null && !(old instanceof AvatarEntity)) return;
        if (o.has("del")) { if (old != null) old.discard(); return; }
        String data = o.get("data").getAsString(); double x = o.get("x").getAsDouble(), y = o.get("y").getAsDouble(), z = o.get("z").getAsDouble(); float yaw = o.get("yaw").getAsFloat();
        if (data.length() > AvatarData.MAX || !Double.isFinite(x + y + z + yaw) || player.distanceToSqr(x, y, z) > 200 * 200) return;
        AvatarEntity a = old == null ? new AvatarEntity(AVATAR, level) : (AvatarEntity) old; if (!a.json().equals(data)) a.json(data); a.snapTo(x, y, z, yaw, 0);
        if (old == null) { a.setUUID(id); level.addFreshEntity(a); }
    }
}
