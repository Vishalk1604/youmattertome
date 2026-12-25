import org.joml.Vector3f; import ours.avatars.rig.*;
/** The two of them in front of the hut in the garden, seen from behind in the photo: he on the left with the bag, she reaching into the leaves. Plain poses, so any version of the mod can show them. */
public class House {
    /** Half the distance between them, and how far the leaves are in front of her. */
    static final float APART = 6.6f, LEAVES = 9.6f;
    static void pose(Pose him, Pose her) {
        him.set(new Pose()); her.set(new Pose()); her.scale = .9f; Rig a = new Rig(), b = new Rig();
        him.off.set(APART, -.12f, .6f); him.rot(Joint.HIPS, 0, 3, 0).rot(Joint.WAIST, 2, 3, -1.5f).rot(Joint.CHEST, -1, 2, -1.5f); a.solve(him);
        a.step(him, true, new Vector3f(APART + 2.7f, 0, -1.2f), .28f, 0); a.step(him, false, new Vector3f(APART - 2, 0, 1), -.05f, 0);
        a.reach(him, true, true, a.onChest(3.4f, -5.2f, 3.5f), new Vector3f(1, -.8f, -.2f)); a.reach(him, true, false, a.onChest(-5.7f, -8.6f, 1.2f), new Vector3f(-.3f, 0, -1)); a.gaze(him, new Vector3f(-4, 40, 60), .07f);
        her.off.set(-APART, -.1f, 0); her.rot(Joint.HIPS, 0, -3, 0).rot(Joint.WAIST, 4, -4, 0).rot(Joint.CHEST, 2, -4, 1.5f); b.solve(her);
        b.step(her, true, new Vector3f(-APART + 1.7f, 0, -.2f), .1f, 0); b.step(her, false, new Vector3f(-APART - 1.9f, 0, .8f), -.12f, 0);
        b.reach(her, true, false, new Vector3f(-APART - 6.3f, 21.2f, LEAVES - 2.4f), new Vector3f(-.9f, -1, -.1f)); b.reach(her, true, true, b.onChest(-.2f, -5.9f, 4.5f), new Vector3f(1, -.7f, -.2f)); b.gaze(her, new Vector3f(-APART - 9, 27, 34), -.09f);
    }
    public static void main(String[] a) { Pose him = new Pose(), her = new Pose(); pose(him, her); Still.print(him); Still.print(her); }
}
