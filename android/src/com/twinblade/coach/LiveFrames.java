package com.twinblade.coach;

import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.SystemClock;
import android.util.DisplayMetrics;
import android.view.WindowManager;

/** The UI thread owns projection geometry. Only the worker acquires and closes images. */
final class LiveFrames {
    private static final int[] EMPTY = new int[28];
    private final CaptureService owner;
    private final MediaProjection projection;
    private final Handler main;
    private final HandlerThread thread = new HandlerThread("TwinBlade-Vision");
    private final Handler worker;
    private VirtualDisplay display;
    private volatile ImageReader reader;
    private volatile boolean visible = true, calibrating;
    private final Scouting scouting = new Scouting();
    private long lastSent;
    private int[] pixels;
    private long lastSample;
    private Scouting.Params lastSnapshot;
    private int failedFrames;

    LiveFrames(CaptureService owner, MediaProjection projection, Handler main) {
        this.owner = owner;
        this.projection = projection;
        this.main = main;
        thread.start();
        worker = new Handler(thread.getLooper());
    }

    void configure(boolean bottom, int color, float[] box) { scouting.configure(bottom, color, box); }
    void setScouting(boolean enabled) { scouting.setEnabled(enabled); }
    void setVisible(boolean value) {
        visible = value;
        if (!value) publishEmpty();
    }
    private void publishEmpty() {
        if (scouting.snapshot() != null && !calibrating) owner.publish(EMPTY);
    }
    void setCalibrating(boolean value) { calibrating = value; }
    float[] layoutDefaults(boolean bottom) {
        ImageReader r = reader;
        return r == null ? Vision.defaults(bottom) : Vision.defaults(bottom, r.getWidth(), r.getHeight());
    }
    boolean isLandscape() {
        ImageReader r = reader;
        return visible && r != null && r.getWidth() > r.getHeight();
    }

    void resizeToDisplay() {
        WindowManager windows = OverlayPanel.displayContext(owner).getSystemService(WindowManager.class);
        if (Build.VERSION.SDK_INT >= 30) {
            Rect bounds = windows.getMaximumWindowMetrics().getBounds();
            resize(bounds.width(), bounds.height());
        } else {
            DisplayMetrics metrics = new DisplayMetrics();
            windows.getDefaultDisplay().getRealMetrics(metrics);
            resize(metrics.widthPixels, metrics.heightPixels);
        }
    }

    void resize(int width, int height) {
        if (width <= 0 || height <= 0) return;
        float scale = Math.min(1f, 1024f / Math.max(width, height));
        int w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
        int dpi = owner.getResources().getConfiguration().densityDpi;
        ImageReader previous = reader;
        if (previous != null && previous.getWidth() == w && previous.getHeight() == h) return;
        ImageReader next = ImageReader.newInstance(w, h, PixelFormat.RGBA_8888, 3);
        try {
            next.setOnImageAvailableListener(this::consume, worker);
            if (display == null) {
                display = projection.createVirtualDisplay("TwinBlade", w, h, dpi,
                        DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, next.getSurface(), null, main);
                if (display == null) throw new IllegalStateException("Virtual display unavailable");
            } else {
                display.setSurface(null);
                display.resize(w, h, dpi);
                display.setSurface(next.getSurface());
            }
            reader = next;
        } catch (RuntimeException failure) {
            retire(next);
            throw failure;
        }
        if (previous != null) retire(previous);
        publishEmpty();
    }

    private void consume(ImageReader source) {
        if (source != reader) return;
        Scouting.Params snapshot = scouting.snapshot();
        if (snapshot != lastSnapshot) {
            lastSnapshot = snapshot;
            failedFrames = 0;
        }
        // Keep draining the projection while idle, without touching the pixel buffer.
        try (Image image = source.acquireLatestImage()) {
            if (image == null || !scouting.accepts(snapshot) || calibrating || !visible) return;
            long now = SystemClock.elapsedRealtime();
            if (now - lastSample < 270) return;
            lastSample = now;
            int w = image.getWidth(), h = image.getHeight();
            int[] cells = EMPTY;
            if (w > h && w == source.getWidth() && h == source.getHeight()) {
                if (pixels == null || pixels.length != w * h) pixels = new int[w * h];
                Image.Plane plane = image.getPlanes()[0];
                RgbaPixels.unpack(plane.getBuffer(), plane.getRowStride(), plane.getPixelStride(), w, h, pixels);
                if (!scouting.accepts(snapshot)) return;
                float[] box = snapshot.box != null ? snapshot.box : Vision.defaults(snapshot.bottom, w, h);
                cells = Vision.detect(pixels, w, h, box, snapshot.bottom, snapshot.color);
            }
            failedFrames = 0;
            int[] result = cells;
            main.post(() -> {
                if (source != reader || !scouting.accepts(snapshot) || !visible || calibrating) return;
                lastSent = SystemClock.elapsedRealtime();
                owner.publish(result);
            });
        } catch (RuntimeException failure) {
            if (source == reader && scouting.accepts(snapshot) && ++failedFrames == 4)
                main.post(() -> {
                    if (source == reader && scouting.accepts(snapshot)) owner.fail(failure);
                });
        }
    }

    void checkStale() {
        if (!visible || SystemClock.elapsedRealtime() - lastSent > 1100) publishEmpty();
    }

    // Queue close behind any frame in progress. Closing an ImageReader from
    // another thread while native pixel storage is in use can invalidate it.
    private void retire(ImageReader source) {
        source.setOnImageAvailableListener(null, null);
        worker.post(source::close);
    }

    void close() {
        ImageReader old = reader;
        reader = null;
        if (display != null) {
            try { display.release(); } catch (RuntimeException ignored) { }
            display = null;
        }
        if (old != null) retire(old);
        worker.post(() -> pixels = null);
        thread.quitSafely();
    }
}
