package ours.avatars.rig;

/** Every joint of an avatar. Angles are in degrees: bend (forward), turn (outward or left), tilt (sideways, away from the body). */
public enum Joint {
    HIPS("Hips", 1, 0), WAIST("Waist", 1, 0), CHEST("Chest", 1, 0), HEAD("Head", 1, 0),
    L_COLLAR("Left collar", -1, 1), L_SHOULDER("Left shoulder", -1, 1), L_ELBOW("Left elbow", -1, 1), L_WRIST("Left wrist", -1, 1),
    R_COLLAR("Right collar", -1, -1), R_SHOULDER("Right shoulder", -1, -1), R_ELBOW("Right elbow", -1, -1), R_WRIST("Right wrist", -1, -1),
    L_THIGH("Left hip", -1, 1), L_KNEE("Left knee", 1, 1), L_ANKLE("Left ankle", -1, 1),
    R_THIGH("Right hip", -1, -1), R_KNEE("Right knee", 1, -1), R_ANKLE("Right ankle", -1, -1);

    public final String label;
    public final int bendSign, side; // side: 1 left, -1 right, 0 middle

    Joint(String label, int bendSign, int side) { this.label = label; this.bendSign = bendSign; this.side = side; }

    public static final Joint[] ALL = values();

    /** The same joint on the other side of the body (or itself in the middle). */
    public Joint mirror() {
        if (side == 0) return this;
        return valueOf((side > 0 ? "R" : "L") + name().substring(1));
    }

    public boolean hinge() { return this == L_ELBOW || this == R_ELBOW || this == L_KNEE || this == R_KNEE; }
}
