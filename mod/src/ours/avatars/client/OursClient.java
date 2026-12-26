package ours.avatars.client;

import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.EntityRendererRegistry;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.LevelLoadingScreen;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.Entity;
import ours.avatars.AvatarEntity;
import ours.avatars.Ours;

public final class OursClient implements ClientModInitializer {
    private static int letGo, seen;     // seen: for how many ticks the world has been on the screen

    @Override public void onInitializeClient() {
        EntityRendererRegistry.register(Ours.AVATAR, AvatarRenderer::new);
        KeyMapping key = KeyMappingHelper.registerKeyMapping(new KeyMapping("key.ours.open", InputConstants.KEY_J, KeyMapping.Category.register(Ours.id("main"))));
        Skins.prepare(); Ours.open = OursClient::open;
        ClientTickEvents.END_CLIENT_TICK.register(mc -> {
            if (mc.level == null || mc.player == null) seen = 0; else if (mc.gui.overlay() == null && !(mc.gui.screen() instanceof LevelLoadingScreen) && seen < 20 && ++seen == 20) ClientPlayNetworking.send(new Ours.Here());
            while (key.consumeClick()) if (mc.player != null && mc.gui.screen() == null) {
                if (Ours.mayEdit(mc.player)) open(null); else mc.gui.hud.setOverlayMessage(Component.literal("Switch to creative mode to pose the avatars"), false);
            }
            if (letGo > 0 && --letGo == 0 && mc.level != null && !(mc.gui.screen() instanceof EditorScreen)) for (Entity e : mc.level.entitiesForRendering()) if (e instanceof AvatarEntity a) a.held = null;
        });
    }

    private static void open(AvatarEntity e) { letGo = 0; Minecraft mc = Minecraft.getInstance(); mc.execute(() -> mc.gui.setScreen(new EditorScreen(e == null ? null : e.getUUID()))); }

    /** After editing, the avatars show the editor's version a moment longer, until the world has answered. */
    static void closed() { letGo = 20; }
}
