package ours.avatars;

import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.material.PushReaction;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import net.minecraft.world.phys.Vec3;

/** One of the two of you, standing in the world. It cannot be hurt, pushed or moved by anything but the editor. */
public final class AvatarEntity extends Entity {
    private static final EntityDataAccessor<String> DATA = SynchedEntityData.defineId(AvatarEntity.class, EntityDataSerializers.STRING);
    private AvatarData data = new AvatarData();
    /** What the editor or the renderer keep on the client. */
    public Object held, drawn;

    public AvatarEntity(EntityType<? extends AvatarEntity> type, Level level) { super(type, level); setNoGravity(true); noPhysics = true; }

    public AvatarData data() { return data; }
    public String json() { return entityData.get(DATA); }
    public void json(String s) { data = AvatarData.read(s); entityData.set(DATA, data.write()); }

    @Override protected void defineSynchedData(SynchedEntityData.Builder b) { b.define(DATA, "{}"); }
    @Override public void onSyncedDataUpdated(EntityDataAccessor<?> k) { super.onSyncedDataUpdated(k); if (DATA.equals(k)) data = AvatarData.read(entityData.get(DATA)); }
    @Override protected void readAdditionalSaveData(ValueInput in) { json(in.getStringOr("avatar", "{}")); }
    @Override protected void addAdditionalSaveData(ValueOutput out) { out.putString("avatar", json()); }

    @Override public void tick() { }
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
