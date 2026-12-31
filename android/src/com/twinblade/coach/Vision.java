package com.twinblade.coach;

/**
 * A frame-local detector for horizontal, outlined HP bars during scouting.
 * Only returns occupancy, never a unit's identity, equipment or allegiance.
 * Indices are in screen order even when the opponent is on the lower half.
 */
public final class Vision {
    private Vision() {}

    // First and last bar centres of the top row, and y of the lowest row.
    public static float[] defaults(boolean bottom) {
        return bottom ? new float[]{.316f, .37f, .680f, .65f}
                      : new float[]{.347f, .089f, .658f, .293f};
    }

    public static float[] defaults(boolean bottom, int width, int height) {
        // 2670 x 1200 landscape and proportionally scaled captures, e.g. 1024 x 460.
        // Only the lower board is measured. Allow rounding in both dimensions.
        if (bottom && height > 0 && Math.abs(width / (float) height - 2.225f) < .006f)
            return new float[]{.318f, .348f, .678f, .616f};
        return defaults(bottom);
    }

    public static float xAt(float[] box, int row, int col, boolean bottom) {
        float pitch = (box[2] - box[0]) / 6;
        float perspective = 1 + row * (bottom ? .040f : .033f);
        return (box[0] + box[2]) * .5f
                + (col - 3 + .5f * (row & 1)) * pitch * perspective;
    }

    public static float yAt(float[] box, int row) {
        float t = row / 3f;
        return box[1] + (box[3] - box[1]) * t * (.93f + .07f * t);
    }

    /** color = 0 for a dominant colour, 1 for red, 2 for green. */
    public static int[] detect(int[] pixels, int width, int height, float[] box,
                               boolean bottom, int color) {
        int[] cells = new int[28];
        if (pixels == null || width <= height || height < 180 || width > pixels.length / height
                || color < 0 || color > 2 || box == null || box.length < 4
                || !(box[0] >= 0 && box[1] >= 0 && box[2] <= 1 && box[3] <= 1
                && box[2] - box[0] >= .12f && box[3] - box[1] >= .09f)) return cells;

        float pitch = (box[2] - box[0]) * width / 6;
        float rowStep = (box[3] - box[1]) * height / 3;
        int gap = Math.max(1, Math.round(.046f * pitch));
        int minLength = Math.max(10, Math.round(.44f * pitch));
        int maxLength = Math.round(1.06f * pitch);
        int maxRim = Math.max(3, Math.round(.108f * pitch));
        int firstX = Math.max(0, (int) (xAt(box, 3, 0, bottom) * width - pitch * 1.7f));
        int lastX = Math.min(width - 1, (int) (xAt(box, 3, 6, bottom) * width + pitch * 1.3f));
        int firstY = Math.max(maxRim, (int) (box[1] * height - rowStep * .52f));
        int lastY = Math.min(height - maxRim - 1, (int) (box[3] * height + rowStep * .52f));
        int[] hits = new int[56];
        int[] tickRows = new int[56];
        int[] previousY = new int[56];
        int[] consecutive = new int[56];
        for (int y = firstY; y <= lastY; y++) {
            int offset = y * width;
            int x = firstX;
            while (x <= lastX) {
                int tone = classify(pixels[offset + x]);
                if (tone == 0 || (color != 0 && color != tone)) {
                    x++;
                    continue;
                }
                // Bridge narrow dark dividers, but stop at the neighbouring HP bar.
                int start = x, end = x, filled = 1;
                for (x++; x <= lastX && x - end <= gap + 1; x++) {
                    int next = classify(pixels[offset + x]);
                    if (next == tone) {
                        end = x;
                        filled++;
                    } else if (next != 0) break;
                }
                int length = end - start + 1;
                if (length < minLength || length > maxLength || filled < length * .55f) continue;
                if (!outlined(pixels, width, offset + start, length, maxRim, -1)
                        || !outlined(pixels, width, offset + start, length, maxRim, 1)) continue;
                int cell = nearest(box, bottom, width, height, (start + end) * .5f, y, rowStep);
                if (cell < 0) continue;
                int key = cell + 28 * (tone - 1);
                if (previousY[key] == y) continue;
                consecutive[key] = previousY[key] == y - 1 ? consecutive[key] + 1 : 1;
                previousY[key] = y;
                hits[key] = Math.max(hits[key], consecutive[key]);
                if (hasTick(pixels, offset + start, length, gap, tone)) tickRows[key]++;
            }
        }
        // Thin isolated highlights, empty screens and crowded UI tend to give
        // inconsistent evidence. An all-zero result means "no reliable board".
        int minStreak = Math.max(1, Math.round(pitch * .03f));
        int red = 0, green = 0;
        for (int i = 0; i < 28; i++) {
            if (hits[i] >= minStreak) red++;
            if (hits[28 + i] >= minStreak) green++;
        }
        if (color == 0 && red == green) return cells;
        boolean useRed = color == 1 || (color == 0 && red > green);
        int count = useRed ? red : green;
        if (count < 3 || count > 12) return cells;
        int segmented = 0;
        for (int i = 0; i < 28; i++) {
            int key = (useRed ? 0 : 28) + i;
            if (hits[key] < minStreak) continue;
            cells[i] = 1;
            if (tickRows[key] >= minStreak) segmented++;
        }
        // Little Legend nameplates on the carousel are solid, unlike units.
        // Allow some units to have invisible ticks after scaling/compression.
        if (segmented * 3 < count) return new int[28];
        return cells;
    }

    private static boolean hasTick(int[] pixels, int start, int length, int radius, int tone) {
        int shift = tone == 1 ? 16 : 8;
        for (int i = start + radius; i < start + length - radius; i++) {
            int middle = (pixels[i] >>> shift) & 255;
            int left = (pixels[i - radius] >>> shift) & 255;
            int right = (pixels[i + radius] >>> shift) & 255;
            if (Math.min(left, right) - middle >= 26) return true;
        }
        return false;
    }

    private static int classify(int argb) {
        int r = (argb >>> 16) & 255, g = (argb >>> 8) & 255, b = argb & 255;
        if (r >= 103 && r - g >= 35 && r - b >= 27 && Math.abs(g - b) < 48) return 1;
        // Nearby green terrain tends to be yellower than a unit's HP bar.
        if (g >= 105 && g - r >= 34 && g - b >= 30 && Math.abs(r - b) < 46) return 2;
        return 0;
    }

    // Require a dark top and bottom edge, allowing for anti-aliasing, mana
    // underneath the bar and the variable gap between HP ticks.
    private static boolean outlined(int[] pixels, int width, int start, int length,
                                    int maxRim, int direction) {
        for (int d = 1; d <= maxRim; d++) {
            int edge = start + direction * d * width;
            int dark = 0;
            for (int i = 1; i <= 9; i++) {
                int p = pixels[edge + i * length / 10];
                int peak = Math.max((p >>> 16) & 255, Math.max((p >>> 8) & 255, p & 255));
                if (peak <= 93) dark++;
            }
            if (dark >= 6) return true;
        }
        return false;
    }

    private static int nearest(float[] box, boolean bottom, int width, int height,
                               float x, int y, float rowStep) {
        int best = -1;
        float distance = .53f * .53f;
        for (int row = 0; row < 4; row++) {
            float dy = (y - yAt(box, row) * height) / rowStep;
            if (Math.abs(dy) > .53f) continue;
            float first = xAt(box, row, 0, bottom);
            float cx = (x / width - first) / (xAt(box, row, 1, bottom) - first);
            int col = Math.round(cx);
            if (col < 0 || col > 6) continue;
            float dx = cx - col;
            float value = dx * dx + dy * dy;
            if (value < distance) {
                best = row * 7 + col;
                distance = value;
            }
        }
        return best;
    }
}
