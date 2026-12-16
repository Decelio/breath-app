package com.decelio.breath;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.location.ActivityRecognition;
import com.google.android.gms.location.ActivityTransition;
import com.google.android.gms.location.ActivityTransitionRequest;
import com.google.android.gms.location.DetectedActivity;
import com.google.android.gms.tasks.Tasks;

import org.json.JSONArray;

import java.util.ArrayList;
import java.util.List;

/** Starts/stops Android activity-transition detection and hands stored events to the web app. */
@CapacitorPlugin(name = "AutoDetect",
    permissions = { @Permission(alias = "activity", strings = { Manifest.permission.ACTIVITY_RECOGNITION }) })
public class AutoDetectPlugin extends Plugin {

    private PendingIntent pendingIntent() { return pendingIntent(getContext()); }

    static PendingIntent pendingIntent(Context ctx) {
        Intent i = new Intent(ctx, AutoDetectReceiver.class);
        i.setAction("com.decelio.breath.TRANSITIONS");
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
        return PendingIntent.getBroadcast(ctx, 42, i, flags);
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 29 && getPermissionState("activity") != PermissionState.GRANTED) {
            // On app start we only re-register; the permission is asked when the user turns the feature on.
            if (!Boolean.TRUE.equals(call.getBoolean("ask", Boolean.TRUE))) { call.reject("not_granted"); return; }
            requestPermissionForAlias("activity", call, "permCb");
            return;
        }
        register(call);
    }

    @PermissionCallback
    private void permCb(PluginCall call) {
        if (getPermissionState("activity") == PermissionState.GRANTED) register(call);
        else call.reject("Permission denied");
    }

    private void register(PluginCall call) {
        try {
            requestUpdates(getContext())
                .addOnSuccessListener(v -> { prefs(getContext()).edit().putBoolean("enabled", true).apply(); JSObject r = new JSObject(); r.put("started", true); call.resolve(r); })
                .addOnFailureListener(e -> call.reject(e.getMessage()));
        } catch (SecurityException e) { call.reject("Permission denied"); }
    }

    static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences(AutoDetectReceiver.PREFS, Context.MODE_PRIVATE); }

    /** Android forgets transition requests after a reboot or an app update, so BootReceiver calls this again. */
    @SuppressLint("MissingPermission")   // checked just below for Android 10+; older versions grant it at install
    static com.google.android.gms.tasks.Task<Void> requestUpdates(Context ctx) {
        if (Build.VERSION.SDK_INT >= 29 && ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) {
            return Tasks.forException(new SecurityException("not_granted"));
        }
        List<ActivityTransition> list = new ArrayList<>();
        int[] types = { DetectedActivity.WALKING, DetectedActivity.RUNNING, DetectedActivity.ON_BICYCLE, DetectedActivity.IN_VEHICLE };
        for (int t : types) {
            list.add(new ActivityTransition.Builder().setActivityType(t).setActivityTransition(ActivityTransition.ACTIVITY_TRANSITION_ENTER).build());
            list.add(new ActivityTransition.Builder().setActivityType(t).setActivityTransition(ActivityTransition.ACTIVITY_TRANSITION_EXIT).build());
        }
        return ActivityRecognition.getClient(ctx).requestActivityTransitionUpdates(new ActivityTransitionRequest(list), pendingIntent(ctx));
    }

    @PluginMethod
    public void stop(PluginCall call) {
        prefs(getContext()).edit().putBoolean("enabled", false).apply();
        try { ActivityRecognition.getClient(getContext()).removeActivityTransitionUpdates(pendingIntent()); } catch (SecurityException ignored) { }
        call.resolve();
    }

    /** Turn the "activity detected" notification on or off (read by the receiver). */
    @PluginMethod
    public void setNotify(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", Boolean.FALSE));
        SharedPreferences.Editor e = prefs(getContext()).edit().putBoolean("notify", on);
        // Notification texts in the user's language (the receiver runs while the app is closed).
        for (String k : new String[] { "title", "body", "walk", "run", "bike", "lang" }) { String v = call.getString(k); if (v != null) e.putString("t_" + k, v); }
        e.apply();
        call.resolve();
    }

    @PluginMethod
    public void getEvents(PluginCall call) {
        SharedPreferences sp = getContext().getSharedPreferences(AutoDetectReceiver.PREFS, Context.MODE_PRIVATE);
        JSObject r = new JSObject();
        try { r.put("events", new JSArray(sp.getString(AutoDetectReceiver.KEY, "[]"))); } catch (Exception e) { r.put("events", new JSArray()); }
        call.resolve(r);
    }

    @PluginMethod
    public void clearBefore(PluginCall call) {
        long before = (long) call.getDouble("t", 0.0).doubleValue();
        SharedPreferences sp = getContext().getSharedPreferences(AutoDetectReceiver.PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray arr = new JSONArray(sp.getString(AutoDetectReceiver.KEY, "[]")), keep = new JSONArray();
            for (int i = 0; i < arr.length(); i++) if (arr.getJSONObject(i).getLong("t") >= before) keep.put(arr.getJSONObject(i));
            sp.edit().putString(AutoDetectReceiver.KEY, keep.toString()).apply();
        } catch (Exception ignored) { }
        call.resolve();
    }
}
