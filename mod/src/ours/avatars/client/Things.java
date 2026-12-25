package ours.avatars.client;

import com.mojang.blaze3d.platform.NativeImage;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.texture.DynamicTexture;
import net.minecraft.resources.Identifier;
import ours.avatars.AvatarData;
import ours.avatars.Ours;
import ours.avatars.rig.Thing;

/** The small objects that come with the mod. */
public final class Things {
    /** An object and its picture. The sunflowers have no model of their own: they are the same bunch that a hand can hold. */
    public record Loaded(Thing thing, Identifier picture) { }
    public static final String[] NAMES = { "sunflowers", "notebook", "pen", "shoulder bag", "handbag" };
    private static final Loaded FLOWERS = new Loaded(null, Ours.id("textures/extra.png")); private static final Map<String, Loaded> LOADED = new HashMap<>();

    /** Null for a name this version does not know. */
    public static Loaded get(String name) {
        if (name.equals("sunflowers")) return FLOWERS; if (LOADED.containsKey(name)) return LOADED.get(name); Loaded l = null;
        for (String n : NAMES) if (n.equals(name)) try (InputStream j = open(n + ".json"); InputStream p = open(n + ".png")) {
            Thing t = new Thing(new String(j.readAllBytes(), StandardCharsets.UTF_8)); NativeImage i = NativeImage.read(p.readAllBytes()); Identifier id = Ours.id("thing/" + n.replace(' ', '_')); Minecraft.getInstance().getTextureManager().register(id, new DynamicTexture(() -> "thing " + n, i)); l = new Loaded(t, id);
        } catch (IOException | RuntimeException e) { Ours.LOG.warn("Could not read the object {}", n, e); }
        LOADED.put(name, l); return l;
    }
    private static InputStream open(String f) throws IOException { InputStream i = Things.class.getResourceAsStream("/assets/ours/things/" + f); if (i == null) throw new IOException("missing " + f); return i; }

    /** A new one at the place it was made for. */
    public static AvatarData.Item fresh(String name) {
        AvatarData.Item i = new AvatarData.Item(); i.name = name; Loaded l = get(name); if (l == null) return i; if (l.thing == null) { i.at = "seat"; i.off = new float[] { -11.8f, 2.4f, -2.7f }; i.rot = new float[] { -52.4f, -35.5f, -70.4f }; return i; }
        Thing.Model m = l.thing.model; i.at = m.at; i.off = m.off.clone(); i.rot = m.rot.clone(); i.size = m.size; return i;
    }
}
