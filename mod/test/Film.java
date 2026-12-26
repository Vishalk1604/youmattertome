import java.awt.image.BufferedImage; import java.io.*; import javax.imageio.ImageIO; import org.joml.*; import ours.avatars.rig.*;
/** The dance as raw pictures for ffmpeg: java Film WxH fps from to > out.rgb (rgb24) */
public class Film {
    public static void main(String[] a) throws Exception {
        String[] wh = a[0].split("x"); int W = Preview.W = Integer.parseInt(wh[0]), H = Preview.H = Integer.parseInt(wh[1]); double fps = Double.parseDouble(a[1]), from = Double.parseDouble(a[2]), to = Double.parseDouble(a[3]); Preview.SONG = true; BufferedImage[] sk = Preview.skin;
        sk[0] = ImageIO.read(new File("res/assets/ours/skins/me - pink henley.png")); sk[1] = ImageIO.read(new File("res/assets/ours/skins/her - black cardigan.png")); sk[2] = ImageIO.read(new File("res/assets/ours/textures/extra.png")); OutputStream out = new BufferedOutputStream(System.out, 1 << 20); byte[] row = new byte[W * H * 3];
        for (int f = 0; f < (to - from) * fps; f++) {
            double s = from + f / fps; Pose him = new Pose(), her = new Pose(); her.scale = .9f; Dance.play(s, Dance.second(s), him, her); float yaw = (float) java.lang.Math.toRadians(-90 + 59 * s / 32 + 22 * java.lang.Math.sin(s * java.lang.Math.PI * 2 / 32)), dist = (float) (92 + 10 * java.lang.Math.cos(s * .4) - 22 * java.lang.Math.max(0, java.lang.Math.min(1, (s - 24.5) / 4))); int[] px = new int[W * H]; float[] zb = new float[W * H];
            Matrix4f vp = new Matrix4f().perspective(.62f, W / (float) H, 1, 500).translate(0, 0, -dist).rotateX(.17f).rotateY(-yaw).translate(0, -15.5f, 0); Vector3f o = new Vector3f(), d = new Vector3f(); Vector4f cc = new Vector4f();
            for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { vp.unprojectRay(x + .5f, H - y - .5f, new int[] { 0, 0, W, H }, o, d); float k = -o.y / d.y; int c = 0x2c3446; if (k > 0) { float X = o.x + d.x * k, Z = o.z + d.z * k, R = X * X + Z * Z; if (R < 88 * 88) { boolean q = ((java.lang.Math.floorDiv((int) java.lang.Math.floor(X), 16) + java.lang.Math.floorDiv((int) java.lang.Math.floor(Z), 16)) & 1) == 0; float sh = java.lang.Math.max(shade(X, Z, him), shade(X, Z, her)); int b = q ? 0x9c7a4e : 0x8f6e46; float l = 1 - .45f * sh; c = (int) ((b >> 16 & 255) * l) << 16 | (int) ((b >> 8 & 255) * l) << 8 | (int) ((b & 255) * l); vp.transform(cc.set(X, 0, Z, 1)); zb[y * W + x] = 1 / cc.w; } } px[y * W + x] = c; }
            Preview.person(px, zb, him, sk[0], vp, false); Preview.person(px, zb, her, sk[1], vp, true); for (int i = 0; i < px.length; i++) { row[i * 3] = (byte) (px[i] >> 16); row[i * 3 + 1] = (byte) (px[i] >> 8); row[i * 3 + 2] = (byte) px[i]; } out.write(row);
        } out.flush();
    }
    static float shade(float X, float Z, Pose p) { float x = X - p.off.x, z = Z - p.off.z; return java.lang.Math.max(0, 1 - (x * x + z * z) / 60); }
}
