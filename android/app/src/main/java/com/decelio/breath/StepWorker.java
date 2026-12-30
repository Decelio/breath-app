package com.decelio.breath;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;

import androidx.annotation.NonNull;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Every ~15 minutes, even when Breath is closed: read the step counter once and log it. */
public class StepWorker extends Worker {
    public StepWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    public static void schedule(Context ctx) {
        Midnight.plan(ctx);
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(StepWorker.class, 15, TimeUnit.MINUTES).build();
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork("breath_steps", ExistingPeriodicWorkPolicy.KEEP, req);
    }

    /** Once more in a few minutes, besides the regular runs. */
    static void soon(Context ctx, int minutes) {
        WorkManager.getInstance(ctx).enqueueUniqueWork("breath_soon", androidx.work.ExistingWorkPolicy.REPLACE, new androidx.work.OneTimeWorkRequest.Builder(StepWorker.class).setInitialDelay(minutes, TimeUnit.MINUTES).build());
    }

    /** Read the counter once (blocks up to 8 s). Returns -1 if unavailable. */
    static float readOnce(Context ctx) { return read(ctx, new long[1]); }
    /** The same, and when the last step was taken (nanoseconds since the phone started). */
    static float read(Context ctx, final long[] stamp) { return read(ctx, stamp, 8); }
    static float read(Context ctx, final long[] stamp, int seconds) {
        SensorManager sm = (SensorManager) ctx.getSystemService(Context.SENSOR_SERVICE);
        if (sm == null) return -1f;
        Sensor s = sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
        if (s == null) return -1f;
        final float[] v = { -1f };
        final CountDownLatch latch = new CountDownLatch(1);
        SensorEventListener l = new SensorEventListener() {
            @Override public void onSensorChanged(SensorEvent e) { v[0] = e.values[0]; stamp[0] = e.timestamp; latch.countDown(); }
            @Override public void onAccuracyChanged(Sensor sensor, int a) { }
        };
        try {
            sm.registerListener(l, s, SensorManager.SENSOR_DELAY_NORMAL);
            // some phones answer first with the number they remember: ask the sensor for what it still holds back, and wait a moment
            if (latch.await(seconds, TimeUnit.SECONDS) && sm.flush(l)) Thread.sleep(1200);
        } catch (Exception ignored) {
        } finally { sm.unregisterListener(l); }
        return v[0];
    }

    @NonNull @Override
    public Result doWork() {
        try {
            long[] stamp = new long[1]; float v = read(getApplicationContext(), stamp);
            if (v >= 0) StepStore.record(getApplicationContext(), v, stamp[0], System.currentTimeMillis());
            AutoDetectPlugin.keepAsking(getApplicationContext(), System.currentTimeMillis());
            StepStart.check(getApplicationContext(), v, stamp[0], System.currentTimeMillis());
            MoveReminder.check(getApplicationContext(), v, System.currentTimeMillis());
            StepMinutes.subscribe(getApplicationContext()); Midnight.plan(getApplicationContext());
            StepsWidget.update(getApplicationContext(), true);
            HandIn.run(getApplicationContext(), System.currentTimeMillis());
        } catch (SecurityException ignored) { }
        return Result.success();
    }
}
