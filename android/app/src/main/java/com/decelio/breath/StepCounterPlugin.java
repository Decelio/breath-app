package com.decelio.breath;

import android.Manifest;
import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Reads Android's hardware step counter (steps since the phone last rebooted).
 * The web app turns this into "steps today" by keeping a daily baseline.
 */
@CapacitorPlugin(
    name = "StepCounter",
    permissions = { @Permission(alias = "activity", strings = { Manifest.permission.ACTIVITY_RECOGNITION }) }
)
public class StepCounterPlugin extends Plugin implements SensorEventListener {

    private SensorManager sensorManager;
    private Sensor stepSensor;
    private float lastValue = -1f;

    @Override
    public void load() {
        Midnight.plan(getContext());   // with every start: Android drops alarms when the app is stopped by force
        sensorManager = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) stepSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
    }

    private boolean needsPermission() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q;
    }

    @PluginMethod
    public void isAvailable(PluginCall call) {
        JSObject r = new JSObject();
        r.put("available", stepSensor != null);
        call.resolve(r);
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (stepSensor == null) {
            call.reject("No step counter on this phone");
            return;
        }
        if (needsPermission() && getPermissionState("activity") != PermissionState.GRANTED) {
            requestPermissionForAlias("activity", call, "permissionCallback");
            return;
        }
        register(call);
    }

    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        if (getPermissionState("activity") == PermissionState.GRANTED) register(call);
        else call.reject("Permission denied");
    }

    private void register(PluginCall call) {
        try { StepWorker.schedule(getContext()); } catch (Exception ignored) { }
        StepMinutes.subscribe(getContext());
        sensorManager.unregisterListener(this);
        sensorManager.registerListener(this, stepSensor, SensorManager.SENSOR_DELAY_NORMAL);
        JSObject r = new JSObject();
        r.put("started", true);
        call.resolve(r);
    }

    /** Daily totals logged natively (also while Breath was closed). Reads the counter first so "today" is fresh. */
    @PluginMethod
    public void getDaily(PluginCall call) {
        getBridge().execute(() -> {
            JSObject r = new JSObject();
            try {
                // Always ask the sensor itself. Before 1.0.32 the value the open app remembered was written down with the time of NOW: after a night in the
                // background yesterday's evening was moved to today, more often in the app that Android lets sleep (the Dual copy). Two copies, two histories.
                long[] stamp = new long[1]; float v = StepWorker.read(getContext(), stamp);
                StepLog l = v >= 0 ? StepStore.record(getContext(), v, stamp[0], System.currentTimeMillis()) : StepStore.load(getContext());
                long now = System.currentTimeMillis();
                r.put("today", l.today(now));
                r.put("key", StepLog.dayKey(now, java.util.TimeZone.getDefault()));
                r.put("days", new JSObject(l.days.toString()));
                r.put("available", stepSensor != null);
                r.put("seen", new JSObject(l.seen.toString())); r.put("rejected", l.rejected); r.put("last", l.lastTime); r.put("raw", l.lastValue); r.put("boot", l.boot);
                r.put("first", getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).firstInstallTime);
                android.os.PowerManager pm = (android.os.PowerManager) getContext().getSystemService(Context.POWER_SERVICE); r.put("free", pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName()));
            } catch (Exception e) { r.put("today", 0); r.put("days", new JSObject()); }
            call.resolve(r);
        });
    }

    /** When the steps were taken: minute by minute from the phone's recorder, and in quarters of an hour from our own readings. */
    @PluginMethod
    public void getPieces(PluginCall call) {
        final long from = (long) call.getDouble("from", 0d).doubleValue();
        getBridge().execute(() -> {
            JSObject r = new JSObject();
            try { r.put("mins", StepMinutes.read(getContext(), from, System.currentTimeMillis())); r.put("marks", Walked.pieces(getContext())); r.put("state", StepMinutes.state(getContext())); } catch (Exception ignored) { }
            call.resolve(r);
        });
    }

    /** The web app passes goal, widget texts (in the user's language) and Health Connect's count for today. */
    @PluginMethod
    public void setWidget(PluginCall call) {
        android.content.SharedPreferences.Editor e = getContext().getSharedPreferences(StepsWidget.PREFS, android.content.Context.MODE_PRIVATE).edit();
        if (call.hasOption("goal")) e.putInt("goal", call.getInt("goal", 6000));
        if (call.hasOption("title")) e.putString("title", call.getString("title"));
        if (call.hasOption("sub")) e.putString("sub", call.getString("sub"));
        if (call.hasOption("hcToday")) { e.putInt("hcToday", call.getInt("hcToday", 0)); e.putString("hcDay", StepLog.dayKey(System.currentTimeMillis(), java.util.TimeZone.getDefault())); }
        e.apply();
        StepsWidget.update(getContext(), true);
        call.resolve();
    }

    @PluginMethod
    public void getSteps(PluginCall call) {
        JSObject r = new JSObject();
        r.put("steps", lastValue);
        call.resolve(r);
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        lastValue = event.values[0];
        long now = System.currentTimeMillis();
        StepLog l = StepStore.record(getContext(), lastValue, event.timestamp, now);
        JSObject d = new JSObject();
        d.put("steps", lastValue);
        d.put("today", l.today(now));
        d.put("key", StepLog.dayKey(now, java.util.TimeZone.getDefault()));
        notifyListeners("step", d);
        StepsWidget.update(getContext(), false);
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}

    @Override
    protected void handleOnDestroy() {
        if (sensorManager != null) sensorManager.unregisterListener(this);
    }
}
