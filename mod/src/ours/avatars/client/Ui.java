package ours.avatars.client;

import java.util.function.BooleanSupplier;
import java.util.function.Consumer;
import java.util.function.DoubleConsumer;
import java.util.function.DoubleSupplier;
import java.util.function.Supplier;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.renderer.RenderPipelines;

/** The few controls the editor is made of. */
final class Ui {
    static final int PANEL = 0xE81A1521, EDGE = 0xFF8A6B3D, GOLD = 0xFFE7C27A, TEXT = 0xFFF6EBD6, DIM = 0xFFB0A28E, ROSE = 0xFFE59AB4, BTN = 0xFF33293D, HOVER = 0xFF4A3B57, ON = 0xFF7A4A5E, OFF = 0xFF241D2B;
    private Ui() { }

    abstract static class El {
        int x, y, w, h; String tip;
        El at(int x, int y, int w, int h) { this.x = x; this.y = y; this.w = w; this.h = h; return this; }
        El tip(String t) { tip = t; return this; }
        boolean in(double mx, double my) { return mx >= x && my >= y && mx < x + w && my < y + h; }
        abstract void draw(GuiGraphicsExtractor g, Font f, boolean hover);
        boolean press(double mx, double my, int button, boolean twice) { return false; }
        void drag(double mx) { }
    }

    static String fit(Font f, String s, int w) { if (f.width(s) <= w) return s; while (s.length() > 1 && f.width(s + "…") > w) s = s.substring(0, s.length() - 1); return s + "…"; }

    static final class Text extends El {
        final Supplier<String> s; final int color; Text(Supplier<String> s, int color) { this.s = s; this.color = color; }
        @Override void draw(GuiGraphicsExtractor g, Font f, boolean hover) { g.text(f, fit(f, s.get(), w), x, y + (h - 8) / 2, color, true); }
    }

    static final class Button extends El {
        final Supplier<String> label; final Runnable run; final BooleanSupplier on; BooleanSupplier usable = () -> true; Runnable right;
        Button(Supplier<String> label, BooleanSupplier on, Runnable run) { this.label = label; this.on = on; this.run = run; }
        @Override void draw(GuiGraphicsExtractor g, Font f, boolean hover) {
            boolean u = usable.getAsBoolean(), o = on.getAsBoolean(); g.fill(x, y, x + w, y + h, !u ? OFF : o ? ON : hover ? HOVER : BTN); if (o || hover && u) g.outline(x, y, w, h, o ? ROSE : EDGE);
            g.centeredText(f, fit(f, label.get(), w - 4), x + w / 2, y + (h - 8) / 2, !u ? 0xFF6F6478 : o ? 0xFFFFFFFF : TEXT);
        }
        @Override boolean press(double mx, double my, int b, boolean twice) { if (!usable.getAsBoolean()) return false; if (b == 1 && right != null) right.run(); else if (b == 0) run.run(); else return false; return true; }
    }

    static final class Slider extends El {
        final String label, unit; final double min, max, rest, step; final DoubleSupplier get; final DoubleConsumer set;
        Slider(String label, String unit, double min, double max, double rest, double step, DoubleSupplier get, DoubleConsumer set) { this.label = label; this.unit = unit; this.min = min; this.max = max; this.rest = rest; this.step = step; this.get = get; this.set = set; }
        private int px(double v) { return x + 3 + (int) Math.round((Math.clamp(v, min, max) - min) / (max - min) * (w - 6)); }
        @Override void draw(GuiGraphicsExtractor g, Font f, boolean hover) {
            double v = get.getAsDouble(); int a = px(rest), b = px(v); g.fill(x, y, x + w, y + h, hover ? HOVER : BTN); g.fill(Math.min(a, b), y + h - 3, Math.max(a, b), y + h - 1, ROSE); g.fill(a, y + h - 4, a + 1, y + h, DIM); g.fill(b - 1, y + 1, b + 2, y + h - 1, GOLD);
            String n = step >= 1 ? String.valueOf(Math.round(v)) : String.format(java.util.Locale.ROOT, "%.2f", v); g.text(f, label, x + 4, y + (h - 9) / 2, TEXT, true); g.text(f, n + unit, x + w - 4 - f.width(n + unit), y + (h - 9) / 2, GOLD, true);
        }
        @Override boolean press(double mx, double my, int b, boolean twice) { if (b == 1 || twice) { set.accept(rest); return true; } if (b != 0) return false; drag(mx); return true; }
        @Override void drag(double mx) { double v = min + Math.clamp((mx - x - 3) / (w - 6), 0, 1) * (max - min); set.accept(Math.clamp(Math.round(v / step) * step, min, max)); }
    }

    /** One of the three angles of the chosen joint. */
    static final class Angle extends El {
        final EditorScreen of; final String label; final int axis; Angle(EditorScreen of, String label, int axis) { this.of = of; this.label = label; this.axis = axis; tip = "Double-click: back to 0"; }
        private Slider now() { double[] r = of.limits(axis); Slider s = new Slider(label, "°", r[0], r[1], 0, 1, () -> of.angleOf(axis), v -> of.setAngle(axis, v)); s.at(x, y, w, h); return s; }
        @Override void draw(GuiGraphicsExtractor g, Font f, boolean hover) { now().draw(g, f, hover); }
        @Override boolean press(double mx, double my, int b, boolean twice) { return now().press(mx, my, b, twice); }
        @Override void drag(double mx) { now().drag(mx); }
    }

    /** A skin seen from the front, in both layers. */
    static final class Tile extends El {
        final String file; final BooleanSupplier on; final Consumer<String> run; Tile(String file, BooleanSupplier on, Consumer<String> run) { this.file = file; this.on = on; this.run = run; tip = file.replaceAll("(?i)\\.png$", ""); }
        @Override void draw(GuiGraphicsExtractor g, Font f, boolean hover) {
            boolean o = on.getAsBoolean(); g.fill(x, y, x + w, y + h, o ? ON : hover ? HOVER : BTN); if (o || hover) g.outline(x, y, w, h, o ? ROSE : EDGE); Skins.Skin s = Skins.get(file); int ax = x + (w - 32) / 2, ay = y + 3, m = s.slim() ? 3 : 4;
            int[][] p = { { 4, 20, 4, 20, 4, 12 }, { 20, 52, 8, 20, 4, 12 }, { 20, 20, 4, 8, 8, 12 }, { 44, 20, 4 - m, 8, m, 12 }, { 36, 52, 12, 8, m, 12 }, { 8, 8, 4, 0, 8, 8 }, { 4, 36, 4, 20, 4, 12 }, { 4, 52, 8, 20, 4, 12 }, { 20, 36, 4, 8, 8, 12 }, { 44, 36, 4 - m, 8, m, 12 }, { 52, 52, 12, 8, m, 12 }, { 40, 8, 4, 0, 8, 8 } };
            for (int[] c : p) g.blit(RenderPipelines.GUI_TEXTURED, s.id(), ax + c[2] * 2, ay + c[3] * 2, c[0], c[1], c[4] * 2, c[5] * 2, c[4], c[5], 64, 64);
            g.centeredText(f, fit(f, tip.substring(tip.lastIndexOf('/') + 1), w - 2), x + w / 2, y + h - 10, TEXT);
        }
        @Override boolean press(double mx, double my, int b, boolean twice) { if (b != 0) return false; run.accept(file); return true; }
    }
}
