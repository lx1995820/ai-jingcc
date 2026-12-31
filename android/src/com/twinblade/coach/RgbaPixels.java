package com.twinblade.coach;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.IntBuffer;

/** Pack RGBA bytes into ARGB integers, omitting any padding between scanlines. */
final class RgbaPixels {
    static void unpack(ByteBuffer bytes, int rowStride, int pixelStride,
                       int width, int height, int[] output) {
        if (pixelStride < 4 || rowStride < (width - 1) * pixelStride + 4 ||
                bytes.remaining() < (height - 1L) * rowStride + (width - 1L) * pixelStride + 4)
            throw new IllegalArgumentException("Invalid frame strides");
        ByteBuffer source = bytes.slice().order(ByteOrder.BIG_ENDIAN);
        int i = 0;
        if (pixelStride == 4 && rowStride % 4 == 0) {
            IntBuffer words = source.asIntBuffer();
            for (int y = 0; y < height; y++) {
                words.position(y * (rowStride / 4));
                words.get(output, i, width);
                i += width;
            }
            for (i = 0; i < width * height; i++) output[i] = Integer.rotateRight(output[i], 8);
        } else {
            for (int y = 0; y < height; y++) {
                for (int x = 0; x < width; x++) {
                    int rgba = source.getInt(y * rowStride + x * pixelStride);
                    output[i++] = Integer.rotateRight(rgba, 8);
                }
            }
        }
    }
}
