package com.twinblade.coach;

/** Only the main thread changes the settings. The worker reads one snapshot per frame. */
final class Scouting {
    static final class Params {
        final boolean bottom;
        final int color;
        final float[] box;
        Params(boolean bottom, int color, float[] box) {
            this.bottom = bottom;
            this.color = color;
            this.box = box;
        }
    }

    private Params config;
    private volatile Params active;

    void configure(boolean bottom, int color, float[] box) {
        active = null; // The HUD will explicitly opt in after applying the new config.
        config = new Params(bottom, color, box);
    }

    void setEnabled(boolean enabled) {
        if (!enabled) active = null;
        // Never reuse a prior session's snapshot, even for an immediate off/on.
        else if (active == null && config != null)
            active = new Params(config.bottom, config.color, config.box);
    }

    Params snapshot() { return active; }
    boolean accepts(Params snapshot) { return snapshot != null && snapshot == active; }
}
