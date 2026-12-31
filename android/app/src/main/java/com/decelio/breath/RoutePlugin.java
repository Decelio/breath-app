package com.decelio.breath;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.location.Location;
import android.location.LocationManager;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.location.LocationManagerCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.common.api.ResolvableApiException;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.LocationSettingsRequest;
import com.google.android.gms.location.Priority;

/** Breath's own route recorder (BreathRoute): the position while the tracker is open, the recording service, and a check of everything it needs. */
@CapacitorPlugin(name = "BreathRoute", permissions = {
    @Permission(alias = "location", strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }) })
public class RoutePlugin extends Plugin {
    private RouteEngine warm;

    @Override public void load() { RouteService.live = (l, src, line) -> notifyListeners("fix", json(l, src, line)); }

    private static JSObject json(Location l, String src, int line) {
        JSObject o = new JSObject(); o.put("t", l.getTime()); o.put("la", l.getLatitude()); o.put("lo", l.getLongitude());
        o.put("acc", l.hasAccuracy() ? l.getAccuracy() : 99); o.put("v", l.hasSpeed() ? l.getSpeed() : -1); if (l.hasAltitude()) o.put("alt", l.getAltitude());
        o.put("src", src); o.put("line", line); return o;
    }

    /** Asks for the location permission if needed; tells apart "exact" and "approximate". */
    @PluginMethod public void ask(PluginCall call) {
        if (RouteEngine.fine(getContext())) { granted(call); return; }
        requestPermissionForAlias("location", call, "askCb");
    }
    @PermissionCallback private void askCb(PluginCall call) { granted(call); }
    private void granted(PluginCall call) { JSObject o = new JSObject(); o.put("fine", RouteEngine.fine(getContext())); o.put("coarse", RouteEngine.coarse(getContext())); o.put("on", locationOn()); call.resolve(o); }

    private boolean locationOn() { LocationManager m = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE); return m != null && LocationManagerCompat.isLocationEnabled(m); }

    /** Position updates while the tracker is open but nothing is being recorded yet. */
    @PluginMethod public void warm(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", true));
        getActivity().runOnUiThread(() -> {
            if (!on) { if (warm != null) warm.stop(); warm = null; call.resolve(); return; }
            if (warm == null) warm = new RouteEngine(getContext(), (l, s) -> notifyListeners("fix", json(l, s, 0)));
            JSObject o = new JSObject(); o.put("ok", warm.start(1000)); if (!o.optBoolean("ok")) warm = null;
            Location l = RouteEngine.last(getContext()); if (l != null) o.put("last", json(l, "last", 0));
            call.resolve(o);
        });
    }

    @PluginMethod public void start(PluginCall call) {
        if (!RouteEngine.coarse(getContext())) { call.reject("permission"); return; }
        try {
            RouteService.lastError = "";
            RouteService.begin(getContext(), call.getString("kind", "walk"), call.getLong("start", System.currentTimeMillis()), call.getString("title", "Breath"), call.getString("text", ""), call.getLong("every", 1000L), call.getString("stillT", ""), call.getString("stillB", ""));
            getActivity().runOnUiThread(() -> { if (warm != null) { warm.stop(); warm = null; } });
            call.resolve();
        } catch (Exception e) { RouteService.lastError = "start:" + e.getClass().getSimpleName(); call.reject(RouteService.lastError); }
    }

    @PluginMethod public void pause(PluginCall call) { RouteService.mark(getContext(), true, call.getLong("base", System.currentTimeMillis())); call.resolve(); }
    @PluginMethod public void resume(PluginCall call) { RouteService.mark(getContext(), false, call.getLong("base", System.currentTimeMillis())); call.resolve(); }
    @PluginMethod public void stop(PluginCall call) { RouteService.end(getContext()); call.resolve(); }

    /** Everything recorded from line "from" on (lines as text; see RouteLog). */
    @PluginMethod public void lines(PluginCall call) {
        JSArray a = new JSArray(); for (String s : RouteLog.read(RouteService.file(getContext()), call.getInt("from", 0))) a.put(s);
        JSObject o = new JSObject(); o.put("lines", a); call.resolve(o);
    }

    @PluginMethod public void state(PluginCall call) {
        Context c = getContext(); JSObject o = new JSObject();
        o.put("active", RouteService.prefs(c).getBoolean("active", false)); o.put("running", RouteService.running);
        o.put("kind", RouteService.prefs(c).getString("kind", "walk")); o.put("start", RouteService.prefs(c).getLong("start", 0)); o.put("paused", RouteService.prefs(c).getBoolean("paused", false));
        o.put("fine", RouteEngine.fine(c)); o.put("coarse", RouteEngine.coarse(c)); o.put("bg", AutoTrackService.allowed(c)); o.put("on", locationOn()); o.put("play", RouteEngine.play(c));
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        o.put("battery", pm != null && pm.isIgnoringBatteryOptimizations(c.getPackageName())); o.put("saver", pm != null && pm.isPowerSaveMode());
        try { android.app.ActivityManager am = (android.app.ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE); o.put("restricted", Build.VERSION.SDK_INT >= 28 && am != null && am.isBackgroundRestricted()); } catch (Exception e) { o.put("restricted", false); }   // 1.0.59: "allowed in the background" and "free of battery saving" are two things
        o.put("error", RouteService.lastError); o.put("android", Build.VERSION.SDK_INT); o.put("phone", Build.MANUFACTURER + " " + Build.MODEL);
        Location l = RouteEngine.last(c); if (l != null) { o.put("lastAcc", l.getAccuracy()); o.put("lastAge", (System.currentTimeMillis() - l.getTime()) / 1000); }
        call.resolve(o);
    }

    /** Starts the service again if Android stopped it in the middle of a recording. */
    @PluginMethod public void revive(PluginCall call) {
        if (RouteService.prefs(getContext()).getBoolean("active", false) && !RouteService.running) {
            try { getContext().startForegroundService(new Intent(getContext(), RouteService.class).setAction("go")); } catch (Exception e) { RouteService.lastError = "revive:" + e.getClass().getSimpleName(); }
        }
        call.resolve();
    }

    /** The small system window "turn on location"; the settings page when that isn't possible. */
    @PluginMethod public void turnOn(PluginCall call) {
        LocationSettingsRequest q = new LocationSettingsRequest.Builder().addLocationRequest(new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 1000).build()).setAlwaysShow(true).build();
        try {
            LocationServices.getSettingsClient(getActivity()).checkLocationSettings(q).addOnSuccessListener(r -> call.resolve()).addOnFailureListener(e -> {
                try { if (e instanceof ResolvableApiException) { ((ResolvableApiException) e).startResolutionForResult(getActivity(), 4721); call.resolve(); return; } } catch (Exception ignored) { }
                page(Settings.ACTION_LOCATION_SOURCE_SETTINGS); call.resolve(); });
        } catch (Exception e) { page(Settings.ACTION_LOCATION_SOURCE_SETTINGS); call.resolve(); }
    }

    /** The list where Breath can be taken off battery saving. */
    @PluginMethod public void batteryPage(PluginCall call) { page(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS); call.resolve(); }

    private void page(String action) { try { getActivity().startActivity(new Intent(action)); } catch (Exception ignored) { } }

    @Override protected void handleOnDestroy() { if (warm != null) warm.stop(); RouteService.live = null; super.handleOnDestroy(); }
}
