package com.twinblade.coach;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.content.res.Configuration;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** A user-approved, non-restarting capture session. No pixels cross into the WebView. */
public final class CaptureService extends Service {
    private static final String CHANNEL = "twinblade.live";
    private static final String STOP = "com.twinblade.coach.STOP";
    private static final int NOTIFICATION = 108;
    private static CaptureService current;
    static volatile boolean running;

    private final Handler main = new Handler(Looper.getMainLooper());
    private SharedPreferences preferences;
    private LiveFrames frames;
    private OverlayPanel panel;
    private MediaProjection projection;
    private JSONObject config;
    private boolean closing;

    static void start(Activity context, int resultCode, Intent data, String config) {
        Intent request = new Intent(context, CaptureService.class)
                .putExtra("code", resultCode).putExtra("grant", data).putExtra("config", config);
        context.startForegroundService(request);
    }

    // These calls from MainActivity are serialized on the main looper.
    static void updateConfig(String json) {
        if (current != null && !current.closing) current.configure(json);
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || STOP.equals(intent.getAction()) || closing) {
            end();
            return START_NOT_STICKY;
        }
        if (projection != null) return START_NOT_STICKY;
        try {
            Notification note = createNotification();
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(NOTIFICATION, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
            } else {
                startForeground(NOTIFICATION, note);
            }
            Intent grant = intent.getParcelableExtra("grant");
            if (grant == null || !Settings.canDrawOverlays(this)) {
                end();
                return START_NOT_STICKY;
            }
            projection = getSystemService(MediaProjectionManager.class)
                    .getMediaProjection(intent.getIntExtra("code", 0), grant);
            if (projection == null) throw new IllegalStateException("No projection");
            preferences = getSharedPreferences("calibration", MODE_PRIVATE);
            projection.registerCallback(callback, main);
            frames = new LiveFrames(this, projection, main);
            panel = new OverlayPanel(this, main);
            configure(intent.getStringExtra("config"));
            panel.open();
            frames.resizeToDisplay();
            current = this;
            running = true;
            main.post(monitor);
        } catch (RuntimeException error) {
            fail(error);
        }
        return START_NOT_STICKY;
    }

    private Notification createNotification() {
        NotificationChannel channel = new NotificationChannel(CHANNEL, "对局分析", NotificationManager.IMPORTANCE_LOW);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
        int immutable = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent stop = PendingIntent.getService(this, 0,
                new Intent(this, CaptureService.class).setAction(STOP), immutable);
        PendingIntent open = PendingIntent.getActivity(this, 1,
                new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP), immutable);
        Notification.Builder builder = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_notification)
                .setContentTitle("双刃站位 · 正在分析对局")
                .setContentText("正在本机读取共享画面，点击可返回站位助手")
                .setContentIntent(open).setOngoing(true).setOnlyAlertOnce(true)
                .addAction(new Notification.Action.Builder(
                        android.graphics.drawable.Icon.createWithResource(this, R.drawable.ic_notification),
                        "停止共享", stop).build());
        if (Build.VERSION.SDK_INT >= 31)
            builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return builder.build();
    }

    private final MediaProjection.Callback callback = new MediaProjection.Callback() {
        @Override public void onStop() { end(); }
        @Override public void onCapturedContentResize(int width, int height) {
            if (closing) return;
            try {
                frames.resize(width, height);
            } catch (RuntimeException failure) {
                fail(failure);
            }
        }
        @Override public void onCapturedContentVisibilityChanged(boolean visible) {
            if (!closing) frames.setVisible(visible);
        }
    };

    @Override public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        if (closing || panel == null) return;
        try {
            // API 34+ tracks the shared app, which may be smaller than the display.
            if (Build.VERSION.SDK_INT < 34) frames.resizeToDisplay();
            panel.onRotation();
        } catch (RuntimeException failure) {
            fail(failure);
        }
    }

    private final Runnable monitor = new Runnable() {
        @Override public void run() {
            if (closing) return;
            if (!Settings.canDrawOverlays(CaptureService.this)) {
                end();
                return;
            }
            frames.checkStale();
            main.postDelayed(this, 500);
        }
    };

    private void configure(String json) {
        try {
            config = new JSONObject(json == null ? "{}" : json);
        } catch (JSONException invalid) {
            config = new JSONObject();
        }
        boolean bottom = config.optBoolean("bottom", true);
        frames.configure(bottom, Math.max(0, Math.min(2, config.optInt("color", 0))), savedBox(this, bottom));
        panel.setConfig(config.toString());
    }

    void setScouting(boolean enabled) {
        if (!closing) frames.setScouting(enabled);
    }

    void setBottom(boolean value) {
        if (closing) return;
        try {
            config.put("bottom", value);
            configure(config.toString());
        } catch (JSONException impossible) {
            throw new AssertionError(impossible);
        }
    }

    // Null indicates automatic layout. Use the captured content size, not the device size.
    static float[] savedBox(Context context, boolean bottom) {
        SharedPreferences preferences = context.getSharedPreferences("calibration", MODE_PRIVATE);
        try {
            JSONArray values = new JSONArray(preferences.getString(bottom ? "bottom" : "top", "[]"));
            if (values.length() == 4) {
                float[] box = new float[4];
                for (int i = 0; i < 4; i++) box[i] = (float) values.getDouble(i);
                if (valid(box)) return box;
            }
        } catch (JSONException ignored) { /* use the layout defaults */ }
        return null;
    }

    private static boolean valid(float[] box) {
        return box != null && box.length == 4 && box[0] >= 0 && box[1] >= 0
                && box[2] <= 1 && box[3] <= 1 && box[2] - box[0] >= .12f && box[3] - box[1] >= .09f;
    }

    void calibrate() {
        if (closing) return;
        if (!frames.isLandscape()) {
            Toast.makeText(this, "请在游戏横屏时校准", Toast.LENGTH_SHORT).show();
            return;
        }
        boolean bottom = config.optBoolean("bottom", true);
        frames.setCalibrating(true);
        float[] saved = savedBox(this, bottom);
        panel.calibrate(bottom, saved != null ? saved : frames.layoutDefaults(bottom));
    }

    void calibrationFinished(boolean bottom, float[] box) {
        if (closing) return;
        frames.setCalibrating(false);
        if (box == null) return;
        if (!valid(box)) {
            Toast.makeText(this, "校准范围过小，已保留原设置", Toast.LENGTH_SHORT).show();
            return;
        }
        JSONArray array = new JSONArray();
        for (float value : box) array.put(Float.valueOf(value));
        preferences.edit().putString(bottom ? "bottom" : "top", array.toString()).apply();
        configure(config.toString());
        Toast.makeText(this, "已保存这半边棋盘的校准", Toast.LENGTH_SHORT).show();
    }

    void publish(int[] cells) {
        if (!closing && panel != null) panel.push(cells);
    }

    void fail(RuntimeException error) {
        if (closing) return;
        Log.e("TwinBlade", "Capture stopped: " + error.getClass().getSimpleName());
        Toast.makeText(this, "无法继续共享，请检查悬浮窗和屏幕共享权限", Toast.LENGTH_SHORT).show();
        end();
    }

    void end() {
        if (closing) return;
        closeSession();
        stopSelf();
    }

    private void closeSession() {
        if (closing) return;
        closing = true;
        if (current == this) current = null;
        running = false;
        main.removeCallbacksAndMessages(null);
        if (frames != null) frames.close();
        if (projection != null) {
            projection.unregisterCallback(callback);
            try { projection.stop(); } catch (RuntimeException ignored) { }
            projection = null;
        }
        if (panel != null) panel.close();
        stopForeground(STOP_FOREGROUND_REMOVE);
    }

    @Override public void onDestroy() {
        closeSession();
        super.onDestroy();
    }
}
