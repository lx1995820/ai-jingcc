package com.twinblade.coach;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Insets;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;
import java.util.Arrays;

public final class MainActivity extends Activity {
    private static final int PICK_IMAGE = 1, OVERLAY = 2, NOTIFY = 3, SHARE = 4;
    private WebView browser;
    private ValueCallback<Uri[]> picker;
    private String config = "{}";
    private boolean starting;
    private Boolean lastRunning;
    private int session;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout layout = new FrameLayout(this);
        layout.setBackgroundColor(0xff0a101c);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            layout.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        browser = new WebView(this);
        browser.setBackgroundColor(0xff0a101c);
        LocalClient.configure(browser, "index.html");
        browser.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                        FileChooserParams params) {
                if (picker != null) {
                    callback.onReceiveValue(null);
                    return true;
                }
                picker = callback;
                try {
                    Intent open = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivityForResult(open, PICK_IMAGE);
                } catch (RuntimeException unavailable) {
                    finishPick(null);
                    Toast.makeText(MainActivity.this, "无法打开图片选择器", Toast.LENGTH_SHORT).show();
                }
                return true;
            }
        });
        browser.addJavascriptInterface(new NativeBridge(), "Native");
        layout.addView(browser, -1, -1);
        setContentView(layout);
        browser.loadUrl(LocalClient.ORIGIN + "index.html");
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
    }

    private void finishPick(Uri uri) {
        ValueCallback<Uri[]> callback = picker;
        picker = null;
        if (callback != null) callback.onReceiveValue(uri == null ? null : new Uri[] {uri});
    }

    private void back() {
        browser.evaluateJavascript("typeof window.handleBack==='function' && !!window.handleBack()", result -> {
            if (!"true".equals(result) && !isFinishing() && !isDestroyed()) {
                if (CaptureService.running) moveTaskToBack(true);
                else finish();
            }
        });
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { back(); }

    public final class NativeBridge {
        @JavascriptInterface public String detect(String dataUrl, boolean bottom, int color) {
            String prefix = "data:image/jpeg;base64,";
            if (dataUrl == null || !dataUrl.startsWith(prefix) || dataUrl.length() > 3 * 1024 * 1024
                    || color < 0 || color > 2) return "[]";
            Bitmap image = null;
            try {
                byte[] bytes = Base64.decode(dataUrl.substring(prefix.length()), Base64.DEFAULT);
                BitmapFactory.Options opts = new BitmapFactory.Options();
                opts.inJustDecodeBounds = true;
                BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
                int w = opts.outWidth, h = opts.outHeight;
                if (h < 180 || w <= h || w > 1024 || !"image/jpeg".equals(opts.outMimeType)) return "[]";
                opts.inJustDecodeBounds = false;
                opts.inPreferredConfig = Bitmap.Config.ARGB_8888;
                image = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
                if (image == null) return "[]";
                int[] pixels = new int[w * h];
                image.getPixels(pixels, 0, w, 0, 0, w, h);
                float[] box = CaptureService.savedBox(MainActivity.this, bottom);
                if (box == null) box = Vision.defaults(bottom, w, h);
                return Arrays.toString(Vision.detect(pixels, w, h, box, bottom, color));
            } catch (RuntimeException | OutOfMemoryError ignored) {
                return "[]";
            } finally {
                if (image != null) image.recycle();
            }
        }

        @JavascriptInterface public void startCapture(String json) {
            runOnUiThread(() -> {
                if (isDestroyed() || isFinishing() || starting) return;
                config = json;
                if (CaptureService.running) {
                    CaptureService.updateConfig(config);
                    showState(true, "实时分析已在运行");
                    return;
                }
                starting = true;
                session++;
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("共享游戏画面")
                        .setMessage("需要悬浮窗显示建议，并通过系统屏幕共享在本机分析画面。"
                                + "请优先只共享回放或目标应用。若系统只能共享全屏，切换到其他应用前请先停止。"
                                + "检测仅估算血条占位，请先用回放校准，并遵守游戏规则。"
                                + "可随时在悬浮窗或本应用里停止。")
                        .setPositiveButton("继续", (d, which) -> requestOverlay())
                        .setNegativeButton("取消", (d, which) -> cancel("已取消共享"))
                        .setOnCancelListener(d -> cancel("已取消共享"))
                        .show();
            });
        }

        @JavascriptInterface public boolean isRunning() { return CaptureService.running; }

        @JavascriptInterface public void updateConfig(String json) {
            runOnUiThread(() -> {
                config = json;
                if (CaptureService.running) CaptureService.updateConfig(config);
            });
        }

        @JavascriptInterface public void stopCapture() {
            runOnUiThread(() -> {
                stopService(new Intent(MainActivity.this, CaptureService.class));
                cancel("已停止实时分析");
            });
        }
    }

    private void requestOverlay() {
        if (Settings.canDrawOverlays(this)) {
            requestNotification();
            return;
        }
        try {
            startActivityForResult(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + getPackageName())), OVERLAY);
        } catch (RuntimeException unavailable) {
            cancel("请在系统设置中允许双刃站位显示悬浮窗");
        }
    }

    private void requestNotification() {
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && !getPreferences(MODE_PRIVATE).getBoolean("askedNotification", false)) {
            getPreferences(MODE_PRIVATE).edit().putBoolean("askedNotification", true).apply();
            requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, NOTIFY);
        } else requestShare();
    }

    @Override public void onRequestPermissionsResult(int request, String[] names, int[] results) {
        super.onRequestPermissionsResult(request, names, results);
        // Android permits screen sharing without notification drawer access.
        if (request == NOTIFY && starting) requestShare();
    }

    private void requestShare() {
        try {
            MediaProjectionManager manager = getSystemService(MediaProjectionManager.class);
            startActivityForResult(manager.createScreenCaptureIntent(), SHARE);
        } catch (RuntimeException unavailable) {
            cancel("系统无法启动屏幕共享");
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK_IMAGE) {
            Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
            try {
                if (uri != null && "content".equals(uri.getScheme())) {
                    String mime = getContentResolver().getType(uri);
                    if (mime != null && mime.startsWith("image/")) {
                        finishPick(uri);
                        return;
                    }
                }
            } catch (RuntimeException inaccessible) {
                Toast.makeText(this, "无法打开这张图片", Toast.LENGTH_SHORT).show();
            }
            finishPick(null);
        } else if (request == OVERLAY && starting) {
            if (Settings.canDrawOverlays(this)) requestNotification();
            else cancel("需要悬浮窗权限才能在游戏内显示建议");
        } else if (request == SHARE && starting) {
            if (result != RESULT_OK || data == null) {
                cancel("未授权屏幕共享");
                return;
            }
            try {
                CaptureService.start(this, result, data, config);
                awaitService(session, 24);
            } catch (RuntimeException failed) {
                cancel("无法启动实时分析，请重新授权");
            }
        }
    }

    private void awaitService(int id, int remaining) {
        if (!starting || id != session || browser == null) return;
        if (CaptureService.running) {
            starting = false;
            CaptureService.updateConfig(config);
            showState(true, "已启动，请切换到游戏");
        } else if (remaining > 0) {
            browser.postDelayed(() -> awaitService(id, remaining - 1), 250);
        } else {
            stopService(new Intent(this, CaptureService.class));
            cancel("共享未能启动，请检查系统权限");
        }
    }

    private void cancel(String reason) {
        session++;
        starting = false;
        showState(false, reason);
    }

    private void showState(boolean active, String message) {
        if (browser == null) return;
        lastRunning = active;
        browser.evaluateJavascript("window.onCaptureState && window.onCaptureState("
                + active + "," + JSONObject.quote(message) + ")", null);
    }

    private final Runnable sync = new Runnable() {
        @Override public void run() {
            boolean active = CaptureService.running;
            if (!starting && lastRunning != null && active != lastRunning)
                showState(active, active ? "正在实时分析" : "屏幕共享已结束");
            browser.postDelayed(this, 1000);
        }
    };

    @Override protected void onResume() {
        super.onResume();
        if (lastRunning == null) lastRunning = CaptureService.running;
        browser.onResume();
        browser.postDelayed(sync, 500);
    }

    @Override protected void onPause() {
        browser.removeCallbacks(sync);
        browser.onPause();
        super.onPause();
    }

    @Override protected void onDestroy() {
        finishPick(null);
        session++;
        ((FrameLayout) browser.getParent()).removeView(browser);
        browser.removeJavascriptInterface("Native");
        browser.destroy();
        browser = null;
        super.onDestroy();
    }
}
