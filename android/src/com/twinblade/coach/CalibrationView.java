package com.twinblade.coach;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.Build;
import android.view.DisplayCutout;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsets;

/** Transparent, screen-coordinate calibration layer for the four rows of HP bars. */
public final class CalibrationView extends View {
    public interface Result { void finish(float[] box); }

    private static final int INK = 0xff0a101c, MINT = 0xff69efd3;
    private static final int IDLE = -1, MOVE = 4, BUTTON = 5;
    private static final String[] LABELS = {"取消", "重置", "保存"};
    private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF panel = new RectF();
    private final RectF[] buttons = {new RectF(), new RectF(), new RectF()};
    private final boolean bottom;
    private final Result callback;
    private final float[] box, initial = new float[4];
    private final float[] span = {0, 0, 1, 1};
    private final float leftLimit, rightLimit;
    private int insetL, insetT, insetR, insetB;
    private float unit, minY, maxY, startX, startY;
    private int drag = IDLE, pointer = -1;
    private boolean done;

    public CalibrationView(Context context, boolean bottom, float[] box, Result callback) {
        super(context);
        this.bottom = bottom;
        this.callback = callback;
        this.box = valid(box) ? box.clone() : Vision.defaults(bottom);
        // Include stagger, perspective and half a bar in the draggable bounds.
        float left = 0, right = 1;
        for (int row = 0; row < 4; row++) {
            float x = Vision.xAt(span, row, 0, bottom);
            float end = Vision.xAt(span, row, 6, bottom);
            float half = (end - x) * .34f / 6;
            left = Math.min(left, x - half);
            right = Math.max(right, end + half);
        }
        leftLimit = left;
        rightLimit = right;
        setContentDescription("血条校准，拖动四角缩放，拖动中间平移");
    }

    private static boolean valid(float[] b) {
        return b != null && b.length == 4 && b[0] >= 0 && b[1] >= 0
                && b[2] <= 1 && b[3] <= 1 && b[2] - b[0] >= .12f && b[3] - b[1] >= .09f;
    }

    @Override public WindowInsets onApplyWindowInsets(WindowInsets insets) {
        insetL = insets.getSystemWindowInsetLeft();
        insetT = insets.getSystemWindowInsetTop();
        insetR = insets.getSystemWindowInsetRight();
        insetB = insets.getSystemWindowInsetBottom();
        if (Build.VERSION.SDK_INT >= 28) {
            DisplayCutout cutout = insets.getDisplayCutout();
            if (cutout != null) {
                insetL = Math.max(insetL, cutout.getSafeInsetLeft());
                insetT = Math.max(insetT, cutout.getSafeInsetTop());
                insetR = Math.max(insetR, cutout.getSafeInsetRight());
                insetB = Math.max(insetB, cutout.getSafeInsetBottom());
            }
        }
        layoutControls();
        return insets;
    }

    @Override protected void onSizeChanged(int w, int h, int oldW, int oldH) {
        layoutControls();
    }

    private void layoutControls() {
        int width = getWidth() - insetL - insetR, height = getHeight() - insetT - insetB;
        if (width <= 0 || height <= 0) return;
        unit = Math.min(getResources().getDisplayMetrics().density,
                Math.min(width / 530f, height / 305f));
        float u = unit, center = insetL + width * .5f, half = Math.min(width * .5f - 8*u, 308*u);
        float top = bottom ? insetT + 8*u : insetT + height - 68*u;
        panel.set(center - half, top, center + half, top + 60*u);
        for (int i = 0; i < 3; i++) {
            float end = panel.right - (8 + 68 * (2 - i)) * u;
            buttons[i].set(end - 62*u, top + 6*u, end, top + 54*u);
        }
        minY = ((bottom ? panel.bottom : insetT) + 14*u) / getHeight();
        maxY = ((bottom ? getHeight() - insetB : panel.top) - 14*u) / getHeight();
        keepVisible();
        invalidate();
    }

    private static float clamp(float value, float min, float max) {
        return Math.max(min, Math.min(value, max));
    }

    private void keepVisible() {
        float l = (insetL + 18*unit) / getWidth();
        float r = 1 - (insetR + 18*unit) / getWidth();
        float w = clamp(box[2] - box[0], .121f, (r-l) / (rightLimit-leftLimit));
        float h = clamp(box[3] - box[1], .091f, maxY-minY);
        box[0] = clamp(box[0], l - w*leftLimit, r - w*rightLimit);
        box[1] = clamp(box[1], minY, maxY-h);
        box[2] = box[0] + w;
        box[3] = box[1] + h;
    }

    private float x(int row, int col) {
        return Vision.xAt(box, row, col, bottom) * getWidth();
    }

    private float y(int row) { return Vision.yAt(box, row) * getHeight(); }

    private float halfWidth(int row) { return (x(row, 1) - x(row, 0)) * .34f; }

    private float grip(int row, int col) {
        return x(row, col) + (col == 0 ? -1 : 1) * (halfWidth(row) + 9*unit);
    }

    @Override protected void onDraw(Canvas canvas) {
        if (unit <= 0) return;
        canvas.drawColor(0x560a101c);
        float u = unit;
        for (int row = 0; row < 4; row++) {
            float hw = halfWidth(row), cy = y(row);
            float hh = Math.min(5*u, Math.min((y(1)-y(0)) * .19f, hw * .28f));
            for (int col = 0; col < 7; col++) {
                float cx = x(row, col);
                pen.setStyle(Paint.Style.STROKE);
                pen.setStrokeWidth(3*u);
                pen.setColor(0x990a101c);
                canvas.drawRoundRect(cx-hw, cy-hh, cx+hw, cy+hh, u, u, pen);
                pen.setStrokeWidth(1.3f*u);
                pen.setColor(MINT);
                canvas.drawRoundRect(cx-hw, cy-hh, cx+hw, cy+hh, u, u, pen);
                canvas.drawLine(cx, cy-hh-3*u, cx, cy-hh, pen);
                canvas.drawLine(cx, cy+hh, cx, cy+hh+3*u, pen);
                if ((row == 0 || row == 3) && (col == 0 || col == 6)) {
                    float gx = grip(row, col);
                    boolean active = drag == row / 3 * 2 + col / 6;
                    pen.setStyle(Paint.Style.FILL);
                    pen.setColor(INK);
                    canvas.drawCircle(gx, cy, 8*u, pen);
                    pen.setColor(MINT);
                    canvas.drawCircle(gx, cy, (active ? 7 : 5.5f)*u, pen);
                }
            }
        }

        pen.setStyle(Paint.Style.FILL);
        pen.setColor(0xf50a101c);
        canvas.drawRoundRect(panel, 15*u, 15*u, pen);
        pen.setTextAlign(Paint.Align.LEFT);
        pen.setTextSize(15*u);
        pen.setFakeBoldText(true);
        pen.setColor(MINT);
        canvas.drawText(bottom ? "血条校准  ·  对手在下" : "血条校准  ·  对手在上",
                panel.left + 16*u, panel.top + 24*u, pen);
        pen.setFakeBoldText(false);
        pen.setTextSize(12*u);
        pen.setColor(0xffe0e8f4);
        canvas.drawText("拖四角缩放，拖中间平移，让小框对准血条中心",
                panel.left + 16*u, panel.top + 45*u, pen);
        pen.setTextAlign(Paint.Align.CENTER);
        pen.setTextSize(15*u);
        for (int i = 0; i < 3; i++) {
            RectF b = buttons[i];
            pen.setColor(i == 2 ? MINT : 0xff1b283b);
            if (drag == BUTTON + i) pen.setAlpha(160);
            canvas.drawRoundRect(b, 10*u, 10*u, pen);
            pen.setColor(i == 2 ? INK : 0xffffffff);
            canvas.drawText(LABELS[i], b.centerX(), b.centerY() - (pen.ascent()+pen.descent())/2, pen);
        }
    }

    private int hit(float px, float py) {
        for (int i = 0; i < 3; i++) if (buttons[i].contains(px, py)) return BUTTON + i;
        int best = MOVE;
        float radius = 24*unit;
        for (int i = 0; i < 4; i++) {
            int row = i / 2 * 3, col = i % 2 * 6;
            float distance = (float) Math.hypot(px - grip(row, col), py - y(row));
            if (distance < radius) {
                best = i;
                radius = distance;
            }
        }
        return best;
    }

    private void adjust(float px, float py) {
        float dx = (px-startX)/getWidth(), dy = (py-startY)/getHeight();
        System.arraycopy(initial, 0, box, 0, 4);
        if (drag == MOVE) {
            box[0] += dx; box[2] += dx;
            box[1] += dy; box[3] += dy;
        } else {
            int row = drag / 2 * 3;
            // Invert the same row transform used by the detector, including half a bar.
            float a = Vision.xAt(span, row, 0, bottom);
            float b = Vision.xAt(span, row, 6, bottom);
            float half = (b-a) * .34f / 6;
            if (drag % 2 == 0) box[0] = Math.min(box[2]-.121f, box[0] + dx/(1-a+half));
            else box[2] = Math.max(box[0]+.121f, box[2] + dx/(b+half));
            if (row == 0) box[1] = clamp(box[1]+dy, minY, box[3]-.091f);
            else box[3] = clamp(box[3]+dy, box[1]+.091f, maxY);
        }
        keepVisible();
    }

    @Override public boolean onTouchEvent(MotionEvent event) {
        if (done || unit <= 0) return true;
        int action = event.getActionMasked();
        if (action == MotionEvent.ACTION_DOWN) {
            pointer = event.getPointerId(0);
            startX = event.getX(); startY = event.getY();
            drag = hit(startX, startY);
            System.arraycopy(box, 0, initial, 0, 4);
        } else if (action == MotionEvent.ACTION_CANCEL) {
            if (drag != IDLE) System.arraycopy(initial, 0, box, 0, 4);
            drag = IDLE;
        } else if (drag != IDLE) {
            int index = event.findPointerIndex(pointer);
            if (index < 0 || (action == MotionEvent.ACTION_POINTER_UP
                    && event.getActionIndex() != index)) return true;
            float px = event.getX(index), py = event.getY(index);
            if (drag <= MOVE) adjust(px, py);
            if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_POINTER_UP) {
                int choice = drag;
                drag = IDLE;
                if (choice >= BUTTON && hit(px, py) == choice) {
                    if (choice == BUTTON + 1) {
                        System.arraycopy(Vision.defaults(bottom, getWidth(), getHeight()), 0, box, 0, 4);
                        keepVisible();
                    } else {
                        done = true;
                        callback.finish(choice == BUTTON ? null : box.clone());
                    }
                }
            }
        }
        invalidate();
        return true;
    }
}
