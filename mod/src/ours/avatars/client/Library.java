package ours.avatars.client;

import com.google.gson.reflect.TypeToken;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import ours.avatars.AvatarData;
import ours.avatars.Ours;

/** Poses you saved yourself. */
final class Library {
    private static final Path FILE = Skins.HOME.resolve("poses.json"); private static Map<String, AvatarData.Frame> poses;

    static Map<String, AvatarData.Frame> poses() {
        if (poses == null) { try { if (Files.exists(FILE)) poses = AvatarData.GSON.fromJson(Files.readString(FILE), new TypeToken<LinkedHashMap<String, AvatarData.Frame>>() { }.getType()); } catch (IOException | RuntimeException e) { Ours.LOG.warn("Could not read {}", FILE, e); } if (poses == null) poses = new LinkedHashMap<>(); }
        return poses;
    }
    static void put(String name, AvatarData.Frame f) { poses().put(name, f.copy()); write(); }
    static void remove(String name) { poses().remove(name); write(); }
    private static void write() { try { Files.createDirectories(Skins.HOME); Files.writeString(FILE, AvatarData.GSON.toJson(poses)); } catch (IOException e) { Ours.LOG.warn("Could not save {}", FILE, e); } }
}
