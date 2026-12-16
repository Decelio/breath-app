package com.decelio.breath;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Low-rate accelerometer + gyroscope, used only to correct GPS error.
 *
 * Both sensors are sampled at SENSOR_DELAY_NORMAL (~5 Hz) to keep battery use small.
 * We never integrate acceleration into a position (that drifts badly). Instead we report:
 *   still     - the phone is not being carried anywhere (accelerometer variance is tiny)
 *   motion    - how strongly it is moving, 0..1, used to widen or narrow the GPS filter
 *   turning   - gyroscope rate, so the filter can loosen on corners instead of cutting them
 */
@CapacitorPlugin(name = "Motion")
public class MotionPlugin extends Plugin implements SensorEventListener {

    private SensorManager sm;
    private Sensor accel, gyro;
    private static final int N = 32;                 // ~6 seconds of samples at 5 Hz
    private final float[] mag = new float[N];
    private int idx = 0, filled = 0;
    private float turn = 0f;
    private boolean running = false;

    @Override
    public void load() {
        sm = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        if (sm != null) {
            accel = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            gyro = sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
        }
    }

    @PluginMethod
    public void start(PluginCall call) {
        JSObject r = new JSObject();
        if (sm == null || accel == null) { r.put("started", false); call.resolve(r); return; }
        if (!running) {
            sm.registerListener(this, accel, SensorManager.SENSOR_DELAY_NORMAL);
            if (gyro != null) sm.registerListener(this, gyro, SensorManager.SENSOR_DELAY_NORMAL);
            running = true;
        }
        idx = 0; filled = 0; turn = 0f;
        r.put("started", true); r.put("gyro", gyro != null);
        call.resolve(r);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (running && sm != null) { sm.unregisterListener(this); running = false; }
        call.resolve();
    }

    /** Current motion summary. The web app calls this once a second while tracking. */
    @PluginMethod
    public void read(PluginCall call) {
        JSObject r = new JSObject();
        if (filled < 8) { r.put("ready", false); call.resolve(r); return; }
        int n = filled;
        float mean = 0f;
        for (int i = 0; i < n; i++) mean += mag[i];
        mean /= n;
        float var = 0f;
        for (int i = 0; i < n; i++) { float d = mag[i] - mean; var += d * d; }
        float sd = (float) Math.sqrt(var / n);          // m/s^2 of movement around gravity
        r.put("ready", true);
        r.put("sd", sd);
        r.put("still", sd < 0.18f);                      // phone resting on a table / in a still pocket
        r.put("motion", Math.min(1f, sd / 3.0f));
        r.put("turning", turn);
        call.resolve(r);
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        if (e.sensor.getType() == Sensor.TYPE_ACCELEROMETER) {
            float m = (float) Math.sqrt(e.values[0] * e.values[0] + e.values[1] * e.values[1] + e.values[2] * e.values[2]);
            mag[idx] = m;
            idx = (idx + 1) % N;
            if (filled < N) filled++;
        } else if (e.sensor.getType() == Sensor.TYPE_GYROSCOPE) {
            float g = (float) Math.sqrt(e.values[0] * e.values[0] + e.values[1] * e.values[1] + e.values[2] * e.values[2]);
            turn = turn * 0.8f + g * 0.2f;               // smoothed turn rate, rad/s
        }
    }

    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) { }

    @Override
    protected void handleOnDestroy() { if (sm != null) sm.unregisterListener(this); }
}
