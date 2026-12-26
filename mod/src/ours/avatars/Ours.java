package ours.avatars;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.util.Collections;
import java.util.Set;
import java.util.UUID;
import java.util.WeakHashMap;
import java.util.function.Consumer;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.creativetab.v1.CreativeModeTabEvents;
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
import net.minecraft.sounds.SoundEvent;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.Rarity;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Avatars of the two of you: the entity and the one message the editor sends to the world. */
public final class Ours implements ModInitializer {
    public static final Logger LOG = LoggerFactory.getLogger("ours");
    public static final ResourceKey<EntityType<?>> KEY = ResourceKey.create(Registries.ENTITY_TYPE, id("avatar"));
    public static final EntityType<AvatarEntity> AVATAR = EntityType.Builder.<AvatarEntity>of(AvatarEntity::new, MobCategory.MISC).sized(.7f, 1.9f).clientTrackingRange(12).updateInterval(2).noLootTable().fireImmune().build(KEY);
    /** The disc with our song. The song itself is described in data/ours/jukebox_song. */
    public static final ResourceKey<Item> DISC_KEY = ResourceKey.create(Registries.ITEM, id("music_disc_our_dance")); public static Item DISC;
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

    /** A player's game says that its world is on the screen. Music that starts earlier would be heard late, after the dance has begun. */
    public record Here() implements CustomPacketPayload {
        public static final Type<Here> TYPE = new Type<>(id("here"));
        public static final StreamCodec<FriendlyByteBuf, Here> CODEC = StreamCodec.unit(new Here());
        @Override public Type<Here> type() { return TYPE; }
    }
    private static final Set<Object> ARRIVED = Collections.newSetFromMap(new WeakHashMap<>());
    public static boolean arrived(ServerPlayer p) { return ARRIVED.contains(p.connection); }

    @Override public void onInitialize() {
        Registry.register(BuiltInRegistries.ENTITY_TYPE, KEY, AVATAR);
        Registry.register(BuiltInRegistries.SOUND_EVENT, id("music_disc.our_dance"), SoundEvent.createVariableRangeEvent(id("music_disc.our_dance")));
        DISC = Registry.register(BuiltInRegistries.ITEM, DISC_KEY, new Item(new Item.Properties().setId(DISC_KEY).stacksTo(1).rarity(Rarity.RARE).jukeboxPlayable(ResourceKey.create(Registries.JUKEBOX_SONG, id("our_dance")))));
        CreativeModeTabEvents.modifyOutputEvent(ResourceKey.create(Registries.CREATIVE_MODE_TAB, Identifier.withDefaultNamespace("tools_and_utilities"))).register(out -> out.accept(DISC));
        PayloadTypeRegistry.serverboundPlay().registerLarge(Edit.TYPE, Edit.CODEC, 400000);
        PayloadTypeRegistry.serverboundPlay().register(Here.TYPE, Here.CODEC); ServerPlayNetworking.registerGlobalReceiver(Here.TYPE, (h, ctx) -> ARRIVED.add(ctx.player().connection));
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
