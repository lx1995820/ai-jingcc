package com.twinblade.coach;

import java.util.Arrays;

public final class ScoutingTest {
    public static void main(String[] args) {
        Scouting gate = new Scouting();
        gate.configure(true, 1, null);
        if (gate.snapshot() != null) throw new AssertionError("Started without HUD opt-in");

        gate.setEnabled(true);
        Scouting.Params first = gate.snapshot();
        if (!gate.accepts(first)) throw new AssertionError("Live frame was blocked");
        gate.setEnabled(false);
        if (gate.snapshot() != null || gate.accepts(first))
            throw new AssertionError("Paused scouting still processes frames");
        gate.setEnabled(true);
        if (gate.accepts(first)) throw new AssertionError("Old result leaked after resume");

        Scouting.Params previous = gate.snapshot();
        float[] box = {.1f, .2f, .8f, .6f};
        gate.configure(false, 2, box);
        if (gate.snapshot() != null) throw new AssertionError("Did not wait for HUD config sync");
        gate.setEnabled(true);
        Scouting.Params current = gate.snapshot();
        if (gate.accepts(previous) || !gate.accepts(current) || current.bottom
                || current.color != 2 || !Arrays.equals(current.box, box))
            throw new AssertionError("Wrong calibration or stale frame after reconfiguration");
        System.out.println("Scouting opt-in, pause/resume and reconfiguration verified.");
    }
}
