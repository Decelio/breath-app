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

import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.util.ArrayList;
import java.util.List;

/** Starts/stops Android activity-transition detection and hands stored events to the web app. */
@CapacitorPlugin(name = "AutoDetect",
    permissions = { @Permission(alias = "activity", strings = { Manifest.permission.ACTIVITY_RECOGNITION }),
                    @Permission(alias = "location", strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }),
                    @Permission(alias = "background", strings = { Manifest.permission.ACCESS_BACKGROUND_LOCATION }) })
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
        // Opening Breath in the middle of a walk must not make Android forget that it began (1.0.56): ask anew only when somebody switched it on, or when there is a reason
        SharedPreferences sp = prefs(getContext()); long now = System.currentTimeMillis();
        if (Boolean.FALSE.equals(call.getBoolean("ask", Boolean.TRUE)) && sp.getBoolean("enabled", false) && !askAgain(now, sp.getLong("askAt", 0), sp.getBoolean("askOk", false), updatedAt(getContext()), bootedAt(now))) { JSObject r = new JSObject(); r.put("started", true); call.resolve(r); return; }
        try {
            requestUpdates(getContext())
                .addOnCompleteListener(r -> note(getContext(), r))
                .addOnSuccessListener(v -> { prefs(getContext()).edit().putBoolean("enabled", true).apply(); JSObject r = new JSObject(); r.put("started", true); call.resolve(r); })
                .addOnFailureListener(e -> call.reject(e.getMessage()));
        } catch (SecurityException e) { call.reject("Permission denied"); }
    }

    static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences(AutoDetectReceiver.PREFS, Context.MODE_PRIVATE); }

    /** What became of our last request, for StepWorker and for the page "Step check". */
    static void note(Context ctx, com.google.android.gms.tasks.Task<Void> r) {
        Exception e = r.isSuccessful() ? null : r.getException();
        prefs(ctx).edit().putLong("askAt", System.currentTimeMillis()).putBoolean("askOk", r.isSuccessful()).putString("askErr", e == null ? "" : String.valueOf(e.getMessage())).apply();
    }

    static long updatedAt(Context ctx) { try { return ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).lastUpdateTime; } catch (Exception e) { return 0; } }

    /** Google's service forgets us when Breath is updated, and it may do so a moment after we asked. So: once more when the last request failed, was made around an update, or is half a day old. */
    static boolean askAgain(long now, long at, boolean ok, long updated, long booted) { return at <= 0 || at > now || !ok || at < updated + 90_000L || at < booted || now - at > 12 * 3600_000L; }
    /** A restart makes Android forget us too, and some phones never tell an app about it. */
    static long bootedAt(long now) { return now - android.os.SystemClock.elapsedRealtime(); }

    /** Blocks; called by StepWorker about every quarter of an hour. */
    static void keepAsking(Context ctx, long now) {
        SharedPreferences sp = prefs(ctx);
        if (!sp.getBoolean("enabled", false) || AutoTrackService.running || !askAgain(now, sp.getLong("askAt", 0), sp.getBoolean("askOk", false), updatedAt(ctx), bootedAt(now))) return;
        ask(ctx, now);
    }

    /** Blocks up to 20 seconds. */
    static void ask(Context ctx, long now) {
        com.google.android.gms.tasks.Task<Void> r = requestUpdates(ctx);
        try { Tasks.await(r, 20, java.util.concurrent.TimeUnit.SECONDS); } catch (Exception ignored) { }
        if (r.isComplete()) note(ctx, r);
    }

    /** For the page that shows what the phone noticed. */
    @PluginMethod
    public void state(PluginCall call) {
        SharedPreferences sp = prefs(getContext()); JSObject r = new JSObject();
        r.put("enabled", sp.getBoolean("enabled", false)); r.put("askAt", sp.getLong("askAt", 0)); r.put("askOk", sp.getBoolean("askOk", false)); r.put("askErr", sp.getString("askErr", ""));
        r.put("updated", updatedAt(getContext())); r.put("refused", sp.getString("refused", ""));
        // why does one copy of Breath get no routes and the other does (Dual)? Permission, battery limits, second profile, recordings Android broke off
        r.put("fine", ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED);
        r.put("always", AutoTrackService.allowed(getContext())); r.put("gps", sp.getBoolean("gps", false)); r.put("user", android.os.Process.myUid() / 100000);
        { android.os.PowerManager pm = (android.os.PowerManager) getContext().getSystemService(Context.POWER_SERVICE); r.put("free", pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName())); }   // needed to begin by the steps with the app closed
        r.put("stepGo", sp.getString("stepGo", "")); r.put("rescued", sp.getInt("rescued", 0)); r.put("rescuedAt", sp.getLong("rescuedAt", 0));
        if (Build.VERSION.SDK_INT >= 28) { android.app.usage.UsageStatsManager u = (android.app.usage.UsageStatsManager) getContext().getSystemService(Context.USAGE_STATS_SERVICE); if (u != null) r.put("bucket", u.getAppStandbyBucket()); }
        call.resolve(r);
    }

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
        // After the update of 29 December Google's service said "ok" to every request and stayed silent until the phone was restarted. So the old request is
        // taken back first and its address thrown away: the service gets a new one instead of the one it may still hold in a bad state (1.0.56).
        final PendingIntent old = pendingIntent(ctx);
        return ActivityRecognition.getClient(ctx).removeActivityTransitionUpdates(old).continueWithTask(x -> { old.cancel(); return ActivityRecognition.getClient(ctx).requestActivityTransitionUpdates(new ActivityTransitionRequest(list), pendingIntent(ctx)); });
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
        for (String k : new String[] { "title", "body", "walk", "run", "bike", "lang", "gpsTitle", "gpsBody", "gpsChannel" }) { String v = call.getString(k); if (v != null) e.putString("t_" + k, v); }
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

    // ---------- automatic route recording ----------

    /** Turn automatic GPS on/off. Turning it on asks for location "while using", then "all the time" (Android 10+). */
    @PluginMethod
    public void setGps(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", Boolean.FALSE));
        prefs(getContext()).edit().putBoolean("gps", on).apply();
        if (!on) { AutoTrackService.end(getContext(), null); JSObject r = new JSObject(); r.put("granted", false); call.resolve(r); return; }
        if (getPermissionState("location") != PermissionState.GRANTED) { requestPermissionForAlias("location", call, "gpsFineCb"); return; }
        askBackground(call);
    }

    @PermissionCallback
    private void gpsFineCb(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) { JSObject r = new JSObject(); r.put("granted", false); r.put("missing", "location"); call.resolve(r); return; }
        askBackground(call);
    }

    private void askBackground(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 29 && getPermissionState("background") != PermissionState.GRANTED) { requestPermissionForAlias("background", call, "gpsBgCb"); return; }
        JSObject r = new JSObject(); r.put("granted", true); call.resolve(r);
    }

    @PermissionCallback
    private void gpsBgCb(PluginCall call) {
        JSObject r = new JSObject(); boolean ok = AutoTrackService.allowed(getContext());
        r.put("granted", ok); if (!ok) r.put("missing", "background"); call.resolve(r);
    }

    @PluginMethod
    public void gpsState(PluginCall call) {
        JSObject r = new JSObject(); r.put("on", prefs(getContext()).getBoolean("gps", false)); r.put("granted", AutoTrackService.allowed(getContext())); call.resolve(r);
    }

    /** Finished recordings: [{ name, kind, start, end, pts: [[lat, lon, speed, accuracy, time], ...] }] */
    @PluginMethod
    public void getTracks(PluginCall call) {
        AutoTrackService.rescue(getContext());
        JSArray out = new JSArray(); String ours = prefs(getContext()).getString("stepGo", "");
        File dir = new File(getContext().getFilesDir(), AutoTrackService.DIR);
        File[] files = dir.listFiles((d, n) -> n.startsWith("done_") && n.endsWith(".csv"));
        if (files != null) for (File f : files) {
            try {
                String[] p = f.getName().replace(".csv", "").split("_");   // done, start, end, kind
                JSObject o = new JSObject(); o.put("name", f.getName()); o.put("start", Long.parseLong(p[1])); o.put("end", Long.parseLong(p[2])); o.put("kind", p[3]); o.put("late", StepStart.isOurs(ours, Long.parseLong(p[1])));
                JSONArray pts = new JSONArray();
                try (BufferedReader r = new BufferedReader(new FileReader(f))) {
                    String line;
                    while ((line = r.readLine()) != null) {
                        String[] c = line.split(",");
                        if (AutoTrackService.lineTime(line) == 0) continue;   // cut off in the middle: one bad line used to lose the whole route
                        JSONArray q = new JSONArray(); q.put(Double.parseDouble(c[1])); q.put(Double.parseDouble(c[2])); q.put(Double.parseDouble(c[4])); q.put(Double.parseDouble(c[3])); q.put(Long.parseLong(c[0]));
                        pts.put(q);
                    }
                }
                o.put("pts", pts); out.put(o);
            } catch (Exception ignored) { }
        }
        JSObject r = new JSObject(); r.put("tracks", out); call.resolve(r);
    }

    @PluginMethod
    public void deleteTrack(PluginCall call) {
        String n = call.getString("name", "");
        if (n != null && n.startsWith("done_") && !n.contains("/")) { File f = new File(new File(getContext().getFilesDir(), AutoTrackService.DIR), n); if (f.exists()) f.delete(); }
        call.resolve();
    }

    /** Deletes recordings older than the given time (they were used or are too old to matter). */
    @PluginMethod
    public void clearTracksBefore(PluginCall call) {
        long t = call.getLong("t", 0L);
        File[] files = new File(getContext().getFilesDir(), AutoTrackService.DIR).listFiles((d, n) -> n.startsWith("done_"));
        if (files != null) for (File f : files) { try { if (Long.parseLong(f.getName().split("_")[2]) < t) f.delete(); } catch (Exception ignored) { } }
        call.resolve();
    }
}
