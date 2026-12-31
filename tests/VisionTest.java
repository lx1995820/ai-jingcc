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
        int width = args.length==2 ? Integer.parseInt(args[1]) : 1000;
        int height = Math.round(input.getHeight() * (float)width / input.getWidth());
        System.out.println(input.getWidth()+"x"+input.getHeight()+" -> "+width+"x"+height);
        BufferedImage frame = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        java.awt.Graphics2D g = frame.createGraphics();
        g.setRenderingHint(java.awt.RenderingHints.KEY_INTERPOLATION,
                java.awt.RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.drawImage(input, 0, 0, width, height, null);
        g.dispose();
        int[] pixels = frame.getRGB(0, 0, width, height, null, 0, width);
        for (boolean lower : new boolean[]{false, true}) {
            float[] box = Vision.defaults(lower, width, height);
            if (args.length == 5) {
                for (int i = 0; i < 4; i++) box[i] = Float.parseFloat(args[i + 1]);
            }
            int[] found = Vision.detect(pixels, width, height, box, lower, 0);
            System.out.print(lower ? "Lower " : "Upper ");
            for (int j = 0; j < found.length; j++) if (found[j] == 1) System.out.print(j + " ");
            System.out.println();
        }
    }

    private static void wideBoard() {
        // Measured bar centres only. Include seven bench bars and a solid avatar bar.
        final int[][] units = {{1331,403},{1803,422},{1249,531},{808,617},
            {870,715},{1056,729},{1239,765},{1422,764},{1605,706},{1779,773},{1967,740}};
        final int[][] bench = {{979,956},{1155,956},{1326,942},{1500,941},{1672,929},{1847,927},{2027,909}};
        for(int width : new int[]{1000,1024,2670}){
            int height=Math.round(width*1200f/2670);
            int[] pixels=new int[width*height];
            Arrays.fill(pixels,0xff9cb067);
            for(int[] pair:units) wideBar(pixels,width,pair[0],pair[1],true);
            for(int[] pair:bench) wideBar(pixels,width,pair[0],pair[1],true);
            wideBar(pixels,width,1410,369,false);
            check(Vision.detect(pixels,width,height,Vision.defaults(true,width,height),true,0),
                3,6,9,14,21,22,23,24,25,26,27);
            check(Vision.detect(pixels,width,height,Vision.defaults(false,width,height),false,0));
        }
        if (!Arrays.equals(Vision.defaults(true),Vision.defaults(true,1000,500)))
            throw new AssertionError("Non-matching aspect ratio changed");
    }

    private static void wideBar(int[] pixels, int width, int x, int y, boolean segmented) {
        float scale=width/2670f;
        int cx=Math.round(x*scale),cy=Math.round(y*scale);
        int half=Math.round(49*scale), rim=Math.round(11*scale), fill=Math.round(5*scale);
        for(int j=-rim;j<=rim;j++)for(int i=-half;i<=half;i++){
            boolean tick=segmented && i%Math.round(19*scale)==0;
            pixels[(cy+j)*width+cx+i]=Math.abs(j)>fill||tick?DARK:GREEN;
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
        wideBoard();
        check(Vision.detect(null, 1000, 500, Vision.defaults(true), true, 0));
        check(Vision.detect(new int[2], 1000, 500, Vision.defaults(false), false, 0));
        check(Vision.detect(new int[500000], 500, 1000, Vision.defaults(false), false, 0));
        check(Vision.detect(new int[500000], 1000, 500, new float[4], false, 0));
        System.out.println("Vision synthetic checks passed.");
    }
}
