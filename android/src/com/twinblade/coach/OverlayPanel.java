package com.twinblade.coach;

import android.content.Context;
import android.graphics.Insets;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.drawable.GradientDrawable;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Handler;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.WindowManager.LayoutParams;
import android.view.WindowMetrics;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.Arrays;

/** A movable, touchable panel. Only the explicitly opened alignment sheet is full-screen. */
final class OverlayPanel {
    private final CaptureService owner;
    private final Handler main;
    private final Context context;
    private final WindowManager windows;
    private final LayoutParams layout;
    private final LinearLayout panel;
    private final WebView web;
    private CalibrationView calibration;
    private boolean expanded, loaded, closed, calibrationBottom;
    private String config = "{}";
    private int availableWidth, availableHeight;

    static Context displayContext(Context service) {
        if (Build.VERSION.SDK_INT < 30) return service;
        Display display = service.getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY);
        return service.createDisplayContext(display).createWindowContext(LayoutParams.TYPE_APPLICATION_OVERLAY, null);
    }

    OverlayPanel(CaptureService owner, Handler main) {
        this.owner = owner;
        this.main = main;
        context = displayContext(owner);
        windows = context.getSystemService(WindowManager.class);
        layout = new LayoutParams(0, 0, LayoutParams.TYPE_APPLICATION_OVERLAY,
                LayoutParams.FLAG_NOT_FOCUSABLE | LayoutParams.FLAG_NOT_TOUCH_MODAL
                        | LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.TRANSLUCENT);
        layout.gravity = Gravity.TOP | Gravity.LEFT;
        layout.setTitle("双刃站位");
        panel = new LinearLayout(context);
        panel.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(0xff0a101c);
        shape.setCornerRadius(dp(12));
        panel.setBackground(shape);
        panel.setClipToOutline(true);
        panel.addView(header(), -1, dp(28));
        web = new WebView(context);
        web.setBackgroundColor(0xff0a101c);
        web.setVerticalScrollBarEnabled(true);
        LocalClient.configure(web, "hud.html");
        web.setWebViewClient(new LocalClient(context, "hud.html") {
            @Override public void onPageFinished(WebView view, String url) {
                if (closed || !url.equals(ORIGIN + "hud.html")) return;
                loaded = true;
                setConfig(config);
            }

            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail details) {
                owner.end();
                return true;
            }
        });
        web.addJavascriptInterface(new HudBridge(), "Hud");
        panel.addView(web, new LinearLayout.LayoutParams(-1, 0, 1f));
    }

    private int dp(int size) {
        return Math.round(size * context.getResources().getDisplayMetrics().density);
    }

    private LinearLayout header() {
        LinearLayout row = new LinearLayout(context);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setBackgroundColor(0xff182636);
        TextView grip = new TextView(context);
        grip.setText("  ⠿  双刃");
        grip.setContentDescription("拖动双刃悬浮窗");
        grip.setGravity(Gravity.CENTER_VERTICAL);
        grip.setTextColor(0xff69efd3);
        grip.setTextSize(13);
        grip.setOnTouchListener(new View.OnTouchListener() {
            float x, y;
            @Override public boolean onTouch(View view, MotionEvent event) {
                if (event.getActionMasked() == MotionEvent.ACTION_DOWN) {
                    x = event.getRawX() - layout.x;
                    y = event.getRawY() - layout.y;
                } else if (event.getActionMasked() == MotionEvent.ACTION_MOVE) {
                    layout.x = Math.round(event.getRawX() - x);
                    layout.y = Math.round(event.getRawY() - y);
                    position();
                }
                return true;
            }
        });
        row.addView(grip, new LinearLayout.LayoutParams(0, -1, 1f));
        TextView exit = new TextView(context);
        exit.setText("停止");
        exit.setTextColor(0xffffaa96);
        exit.setTextSize(13);
        exit.setGravity(Gravity.CENTER);
        exit.setOnClickListener(view -> owner.end());
        row.addView(exit, dp(56), -1);
        return row;
    }

    void open() {
        measure();
        layout.x = dp(6);
        layout.y = dp(8);
        position();
        windows.addView(panel, layout);
        web.loadUrl(LocalClient.ORIGIN + "hud.html");
    }

    private void measure() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowMetrics metrics = windows.getCurrentWindowMetrics();
            Rect size = metrics.getBounds();
            Insets bars = metrics.getWindowInsets().getInsetsIgnoringVisibility(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            availableWidth = size.width() - bars.left - bars.right;
            availableHeight = size.height() - bars.top - bars.bottom;
        } else {
            DisplayMetrics metrics = new DisplayMetrics();
            windows.getDefaultDisplay().getMetrics(metrics);
            availableWidth = metrics.widthPixels;
            availableHeight = metrics.heightPixels - dp(24);
        }
        layout.width = Math.max(1, Math.min(availableWidth, dp(expanded ? 246 : 206)));
        layout.height = Math.max(1, Math.min(availableHeight, dp(28 + (expanded ? 280 : 108))));
    }

    private void position() {
        layout.x = Math.max(0, Math.min(layout.x, availableWidth - layout.width));
        layout.y = Math.max(0, Math.min(layout.y, availableHeight - layout.height));
        if (panel.isAttachedToWindow()) {
            try { windows.updateViewLayout(panel, layout); }
            catch (RuntimeException error) { owner.fail(error); }
        }
    }

    void onRotation() {
        if (calibration != null) finishCalibration(null);
        measure();
        position();
    }

    void calibrate(boolean bottom, float[] box) {
        if (closed || calibration != null) return;
        calibrationBottom = bottom;
        calibration = new CalibrationView(context, bottom, box, this::finishCalibration);
        LayoutParams full = new LayoutParams(-1, -1, LayoutParams.TYPE_APPLICATION_OVERLAY,
                LayoutParams.FLAG_NOT_FOCUSABLE | LayoutParams.FLAG_LAYOUT_IN_SCREEN
                        | LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        full.gravity = Gravity.TOP | Gravity.LEFT;
        if (Build.VERSION.SDK_INT >= 30) {
            full.setFitInsetsTypes(0);
            full.layoutInDisplayCutoutMode = LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        } else if (Build.VERSION.SDK_INT >= 28) {
            full.layoutInDisplayCutoutMode = LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        full.setTitle("双刃血条校准");
        panel.setVisibility(View.INVISIBLE);
        windows.addView(calibration, full);
    }

    private void finishCalibration(float[] box) {
        if (calibration == null || closed) return;
        remove(calibration);
        calibration = null;
        panel.setVisibility(View.VISIBLE);
        owner.calibrationFinished(calibrationBottom, box);
    }

    void setConfig(String json) {
        config = json;
        if (loaded && !closed)
            web.evaluateJavascript("window.setConfig && window.setConfig(" + json + ")", null);
    }

    void push(int[] cells) {
        if (loaded && !closed && calibration == null)
            web.evaluateJavascript("window.pushFrame && window.pushFrame(" + Arrays.toString(cells) + ")", null);
    }

    public final class HudBridge {
        private void dispatch(Runnable task) {
            main.post(() -> {
                if (closed) return;
                try { task.run(); }
                catch (RuntimeException failure) { owner.fail(failure); }
            });
        }

        @JavascriptInterface public void expand(boolean value) {
            dispatch(() -> {
                expanded = value;
                measure();
                position();
                web.scrollTo(0, 0);
            });
        }
        @JavascriptInterface public void calibrate() { dispatch(owner::calibrate); }
        @JavascriptInterface public void stop() { dispatch(owner::end); }
        @JavascriptInterface public void setScouting(boolean value) { dispatch(() -> owner.setScouting(value)); }
        @JavascriptInterface public void setBottom(boolean value) { dispatch(() -> owner.setBottom(value)); }
    }

    private void remove(View view) {
        if (view != null) {
            try { windows.removeViewImmediate(view); } catch (RuntimeException ignored) { }
        }
    }

    void close() {
        closed = true;
        remove(calibration);
        remove(panel);
        panel.removeView(web);
        web.removeJavascriptInterface("Hud");
        web.destroy();
    }
}
