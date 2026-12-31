package com.twinblade.coach;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Arrays;

public final class RgbaPixelsTest {
    public static void main(String[] args) {
        int cases = 0;
        for (int stride : new int[] {4, 5, 8}) {
            for (int padding : new int[] {0, 1, 16, 64}) {
                for (boolean direct : new boolean[]{true, false}) {
                    check(stride, padding, direct);
                    cases++;
                }
            }
        }
        System.out.println(cases + " RGBA layouts verified, including truncated final row protection.");
    }

    private static void check(int stride, int padding, boolean direct) {
        int w = 53, h = 37, offset = 7, row = w * stride + padding;
        int[] reference = new int[w * h];
        int[] pixels = new int[w * h];
        int length = offset + (h - 1) * row + (w - 1) * stride + 4;
        ByteBuffer bytes = direct ? ByteBuffer.allocateDirect(length) : ByteBuffer.allocate(length);
        bytes.position(offset);
        bytes.order(ByteOrder.LITTLE_ENDIAN);
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                int r = x + 10, g = y + 80, b = x * 3 + 30, a = 255 - y;
                int at = offset + y * row + x * stride;
                bytes.put(at, (byte) r);
                bytes.put(at + 1, (byte) g);
                bytes.put(at + 2, (byte) b);
                bytes.put(at + 3, (byte) a);
                reference[y * w + x] = (a << 24) | (r << 16) | (g << 8) | b;
            }
        }
        RgbaPixels.unpack(bytes, row, stride, w, h, pixels);
        if (bytes.position() != offset || !Arrays.equals(pixels, reference))
            throw new AssertionError("Invalid conversion");
        bytes.limit(length - 1);
        try {
            RgbaPixels.unpack(bytes, row, stride, w, h, pixels);
            throw new AssertionError("Truncated source was accepted");
        } catch (IllegalArgumentException expected) {
            // No pixel reads permitted after the last fully mapped source byte.
        }
    }
}
