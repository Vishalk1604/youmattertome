package ours.avatars.client;

import java.lang.reflect.Field; import java.util.*; import java.util.function.*;
import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.api.ClientModInitializer; import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.minecraft.client.*; import net.minecraft.client.input.*; import net.minecraft.world.entity.Entity;
import ours.avatars.*; import ours.avatars.rig.*;

/** Plays through the editor by itself in a throw-away game and takes pictures. Only for testing, never installed. */
public final class Drive implements ClientModInitializer {
    private final Deque<Object[]> steps = new ArrayDeque<>(); private int wait = 60, bad, n; private Minecraft mc; private EditorScreen ed;
    static void log(String s) { System.out.println("DRIVE " + s); }
    private void then(int ticks, Runnable r) { steps.add(new Object[] { ticks, r }); }
    private void check(String what, boolean ok) { log((ok ? "ok   " : "FAIL ") + what); if (!ok) bad++; }
    private Object get(String f) { try { Field x = EditorScreen.class.getDeclaredField(f); x.setAccessible(true); return x.get(ed); } catch (Exception e) { throw new RuntimeException(e); } }
    private float k() { return (float) get("k"); }
    private Local sel() { return (Local) get("sel"); }
    @SuppressWarnings("unchecked") private Map<UUID, Local> all() { return (Map<UUID, Local>) get("all"); }
    private MouseButtonEvent ev(double x, double y, int b) { return new MouseButtonEvent(x / k(), y / k(), new MouseButtonInfo(b, 0)); }
    @SuppressWarnings("unchecked") private Ui.El find(String label) { for (String l : new String[] { "left", "side" }) for (Ui.El e : (List<Ui.El>) get(l)) if (e instanceof Ui.Button b && b.label.get().equals(label) || e instanceof Ui.Tile t && t.file.equals(label) || e instanceof Ui.Slider s && s.label.equals(label) || e instanceof Ui.Angle a && a.label.equals(label)) return e; return null; }
    private void press(String label) { Ui.El e = find(label); if (e == null) { check("find button " + label, false); return; } boolean side = ((List<?>) get("side")).contains(e); double y = e.y + e.h / 2.0 - (side ? (int) get("scroll") : 0), x = e.x + e.w / 2.0; ed.mouseClicked(ev(x, y, InputConstants.MOUSE_BUTTON_LEFT), false); ed.mouseReleased(ev(x, y, InputConstants.MOUSE_BUTTON_LEFT)); log("pressed " + label); }
    private void tab(int i) { int vw = (int) get("vw"); double x = vw - 200 + 5 + (i + .5) * (192 / 5); ed.mouseClicked(ev(x, 10, InputConstants.MOUSE_BUTTON_LEFT), false); ed.mouseReleased(ev(x, 10, InputConstants.MOUSE_BUTTON_LEFT)); }
    private void mouse(double x, double y) { try { double s = mc.getWindow().getGuiScale() / k(); for (String[] f : new String[][] { { "xpos", "" + x * s }, { "ypos", "" + y * s } }) { Field g = MouseHandler.class.getDeclaredField(f[0]); g.setAccessible(true); g.setDouble(mc.mouseHandler, Double.parseDouble(f[1])); } } catch (Exception e) { throw new RuntimeException(e); } }
    private void shot(String n) { Screenshot.grab(mc.gameDirectory, n + ".png", mc.gameRenderer.mainRenderTarget(), 1, c -> { }); log("picture " + n); }
    private void cmd(String c) { var s = mc.getSingleplayerServer(); s.execute(() -> s.getCommands().performPrefixedCommand(s.createCommandSourceStack(), c)); }
    private List<AvatarEntity> server() { List<AvatarEntity> l = new ArrayList<>(); for (Entity e : mc.getSingleplayerServer().overworld().getAllEntities()) if (e instanceof AvatarEntity a) l.add(a); return l; }
    private void look(float yaw, float pitch, float dist) { try { for (Object[] f : new Object[][] { { "yaw", yaw }, { "pitch", pitch }, { "dist", dist } }) { Field g = EditorScreen.class.getDeclaredField((String) f[0]); g.setAccessible(true); g.setFloat(ed, (float) f[1]); } } catch (Exception e) { throw new RuntimeException(e); } }
    private double[] drag0; private float[] a0;
    private void drag(Joint j, double dx, double dy, String name) {
        then(4, () -> { double[] p = ed.dotAt.get(j); check("dot for " + j, p != null); if (p != null) { drag0 = p; mouse(p[0], p[1]); } });
        then(3, () -> { check("mouse finds " + j + " (" + get("hoverJoint") + ")", get("hoverJoint") == j); a0 = sel().data.pose.get(j).clone(); ed.mouseClicked(ev(drag0[0], drag0[1], 1), false); for (int i = 1; i <= 8; i++) { double x = drag0[0] + dx * i / 8, y = drag0[1] + dy * i / 8; mouse(x, y); ed.mouseDragged(ev(x, y, 1), dx / 8, dy / 8); } });
        then(4, () -> { double[] p = ed.dotAt.get(j); log(String.format("%s asked %.0f,%.0f moved %.0f,%.0f", j, dx, dy, p[0] - drag0[0], p[1] - drag0[1])); shot(name); ed.mouseReleased(ev(p[0], p[1], 1)); });
    }

    @Override public void onInitializeClient() {
        log("init, client " + (Minecraft.getInstance() != null)); script(); log("script ready"); ClientTickEvents.END_CLIENT_TICK.register(m -> {
            if (n == 0) m.getSoundManager().addListener((i, set, range) -> { if (i.getIdentifier().getNamespace().equals("ours")) { heard.add(i.getIdentifier() + " at " + mc.level.getGameTime()); fresh = 6; log("heard " + heard.getLast() + " range " + range + " category " + i.getSource() + " at " + i.getX() + " " + i.getY() + " " + i.getZ()); } });
            if (fresh > 0 && --fresh == 0 && m.level != null && pair(true).size() == 2) { double q = song(pair(true).get(0)); log(String.format("5 ticks after the sound began the dance is at %.2f s", q)); check("sound and dance together", q > .1 && q < .45); }
            if (n++ % 100 == 0) log("tick " + n + " screen " + (m.gui.screen() == null ? "-" : m.gui.screen().getClass().getSimpleName() + " / " + m.gui.screen().getTitle().getString()) + " level " + (m.level != null)); mc = m; var q = m.gui.screen(); if (m.level == null && q != null && q.getClass().getSimpleName().contains("Confirm") && n % 20 == 5) { for (var w : q.children()) if (w instanceof net.minecraft.client.gui.components.Button b) { log("button " + b.getMessage().getString()); if (b.getMessage().getString().matches("(?i).*(know what|proceed|without|anyway|continue|yes).*")) { b.mouseClicked(new MouseButtonEvent(b.getX() + 5, b.getY() + 5, new MouseButtonInfo(InputConstants.MOUSE_BUTTON_LEFT, 0)), false); break; } } }
            if (m.level == null || m.player == null || m.gui.overlay() != null || steps.isEmpty()) return; if (--wait > 0) return; Object[] s = steps.poll();
            try { ((Runnable) s[1]).run(); } catch (Throwable t) { t.printStackTrace(System.out); check("no exception", false); } wait = steps.isEmpty() ? 0 : (int) steps.peek()[0];
        });
    }

    private void view(double x, double y, double z, double tx, double ty, double tz, String name) {
        then(3, () -> { double dx = tx - x, dy = ty - y, dz = tz - z; cmd(String.format(Locale.ROOT, "tp @a %.3f %.3f %.3f %.2f %.2f", x, y - 1.62, z, Math.toDegrees(Math.atan2(-dx, dz)), -Math.toDegrees(Math.atan2(dy, Math.hypot(dx, dz))))); }); then(26, () -> shot(name));
    }
    /** The couple on the real bridge, placed by the same commands that are used in the real world. */
    private void bridge() {
        then(60, () -> { cmd("kill @e[type=ours:avatar]"); cmd("gamemode spectator @a"); cmd("time set 23400"); cmd("weather clear"); cmd("tp @a 1105 65 -2135 -90 5"); });
        then(40, () -> { mc.gui.setScreen(null); if (!mc.gui.hud.isHidden()) mc.gui.hud.toggle(); check("no avatars before", server().isEmpty()); try { for (String c : java.nio.file.Files.readAllLines(java.nio.file.Path.of(System.getenv("PLACE")))) if (!c.isBlank()) cmd(c); } catch (Exception e) { throw new RuntimeException(e); } });
        then(20, () -> { var l = server(); check("two avatars from the commands", l.size() == 2); for (AvatarEntity a : l) { var d = a.data(); log("  " + a.getUUID() + " " + d.name + " " + a.position() + " " + a.getYRot() + " scene " + d.scene.name + " flowers " + d.flowers + " bag " + d.bag + " hair " + d.hair + " skirt " + d.skirt + " head " + d.head); check("kept as written", d.scene.name.equals("rail") && (d.name.equals("Me") ? d.hair == 2 && d.top.contains("henley") : d.hair == 1 && d.flowers == 2 && d.bag == 1 && d.skirt && d.scale == .9f)); Body b = new Body().update(d, a.getX(), a.getY(), a.getZ(), a.getYRot(), 0, false); double[] w = b.world(new org.joml.Vector3f(b.pose.off.x, 0, b.pose.off.z)); check("stands where the entity is", Math.abs(w[0] - a.getX()) + Math.abs(w[2] - a.getZ()) < .01); } int c = 0; for (Entity e : mc.level.entitiesForRendering()) if (e instanceof AvatarEntity) c++; check("both visible to the player", c == 2); });
        view(1104.9, 66.9, -2135.1, 1109, 66.2, -2134.95, "b1-behind"); view(1105.6, 66.7, -2132.6, 1108.2, 66.1, -2135.1, "b2-from-house"); view(1105.9, 66.9, -2137.3, 1108.2, 66.1, -2134.9, "b3-from-her-side"); view(1110.8, 66.5, -2135.2, 1108, 66.2, -2135, "b4-front"); view(1109.6, 66.6, -2136.6, 1108, 66.4, -2134.9, "b5-faces"); view(1109.5, 66.4, -2133.6, 1108.1, 66.4, -2135.3, "b6-faces"); view(1100.5, 68.6, -2134.6, 1125, 66, -2135.2, "b7-wide");
        then(2, () -> cmd("time set 18000")); view(1104.9, 66.9, -2135.1, 1109, 66.2, -2134.95, "b8-night"); then(2, () -> cmd("time set 6000")); view(1105.6, 66.7, -2132.6, 1108.2, 66.1, -2135.1, "b9-day");
        then(20, () -> { log("finished, " + bad + " problems"); mc.stop(); });
    }

    /** Just her on the real bench by the water, drawing. */
    private void bench() {
        then(60, () -> { cmd("kill @e[type=ours:avatar]"); cmd("gamemode spectator @a"); cmd("time set 23400"); cmd("weather clear"); cmd("tp @a 1143 65 -2057 120 15"); });
        then(40, () -> { mc.gui.setScreen(null); if (!mc.gui.hud.isHidden()) mc.gui.hud.toggle(); check("no avatars before", server().isEmpty()); log("bench " + mc.level.getBlockState(new net.minecraft.core.BlockPos(1139, 63, -2060)) + " " + mc.level.getBlockState(new net.minecraft.core.BlockPos(1139, 63, -2059))); try { for (String c : java.nio.file.Files.readAllLines(java.nio.file.Path.of(System.getenv("PLACE")))) if (!c.isBlank()) cmd(c); } catch (Exception e) { throw new RuntimeException(e); } });
        then(20, () -> { var l = server(); check("one avatar from the command", l.size() == 1); var d = l.get(0).data(); check("kept as written", d.name.equals("Her, drawing") && d.things.size() == 5 && d.solo.equals("draw") && d.skirt && d.hair == 1 && d.scene == null); for (var i : d.things) check("object " + i.name, Things.get(i.name) != null); int c = 0; for (Entity e : mc.level.entitiesForRendering()) if (e instanceof AvatarEntity) c++; check("visible to the player", c == 1); });
        double X = 1139.84, Z = -2059.42; view(1140.3, 64.6, -2056.2, 1140.1, 63.9, Z, "c1-like-photo"); view(1142.1, 64.7, -2057.4, X, 63.9, -2059.2, "c2-front-side"); view(1141.7, 64.9, -2059.9, X, 64, -2059.2, "c3-front"); view(1140.6, 65.1, -2058.2, X + .3, 63.8, Z, "c4-page"); view(1137.6, 65.6, -2057.6, 1141, 63.7, -2060, "c5-behind"); view(1146, 65.6, -2052.5, X, 64, -2059.5, "c6-wide");
        then(2, () -> cmd("time set 18000")); view(1140.3, 64.6, -2056.2, 1140.1, 63.9, Z, "c7-night"); then(2, () -> cmd("time set 13200")); view(1142.1, 64.7, -2057.4, X, 63.9, -2059.2, "c8-dusk"); then(2, () -> cmd("time set 6000")); view(1142.1, 64.7, -2057.4, X, 63.9, -2059.2, "c9-day");
        then(20, () -> { log("finished, " + bad + " problems"); mc.stop(); });
    }

    // ---- the dance to the disc
    private static final net.minecraft.core.BlockPos BOX = new net.minecraft.core.BlockPos(1165, 66, -2131); private final List<String> heard = new ArrayList<>(); private long mark; private int tries, fresh;
    private List<AvatarEntity> pair(boolean client) { List<AvatarEntity> l = new ArrayList<>(); if (client) { for (Entity e : mc.level.entitiesForRendering()) if (e instanceof AvatarEntity a && a.data().scene != null && a.data().scene.name.equals("song")) l.add(a); } else for (AvatarEntity a : server()) if (a.data().scene != null && a.data().scene.name.equals("song")) l.add(a); return l; }
    private double song(AvatarEntity a) { Body b = new Body(); a.listen(b, mc.level.getGameTime()); return b.song; }
    private void until(String what, int most, BooleanSupplier ok) { Runnable[] me = new Runnable[1]; me[0] = () -> { if (tries == 0) mark = mc.level.getGameTime(); if (ok.getAsBoolean()) { check(what + " after " + (mc.level.getGameTime() - mark) + " ticks", true); tries = 0; } else if (++tries > most) { check(what, false); tries = 0; } else steps.addFirst(new Object[] { 1, me[0] }); }; then(1, me[0]); }
    private net.minecraft.world.level.block.entity.JukeboxBlockEntity box() { var sv = mc.getSingleplayerServer(); if (sv.isSameThread()) return (net.minecraft.world.level.block.entity.JukeboxBlockEntity) sv.overworld().getBlockEntity(BOX); return sv.submit(() -> (net.minecraft.world.level.block.entity.JukeboxBlockEntity) sv.overworld().getBlockEntity(BOX)).join(); }   // only the server's own thread may read it
    private void insert() { var sv = mc.getSingleplayerServer(); sv.execute(() -> log("insert " + net.minecraft.world.item.JukeboxPlayable.tryInsertIntoJukebox(sv.overworld(), BOX, new net.minecraft.world.item.ItemStack(Ours.DISC), sv.getPlayerList().getPlayers().get(0)))); }
    private void at(double sec, String name) { until("second " + sec, 900, () -> { double q = song(pair(true).get(0)); return q >= sec && q < sec + .6; }); then(1, () -> { log(String.format("  picture at %.2f and %.2f", song(pair(true).get(0)), song(pair(true).get(1)))); shot(name); }); }
    private void stand(double x, double y, double z) { double dx = 1168.5 - x, dy = 66.95 - y, dz = -2124.5 - z; cmd(String.format(Locale.ROOT, "tp @a %.3f %.3f %.3f %.2f %.2f", x, y - 1.62, z, Math.toDegrees(Math.atan2(-dx, dz)), -Math.toDegrees(Math.atan2(dy, Math.hypot(dx, dz))))); }
    private void dance(boolean again) {
        if (again) { then(60, () -> { check("both are back", pair(false).size() == 2); check("the disc is still in", box().getTheItem().is(Ours.DISC)); }); until("the music began by itself", 200, () -> pair(true).size() == 2 && song(pair(true).get(0)) >= 0 && !heard.isEmpty()); then(20, () -> { log("finished, " + bad + " problems"); mc.stop(); }); return; }
        then(60, () -> { cmd("gamemode spectator @a"); cmd("time set 23000"); cmd("weather clear"); stand(1164.6, 67.9, -2120.6); });
        then(60, () -> { mc.gui.setScreen(null); if (!mc.gui.hud.isHidden()) mc.gui.hud.toggle(); check("nobody dances yet", pair(false).isEmpty()); check("the jukebox is there and empty", box() != null && box().getTheItem().isEmpty()); try { for (String c : java.nio.file.Files.readAllLines(java.nio.file.Path.of(System.getenv("PLACE")))) if (!c.isBlank()) cmd(c); } catch (Exception e) { throw new RuntimeException(e); } });
        then(30, () -> { check("two dancers", pair(false).size() == 2 && pair(true).size() == 2); for (AvatarEntity a : pair(true)) check("quiet without music", song(a) < 0); shot("d00-quiet"); });
        then(2, () -> insert()); until("the dance starts", 40, () -> song(pair(true).get(0)) >= 0); then(2, () -> { check("both hear the same second", song(pair(true).get(0)) == song(pair(true).get(1))); check("the song is heard once", heard.size() == 1); check("in the jukebox", box().getSongPlayer().isPlaying()); });
        at(2.4, "d01-offer"); at(3.8, "d02-hand"); at(5.1, "d03-handkiss"); at(8.5, "d04-waltz"); at(10.5, "d05-waltz"); at(13.2, "d06-turn"); at(17.3, "d07-turn"); at(19.5, "d08-embrace"); at(22.6, "d09-open"); at(24.5, "d10-turn"); at(28.3, "d11-lean"); at(30.2, "d12-kiss");
        until("a quiet moment between the rounds", 160, () -> song(pair(true).get(0)) < 0); until("the second round", 60, () -> { double q = song(pair(true).get(0)); return q >= 0 && q < 1; }); then(1, () -> check("without a new start of the sound", heard.size() == 1));
        then(1, () -> { stand(1171.6, 67.6, -2121.2); cmd("time set 18000"); }); at(3.9, "d13-night"); at(30.2, "d14-night"); then(1, () -> { stand(1168.5, 72, -2131); cmd("time set 6000"); }); 
        then(1, () -> { try { Field f = net.minecraft.world.item.JukeboxSongPlayer.class.getDeclaredField("ticksSinceSongStarted"); f.setAccessible(true); f.setLong(box().getSongPlayer(), (long) (Dance.ROUNDS * Dance.ROUND * 20) - 40); } catch (Exception e) { throw new RuntimeException(e); } });
        until("the song begins again at its end", 90, () -> heard.size() == 2); until("and the dance with it", 40, () -> { double q = song(pair(true).get(0)); return q >= 0 && q < 1; }); then(2, () -> stand(1164.6, 67.9, -2120.6));
        at(6, "d16"); then(1, () -> mc.getSingleplayerServer().execute(() -> box().popOutTheItem())); then(20, () -> { check("no disc, no music", !box().getSongPlayer().isPlaying()); check("they finish the round", song(pair(true).get(0)) > 6); }); at(30.2, "d17-day"); until("then they are quiet", 160, () -> song(pair(true).get(0)) < 0); then(80, () -> { check("and stay quiet", song(pair(true).get(0)) < 0); shot("d18-quiet"); });
        then(1, () -> insert()); at(7, "d19"); then(1, () -> mc.getSingleplayerServer().execute(() -> box().popOutTheItem())); then(10, () -> insert()); then(5, () -> { Body b = new Body(); pair(true).get(0).listen(b, mc.level.getGameTime()); log(String.format("changing over: now %.2f, before %.2f, done %.2f", b.song, b.before, b.over)); check("soft change to the new start", b.over < 1 && b.before > 7 && b.song < 1); shot("d20-over"); });
        then(20, () -> { int h = heard.size(); mark = h; cmd("tp @a 1102 66 -2052 0 0"); }); then(100, () -> { check("no new start while away", heard.size() == (int) mark); stand(1150, 68, -2121); }); until("the music begins when someone comes", 200, () -> heard.size() > (int) mark || pair(true).size() == 2 && song(pair(true).get(0)) >= 0 && song(pair(true).get(0)) < 1);
        then(20, () -> { log("heard in all " + heard); mc.getSingleplayerServer().execute(() -> mc.getSingleplayerServer().saveEverything(false, true, true)); }); then(60, () -> { log("finished, " + bad + " problems"); mc.stop(); });
    }

    private void script() { String p = System.getenv("PART"); if ("bridge".equals(p)) bridge(); else if ("bench".equals(p)) bench(); else if ("dance".equals(p)) dance(false); else if ("again".equals(p)) dance(true); else editor(); }
    private void editor() {
        then(60, () -> { log("avatars already in the world: " + server().size()); for (AvatarEntity a : server()) log("  " + a.data().name + " head " + a.data().head + " top " + a.data().top + " frames " + a.data().frames.size() + " joints " + a.data().pose.j.size() + " at " + a.position()); cmd("kill @e[type=ours:avatar]"); cmd("gamemode creative @a"); cmd("time set day"); cmd("weather clear"); cmd("tp @a 1106.0 66 -2136.2 180 20"); });
        then(60, () -> { mc.gui.setScreen(null); log("player at " + mc.player.position() + " creative " + mc.player.isCreative()); shot("00-before"); });
        then(5, () -> { check("old test avatars gone", server().isEmpty()); ed = new EditorScreen(null); mc.gui.setScreen(ed); });
        then(6, () -> { shot("01-empty"); press("+ Both of us"); });
        then(20, () -> { check("two avatars in the editor", all().size() == 2); check("two avatars in the world", server().size() == 2); look(200, 8, 4); tab(3); });
        then(20, () -> shot("02-hands"));
        then(2, () -> press("Arm around you")); then(20, () -> shot("03-view"));
        then(2, () -> press("Waltz")); then(50, () -> shot("04-waltz"));
        then(2, () -> press("Our dance (whole story)")); then(66, () -> shot("05-dance-3s")); then(360, () -> shot("06-dance-21s")); then(20, () -> shot("07-dance-22s"));
        then(2, () -> press("Leaning on a railing")); then(20, () -> shot("07b-rail")); then(2, () -> press("Hug from behind")); then(20, () -> shot("08-behind"));
        then(2, () -> press("Keep this moment as a pose")); then(10, () -> { check("scene is over", sel().data.scene == null); check("now on the pose page", get("tab").toString().equals("POSE")); shot("09-kept"); press("Waving"); });
        then(10, () -> shot("10-pose-page"));
        then(2, () -> press("Hide the others")); then(6, () -> shot("10b-alone"));
        drag(Joint.R_WRIST, -30, 30, "11-drag-hand"); drag(Joint.L_ANKLE, 25, -20, "12-drag-foot"); drag(Joint.HEAD, 25, 10, "13-drag-head"); drag(Joint.HIPS, 0, 14, "14-drag-hips");
        then(3, () -> { String now = sel().data.write(); ed.keyPressed(new KeyEvent(InputConstants.KEY_Z, 'z', 64)); check("Ctrl+Z changes something", !now.equals(sel().data.write())); ed.keyPressed(new KeyEvent(InputConstants.KEY_Y, 'y', 64)); check("Ctrl+Y brings it back", now.equals(sel().data.write())); });
        then(3, () -> { tab(2); }); then(5, () -> { press("Top"); press("her.png"); }); then(8, () -> { check("only the top changed", sel().data.top.equals("her.png") != sel().data.head.equals("her.png") || sel().data.head.equals("her.png")); shot("15-outfit"); });
        then(2, () -> { press("Sunflowers: no"); press("Sunflowers: left hand"); press("Shoulder bag: no"); press("Long skirt"); press("Hair: flat"); }); then(8, () -> { var d = sel().data; check("extras are on", d.flowers == 2 && d.bag == 1 && d.skirt && d.hair == 1); shot("15b-extras"); });
        then(2, () -> press("Notebook")); then(3, () -> press("Handbag")); then(6, () -> { var d = sel().data; check("two objects added", d.things.size() == 2 && d.things.get(1).name.equals("handbag")); check("the handbag stands upright", d.things.get(1).rot[1] == 0 && d.things.get(1).rot[2] == 0); ed.mouseScrolled(((int) get("vw") - 60) / k(), 200 / k(), 0, -99); }); then(6, () -> { shot("15c-things"); float o = sel().data.things.get(1).off[0]; press("To the left"); check("the slider moves it", sel().data.things.get(1).off[0] != o); press("At: ground"); check("another place", sel().data.things.get(1).at.equals("chest")); press("Remove the handbag"); }); then(4, () -> { check("removed again", sel().data.things.size() == 1); press("Undo"); }); then(4, () -> { check("undo brings the object back", sel().data.things.size() == 2 && find("At: chest") != null); press("Redo"); });
        then(2, () -> tab(1)); then(8, () -> { shot("16-place"); press("To the ground"); });
        double[] was = new double[3]; then(6, () -> { drag0 = ed.ringAt; was[0] = sel().x; was[1] = sel().z; mouse(drag0[0], drag0[1]); });
        then(3, () -> { check("mouse finds the ring", (boolean) get("hoverRing")); ed.mouseClicked(ev(drag0[0], drag0[1], 1), false); });
        for (int i = 1; i <= 10; i++) { int a = i; then(2, () -> { double x = drag0[0] + a * 3, y = drag0[1] + a; mouse(x, y); ed.mouseDragged(ev(x, y, 1), 3, 1); }); }
        then(3, () -> { double[] q = ed.ringAt; log(String.format("ring asked 30,10 moved %.0f,%.0f; avatar moved %.2f blocks", q[0] - drag0[0], q[1] - drag0[1], Math.hypot(sel().x - was[0], sel().z - was[1]))); check("the ring follows the mouse", Math.abs(q[0] - drag0[0] - 30) < 3 && Math.abs(q[1] - drag0[1] - 10) < 3); ed.mouseReleased(ev(q[0], q[1], 1)); });
        then(3, () -> tab(4)); then(5, () -> press("+ Add this pose as a frame")); then(3, () -> tab(0)); then(4, () -> press("Arms wide open")); then(3, () -> tab(4)); then(4, () -> press("+ Add this pose as a frame")); then(4, () -> press("Play")); then(12, () -> { check("two frames, playing", sel().data.frames.size() == 2 && sel().data.play); shot("17-motion"); });
        then(3, () -> press("Copy avatar")); then(10, () -> { check("three avatars", server().size() == 3); press("Remove avatar"); }); then(10, () -> { check("back to two", server().size() == 2 && all().size() == 2); press("Undo"); }); then(10, () -> { check("undo brings the third back", server().size() == 3 && all().size() == 3); press("Redo"); }); then(10, () -> check("redo removes it again", server().size() == 2));
        then(5, () -> { Local l = all().values().iterator().next(); AvatarEntity s = null; for (AvatarEntity a : server()) if (a.getUUID().equals(l.id)) s = a; check("the world has what the editor shows", s != null && s.json().equals(l.data.write())); ed.onClose(); });
        then(40, () -> { check("normal camera again", mc.getCameraEntity() == mc.player && mc.options.getCameraType() == CameraType.FIRST_PERSON); for (Entity e : mc.level.entitiesForRendering()) if (e instanceof AvatarEntity a) check("released", a.held == null); cmd("tp @a 1106.0 66 -2136.0 180 5"); });
        then(20, () -> { shot("18-player-view"); mc.getSingleplayerServer().execute(() -> mc.getSingleplayerServer().saveEverything(false, true, true)); });
        then(40, () -> { log("finished, " + bad + " problems"); mc.stop(); });
    }
}
