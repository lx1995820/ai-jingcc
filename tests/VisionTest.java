import com.twinblade.coach.Vision;
import java.util.Arrays;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;

public final class VisionTest {
    static final int RED = 0xffef5a58, GREEN = 0xff80d778, DARK = 0xff151b21;
    static final int[] SAMPLE = {0, 2, 4, 6, 9, 13, 21, 26};

    private static void check(int[] cells, int... expected) {
        int[] target = new int[28];
        for (int i : expected) target[i] = 1;
        if (!Arrays.equals(cells, target)) {
            throw new AssertionError("Expected " + Arrays.toString(target)
                    + ", got " + Arrays.toString(cells));
        }
    }

    private static void bars(int[] pixels, int width, boolean bottom, int color,
                             boolean ticks, int... cells) {
        int height = pixels.length / width;
        float[] box = Vision.defaults(bottom);
        int scale = Math.max(1, Math.round(width / 1000f));
        for (int cell : cells) {
            int cx = Math.round(Vision.xAt(box, cell / 7, cell % 7, bottom) * width);
            int cy = Math.round(Vision.yAt(box, cell / 7) * height);
            // Slight displacement to model different unit heights.
            cy += (cell % 3 - 1) * 5 * scale;
            for (int y = -4 * scale; y <= 4 * scale; y++) {
                for (int x = -21 * scale; x <= 21 * scale; x++) {
                    boolean border = Math.abs(y) > 2 * scale || Math.abs(x) > 19 * scale;
                    boolean divider = ticks && Math.floorMod(x, 8 * scale) < scale;
                    pixels[(cy + y) * width + cx + x] = border || divider ? DARK : color;
                }
            }
        }
    }

    private static void synthetic(int width, boolean bottom) {
        int height = width / 2;
        float[] box = Vision.defaults(bottom);
        int[] pixels = new int[width * height];
        check(Vision.detect(pixels, width, height, box, bottom, 0));
        Arrays.fill(pixels, 0xff9cb067);
        bars(pixels, width, bottom, RED, true, SAMPLE);
        check(Vision.detect(pixels, width, height, box, bottom, 0), SAMPLE);
        check(Vision.detect(pixels, width, height, box, bottom, 2));
        bars(pixels, width, bottom, GREEN, true, 11, 15, 24);
        check(Vision.detect(pixels, width, height, box, bottom, 0), SAMPLE);
        check(Vision.detect(pixels, width, height, box, bottom, 1), SAMPLE);
        check(Vision.detect(pixels, width, height, box, bottom, 2), 11, 15, 24);
        bars(pixels, width, bottom, GREEN, true, 1, 3, 5, 7, 8);
        check(Vision.detect(pixels, width, height, box, bottom, 0));
        Arrays.fill(pixels, 0xff131413);
        bars(pixels, width, bottom, RED, false, SAMPLE);
        check(Vision.detect(pixels, width, height, box, bottom, 0));
        Arrays.fill(pixels, 0xff131413);
        bars(pixels, width, bottom, 0xffaa444b, true, 5, 13, 23, 27);
        check(Vision.detect(pixels, width, height, box, bottom, 0), 5, 13, 23, 27);
        Arrays.fill(pixels, RED);
        check(Vision.detect(pixels, width, height, box, bottom, 0));
        Arrays.fill(pixels, 0xff555555);
        bars(pixels, width, bottom, RED, true, 5, 12);
        check(Vision.detect(pixels, width, height, box, bottom, 0));
        bars(pixels, width, bottom, RED, true, 0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11);
        check(Vision.detect(pixels, width, height, box, bottom, 0));
    }

    // Optional local check: pipe a landscape PNG/JPEG into this program with --frame.
    private static void frame(String[] args) throws Exception {
        BufferedImage input = ImageIO.read(System.in);
        if (input == null) throw new IllegalArgumentException("Expected a PNG/JPEG on standard input");
        int width = 1000, height = Math.round(input.getHeight() * 1000f / input.getWidth());
        BufferedImage frame = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        java.awt.Graphics2D g = frame.createGraphics();
        g.setRenderingHint(java.awt.RenderingHints.KEY_INTERPOLATION,
                java.awt.RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.drawImage(input, 0, 0, width, height, null);
        g.dispose();
        int[] pixels = frame.getRGB(0, 0, width, height, null, 0, width);
        for (boolean lower : new boolean[]{false, true}) {
            float[] box = Vision.defaults(lower);
            if (args.length == 5) {
                for (int i = 0; i < 4; i++) box[i] = Float.parseFloat(args[i + 1]);
            }
            int[] found = Vision.detect(pixels, width, height, box, lower, 0);
            System.out.print(lower ? "Lower " : "Upper ");
            for (int j = 0; j < found.length; j++) if (found[j] == 1) System.out.print(j + " ");
            System.out.println();
        }
    }

    public static void main(String[] args) throws Exception {
        if (args.length != 0 && args[0].equals("--frame")) {
            frame(args);
            return;
        }
        synthetic(1000, true);
        synthetic(1000, false);
        synthetic(2000, true);
        check(Vision.detect(null, 1000, 500, Vision.defaults(true), true, 0));
        check(Vision.detect(new int[2], 1000, 500, Vision.defaults(false), false, 0));
        check(Vision.detect(new int[500000], 500, 1000, Vision.defaults(false), false, 0));
        check(Vision.detect(new int[500000], 1000, 500, new float[4], false, 0));
        System.out.println("Vision synthetic checks passed.");
    }
}
