package ours.avatars;

import net.minecraft.core.Holder;
import net.minecraft.core.SectionPos;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.JukeboxSong;
import net.minecraft.world.item.JukeboxSongPlayer;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.entity.JukeboxBlockEntity;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.material.PushReaction;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import net.minecraft.world.phys.Vec3;
import ours.avatars.rig.Dance;

/** One of the two of you, standing in the world. It cannot be hurt, pushed or moved by anything but the editor. */
public final class AvatarEntity extends Entity {
    private static final EntityDataAccessor<String> DATA = SynchedEntityData.defineId(AvatarEntity.class, EntityDataSerializers.STRING);
    /** The music they dance to: the game time when it began, when the dance ends (after the round in which the music stopped), and when the piece before it began. */
    private static final EntityDataAccessor<Long> BEGAN = SynchedEntityData.defineId(AvatarEntity.class, EntityDataSerializers.LONG), ENDS = SynchedEntityData.defineId(AvatarEntity.class, EntityDataSerializers.LONG), BEFORE = SynchedEntityData.defineId(AvatarEntity.class, EntityDataSerializers.LONG);
    private static final long NONE = Long.MIN_VALUE, OPEN = Long.MAX_VALUE; private static final double ROUND = Dance.ROUND * 20; private static final int REACH = 16, NEAR = 48, FAR = 60;
    private boolean alone = true;       // nobody was here to hear the music
    private AvatarData data = new AvatarData();
    /** What the editor or the renderer keep on the client. */
    public Object held, drawn;

    public AvatarEntity(EntityType<? extends AvatarEntity> type, Level level) { super(type, level); setNoGravity(true); noPhysics = true; }

    public AvatarData data() { return data; }
    public String json() { return entityData.get(DATA); }
    public void json(String s) { data = AvatarData.read(s); entityData.set(DATA, data.write()); }

    @Override protected void defineSynchedData(SynchedEntityData.Builder b) { b.define(DATA, "{}"); b.define(BEGAN, NONE); b.define(ENDS, NONE); b.define(BEFORE, NONE); }
    @Override public void onSyncedDataUpdated(EntityDataAccessor<?> k) { super.onSyncedDataUpdated(k); if (DATA.equals(k)) data = AvatarData.read(entityData.get(DATA)); }
    @Override protected void readAdditionalSaveData(ValueInput in) { json(in.getStringOr("avatar", "{}")); }
    @Override protected void addAdditionalSaveData(ValueOutput out) { out.putString("avatar", json()); }

    @Override public void tick() { if (data.scene != null && data.scene.name.equals("song") && level() instanceof ServerLevel l) dance(l); }

    /** Looks for a jukebox with our disc nearby. As long as the disc is in it the music goes on, and it begins anew when somebody comes to listen. */
    private void dance(ServerLevel l) {
        AvatarData.Scene s = data.scene; long now = l.getGameTime(); JukeboxBlockEntity box = null; double best = REACH * REACH; int x0 = SectionPos.blockToSectionCoord(s.x - REACH), x1 = SectionPos.blockToSectionCoord(s.x + REACH), z0 = SectionPos.blockToSectionCoord(s.z - REACH), z1 = SectionPos.blockToSectionCoord(s.z + REACH);
        for (int cx = x0; cx <= x1; cx++) for (int cz = z0; cz <= z1; cz++) { LevelChunk c = l.getChunkSource().getChunkNow(cx, cz); if (c == null) continue; for (BlockEntity b : c.getBlockEntities().values()) if (b instanceof JukeboxBlockEntity j && j.getTheItem().is(Ours.DISC)) { double d = j.getBlockPos().distToCenterSqr(s.x, s.y + 1, s.z); if (d < best) { best = d; box = j; } } }
        boolean here = false, far = true; for (ServerPlayer p : l.players()) { double d = p.distanceToSqr(s.x, s.y, s.z); if (d < NEAR * NEAR && Ours.arrived(p)) here = true; if (d < FAR * FAR) far = false; } if (far) alone = true;
        long began = NONE;
        if (box != null) {
            JukeboxSongPlayer p = box.getSongPlayer(); long played = p.isPlaying() ? p.getTicksSinceSongStarted() : -1;
            if (here && (played < 0 || played > 5 && alone || played >= Dance.ROUNDS * ROUND)) { Holder<JukeboxSong> song = JukeboxSong.fromStack(box.getTheItem()).orElse(null); if (song != null) { p.play(l, song); played = 0; } }
            if (played >= 0) began = now - played;
        }
        if (here) alone = false;
        long old = entityData.get(BEGAN), ends = entityData.get(ENDS);
        if (began != NONE) { if (ends != OPEN || Math.abs(began - old) > 2) { entityData.set(BEFORE, old != NONE && now < ends ? old : NONE); entityData.set(BEGAN, began); entityData.set(ENDS, OPEN); } }
        else if (ends == OPEN) entityData.set(ENDS, old + (long) Math.ceil(Math.floor((now - old) / ROUND) * ROUND + Dance.LENGTH * 20));
    }

    /** Tells a body where in the music it is. */
    public void listen(Body b, double time) {
        long began = entityData.get(BEGAN), before = entityData.get(BEFORE); b.song = began == NONE || time >= entityData.get(ENDS) ? -1 : Dance.second((time - began) / 20);
        b.over = before == NONE ? 1 : Math.clamp((time - began) / 14, 0, 1); b.before = b.over < 1 ? Dance.second((time - before) / 20) : -1;
    }

    @Override public boolean hurtServer(ServerLevel level, DamageSource source, float amount) { return false; }
    @Override public boolean isInvulnerable() { return true; }
    @Override public boolean isPickable() { return !isRemoved(); }
    @Override public boolean isPushable() { return false; }
    @Override public boolean isAttackable() { return false; }
    @Override public boolean skipAttackInteraction(Entity by) { return true; }
    @Override public boolean canBeHitByProjectile() { return false; }
    @Override public boolean isIgnoringBlockTriggers() { return true; }
    @Override public PushReaction getPistonPushReaction() { return PushReaction.IGNORE_ENTITY; }
    @Override public boolean shouldRenderAtSqrDistance(double d) { return d < 160 * 160; }

    @Override public InteractionResult interact(Player player, InteractionHand hand, Vec3 at) {
        if (hand != InteractionHand.MAIN_HAND || !Ours.mayEdit(player)) return InteractionResult.PASS;
        if (level().isClientSide()) Ours.open.accept(this);
        return InteractionResult.SUCCESS;
    }
}
