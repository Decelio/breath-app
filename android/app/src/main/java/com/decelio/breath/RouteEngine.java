package com.decelio.breath;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;

import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationResult;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;

/**
 * One place that listens to the phone's position. Google's location service comes first; when it is missing or stays silent
 * (some phones, some battery savers), the GPS chip itself is asked too, so a walk is never left without a route.
 */
class RouteEngine {
    interface Out { void fix(Location l, String source); }

    private static final long SILENT_MS = 9000;
    private final Context ctx;
    private final Out out;
    private final Handler h = new Handler(Looper.getMainLooper());
    private FusedLocationProviderClient fused;
    private LocationManager lm;
    private boolean raw, on;
    private long lastFused, startedAt, every;

    RouteEngine(Context ctx, Out out) { this.ctx = ctx.getApplicationContext(); this.out = out; }

    static boolean fine(Context c) { return ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED; }
    static boolean coarse(Context c) { return fine(c) || ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED; }
    static boolean play(Context c) {
        try { return GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(c) == ConnectionResult.SUCCESS; } catch (Exception e) { return false; }
    }

    private final LocationCallback cb = new LocationCallback() {
        @Override public void onLocationResult(@NonNull LocationResult r) {
            for (Location l : r.getLocations()) { if (!on) return; if (!l.hasAccuracy() || l.getAccuracy() <= 60) lastFused = SystemClock.elapsedRealtime(); out.fix(l, "google"); }
        }
    };
    private final LocationListener chip = new LocationListener() {
        @Override public void onLocationChanged(@NonNull Location l) {
            if (on && SystemClock.elapsedRealtime() - lastFused > 4000) out.fix(l, "chip");   // only while Google's service is silent
        }
        @Override public void onProviderEnabled(@NonNull String p) { }
        @Override public void onProviderDisabled(@NonNull String p) { }
        @Override public void onStatusChanged(String p, int s, Bundle b) { }   // called by Android 9 and older
    };
    private final Runnable watch = new Runnable() {
        @Override public void run() {
            if (!on) return;
            if (!raw && SystemClock.elapsedRealtime() - Math.max(lastFused, startedAt) > SILENT_MS + every) askChip();
            h.postDelayed(this, 3000);
        }
    };

    @SuppressLint("MissingPermission")   // checked on the first line
    boolean start(long everyMs) {
        if (on) return true;
        if (!coarse(ctx)) return false;
        on = true; every = everyMs; startedAt = SystemClock.elapsedRealtime(); lastFused = 0; raw = false;
        boolean ok = false;
        if (play(ctx)) {
            try {
                fused = LocationServices.getFusedLocationProviderClient(ctx);
                LocationRequest q = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, everyMs).setMinUpdateIntervalMillis(everyMs / 2)
                    .setMaxUpdateDelayMillis(0).setWaitForAccurateLocation(false).build();
                fused.requestLocationUpdates(q, cb, Looper.getMainLooper()); ok = true;
            } catch (Exception e) { fused = null; }
        }
        if (!ok) askChip();
        h.postDelayed(watch, 3000);
        return true;
    }

    /** Ask less or more often without a gap: Google's service replaces the old request of the same callback. */
    @SuppressLint("MissingPermission")
    void pace(long everyMs) {
        if (!on || everyMs == every) return;
        every = everyMs;
        try {
            if (fused != null) fused.requestLocationUpdates(new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, everyMs).setMinUpdateIntervalMillis(everyMs / 2)
                .setMaxUpdateDelayMillis(0).setWaitForAccurateLocation(false).build(), cb, Looper.getMainLooper());
            if (raw && lm != null) { if (fused != null && SystemClock.elapsedRealtime() - lastFused < SILENT_MS + everyMs) { lm.removeUpdates(chip); raw = false; } else lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, everyMs, 0, chip, Looper.getMainLooper()); }
        } catch (Exception ignored) { }
    }

    @SuppressLint("MissingPermission")
    private void askChip() {
        if (raw || !fine(ctx)) return;
        try {
            lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
            if (lm != null && lm.getAllProviders().contains(LocationManager.GPS_PROVIDER)) { lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, Math.max(1000, every), 0, chip, Looper.getMainLooper()); raw = true; }
        } catch (Exception ignored) { }
    }

    void stop() {
        on = false; h.removeCallbacks(watch);
        try { if (fused != null) fused.removeLocationUpdates(cb); } catch (Exception ignored) { }
        try { if (lm != null) lm.removeUpdates(chip); } catch (Exception ignored) { }
        fused = null; lm = null; raw = false;
    }

    /** The last place the phone knows, so the map opens where you are instead of somewhere else. */
    @SuppressLint("MissingPermission")
    static Location last(Context c) {
        if (!coarse(c)) return null;
        Location best = null;
        try {
            LocationManager m = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
            if (m != null) for (String p : m.getProviders(true)) { Location l = m.getLastKnownLocation(p); if (l != null && (best == null || l.getTime() > best.getTime())) best = l; }
        } catch (Exception ignored) { }
        return best;
    }
}
