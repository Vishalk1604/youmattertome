package ours.avatars.client;

import com.mojang.blaze3d.platform.NativeImage;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.texture.DynamicTexture;
import net.minecraft.resources.Identifier;
import ours.avatars.Ours;

/** Outfits are ordinary Minecraft skin files in the folder ours_avatars/skins next to your saves. */
public final class Skins {
    public record Skin(Identifier id, boolean slim) { }
    public static final Path HOME = FabricLoader.getInstance().getGameDir().resolve("ours_avatars"), DIR = HOME.resolve("skins");
    private static final String[] BUILTIN = { "me.png", "her.png", "me - pink henley.png", "her - black cardigan.png" };
    private static final Map<String, Skin> LOADED = new HashMap<>(); private static List<String> files = List.of(); private static int count;

    /** Puts the skins that come with the mod into the folder the first time. */
    public static void prepare() {
        try {
            Files.createDirectories(DIR);
            for (String s : BUILTIN) if (!Files.exists(DIR.resolve(s))) try (InputStream in = builtin(s)) { Files.copy(in, DIR.resolve(s)); }
        } catch (IOException e) { Ours.LOG.warn("Could not prepare the skins folder {}", DIR, e); }
        scan();
    }
    private static InputStream builtin(String s) { return Skins.class.getResourceAsStream("/assets/ours/skins/" + s); }

    public static List<String> files() { return files; }

    private static void scan() {
        List<String> l = new ArrayList<>();
        try (Stream<Path> s = Files.walk(DIR, 4)) { s.filter(p -> Files.isRegularFile(p) && p.getFileName().toString().toLowerCase().endsWith(".png")).forEach(p -> l.add(DIR.relativize(p).toString().replace('\\', '/'))); } catch (IOException e) { Ours.LOG.warn("Could not list the skins", e); }
        l.sort((a, b) -> { boolean x = a.equals("me.png") || a.equals("her.png"), y = b.equals("me.png") || b.equals("her.png"); return x != y ? (x ? -1 : 1) : a.compareToIgnoreCase(b); }); files = List.copyOf(l);
    }

    public static void reload() { for (Skin s : LOADED.values()) if (s != null) Minecraft.getInstance().getTextureManager().release(s.id); LOADED.clear(); scan(); }

    /** Copies skin files that were dropped on the window. Returns how many were real skins. */
    public static int add(List<Path> dropped) {
        int n = 0;
        for (Path p : dropped) try (NativeImage i = NativeImage.read(Files.readAllBytes(p))) {
            if (!fits(i)) continue; String name = p.getFileName().toString(), stem = name.replaceAll("(?i)\\.png$", ""); Path to = DIR.resolve(stem + ".png"); for (int k = 2; Files.exists(to); k++) to = DIR.resolve(stem + " " + k + ".png");
            Files.copy(p, to, StandardCopyOption.COPY_ATTRIBUTES); n++;
        } catch (IOException | RuntimeException e) { Ours.LOG.info("Not a skin: {}", p); }
        reload(); return n;
    }
    private static boolean fits(NativeImage i) { int w = i.getWidth(), h = i.getHeight(); return w >= 64 && w % 64 == 0 && w <= 1024 && (h == w || w == 64 && h == 32); }

    public static Skin get(String file) {
        Skin s = LOADED.get(file); if (s != null) return s;
        NativeImage i = null; Path p = DIR.resolve(file).normalize();
        if (p.startsWith(DIR) && Files.isRegularFile(p)) try { i = NativeImage.read(Files.readAllBytes(p)); if (!fits(i)) { i.close(); i = null; } } catch (IOException | RuntimeException e) { Ours.LOG.warn("Could not read the skin {}", file); }
        if (i == null) try (InputStream in = builtin(file.toLowerCase().contains("her") ? "her.png" : "me.png")) { i = NativeImage.read(in.readAllBytes()); } catch (IOException e) { throw new IllegalStateException(e); }
        if (i.getHeight() == 32) i = old(i);
        int k = i.getWidth() / 64; boolean slim = true; for (int y = 20 * k; y < 32 * k && slim; y++) if ((i.getPixel(54 * k + k / 2, y) >>> 24) > 0) slim = false;
        Identifier id = Ours.id("skin/" + count++); Minecraft.getInstance().getTextureManager().register(id, new DynamicTexture(() -> "avatar " + file, i)); s = new Skin(id, slim); LOADED.put(file, s); return s;
    }

    /** Old skins have only one arm and one leg; the other side is mirrored. */
    private static NativeImage old(NativeImage o) {
        NativeImage i = new NativeImage(64, 64, true); for (int y = 0; y < 32; y++) for (int x = 0; x < 64; x++) i.setPixel(x, y, o.getPixel(x, y)); o.close();
        int[][] m = { { 4, 16, 16, 32, 4, 4 }, { 8, 16, 16, 32, 4, 4 }, { 0, 20, 24, 32, 4, 12 }, { 4, 20, 16, 32, 4, 12 }, { 8, 20, 8, 32, 4, 12 }, { 12, 20, 16, 32, 4, 12 }, { 44, 16, -8, 32, 4, 4 }, { 48, 16, -8, 32, 4, 4 }, { 40, 20, 0, 32, 4, 12 }, { 44, 20, -8, 32, 4, 12 }, { 48, 20, -16, 32, 4, 12 }, { 52, 20, -8, 32, 4, 12 } };
        for (int[] c : m) for (int y = 0; y < c[5]; y++) for (int x = 0; x < c[4]; x++) i.setPixel(c[0] + c[2] + c[4] - 1 - x, c[1] + c[3] + y, i.getPixel(c[0] + x, c[1] + y));
        return i;
    }
}
