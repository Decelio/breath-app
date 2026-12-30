package com.decelio.breath;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationResult;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;

import java.io.File;
import java.io.FileWriter;
import java.util.Locale;

/**
 * Records the route of a walk, run or ride that Android detected on its own (Breath can be closed).
 * Started by AutoDetectReceiver when a walk/run/bike begins and stopped when it ends. Points go to
 * files/autotrack/cur_START_KIND.csv while recording, and are renamed done_START_END_KIND.csv when
 * finished; the app picks them up next time it opens. Safety stops: 4 hours, or 12 minutes without moving.
 */
public class AutoTrackService extends Service {
    static final String CHANNEL = "breath_autotrack";
    static final String DIR = "autotrack";
    static final int NOTIF_ID = 4711;
    static volatile boolean running;
    /** Name of the file being written right now; every other cur_ file was left behind when Android ended Breath in the middle of a recording. */
    static volatile String writing;
    private static final long MAX_MS = 4 * 60 * 60 * 1000L, IDLE_MS = 12 * 60 * 1000L;

    private FusedLocationProviderClient client;
    private LocationCallback callback;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private File current;
    private String kind;
    private long start, lastMove, until;

    /** Both "while using" and "all the time" location are needed to record without the app open. */
    static boolean allowed(Context ctx) {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return false;
        return Build.VERSION.SDK_INT < 29 || ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    /** false = not started: switched off, not allowed, recorded by hand, or refused by Android. */
    static boolean begin(Context ctx, String kind) {
        if (!AutoDetectPlugin.prefs(ctx).getBoolean("gps", false) || !allowed(ctx) || RouteService.running) return false;   // already being recorded by hand
        try { ContextCompat.startForegroundService(ctx, new Intent(ctx, AutoTrackService.class).setAction("start").putExtra("kind", kind).putExtra("at", System.currentTimeMillis())); return true; }
        catch (Exception e) { AutoDetectPlugin.prefs(ctx).edit().putString("refused", System.currentTimeMillis() + " " + e.getClass().getSimpleName()).apply(); return false; }   // Android may refuse in rare cases (battery saver); the activity is then saved as an estimate
    }

    static void end(Context ctx, String kind) {
        try { ctx.startService(new Intent(ctx, AutoTrackService.class).setAction("stop").putExtra("kind", kind)); } catch (Exception ignored) { }
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? "stop" : intent.getAction(), k = intent == null ? null : intent.getStringExtra("kind");
        if ("start".equals(action)) {
            // Android ended us in the middle and starts us again with the same order (1.0.49): go on in a second file, but not hours later
            if ((flags & START_FLAG_REDELIVERY) != 0 && System.currentTimeMillis() - intent.getLongExtra("at", 0) > MAX_MS) { if (current == null) stopSelf(); return START_NOT_STICKY; }
            if (current != null && k != null && k.equals(kind)) return START_REDELIVER_INTENT;   // already recording this
            if (current != null) finish(false);                                            // switched e.g. from walking to cycling
            if (!startRecording(k)) { stopSelf(); return START_NOT_STICKY; }
            return START_REDELIVER_INTENT;
        } else if (current == null || k == null || k.equals(kind)) {
            finish(true);
        }
        return START_NOT_STICKY;
    }

    @SuppressLint("MissingPermission")   // checked in allowed()
    private boolean startRecording(String k) {
        if (!allowed(this)) return false;   // Android 14 refuses a location service without the permission
        Notification n = notification(k);
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(NOTIF_ID, n);
        } catch (Exception e) { return false; }
        kind = k == null ? "walk" : k; start = System.currentTimeMillis(); lastMove = start; until = 0;
        File dir = new File(getFilesDir(), DIR); if (!dir.exists() && !dir.mkdirs()) return false;
        rescue(this);
        writing = "cur_" + start + "_" + kind + ".csv";
        current = new File(dir, "cur_" + start + "_" + kind + ".csv");
        client = LocationServices.getFusedLocationProviderClient(this);
        callback = new LocationCallback() {
            @Override public void onLocationResult(@NonNull LocationResult r) { for (Location l : r.getLocations()) write(l); }
        };
        LocationRequest req = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 3000).setMinUpdateIntervalMillis(2000).setMinUpdateDistanceMeters(3).build();
        try { client.requestLocationUpdates(req, callback, Looper.getMainLooper()); } catch (SecurityException e) { current = null; writing = null; return false; }
        handler.postDelayed(watchdog, 60_000); running = true;
        return true;
    }

    private final Runnable watchdog = new Runnable() {
        @Override public void run() {
            long now = System.currentTimeMillis();
            if (current == null) return;
            if (now - lastMove > IDLE_MS) { until = lastMove; finish(true); return; }   // the twelve minutes of standing are not part of the walk (1.0.56)
            if (now - start > MAX_MS) { finish(true); return; }
            handler.postDelayed(this, 60_000);
        }
    };

    private void write(Location l) {
        if (current == null) return;
        if (l.hasSpeed() && l.getSpeed() > 0.7f) lastMove = System.currentTimeMillis();
        try (FileWriter w = new FileWriter(current, true)) {
            w.write(String.format(Locale.ROOT, "%d,%.6f,%.6f,%.1f,%.2f\n", l.getTime(), l.getLatitude(), l.getLongitude(),
                l.hasAccuracy() ? l.getAccuracy() : 99f, l.hasSpeed() ? l.getSpeed() : -1f));
        } catch (Exception ignored) { }
    }

    private void finish(boolean stopService) {
        handler.removeCallbacks(watchdog);
        if (client != null && callback != null) { try { client.removeLocationUpdates(callback); } catch (Exception ignored) { } }
        if (current != null && current.exists()) {
            if (current.length() > 0) current.renameTo(new File(current.getParentFile(), "done_" + start + "_" + (until > start ? until : System.currentTimeMillis()) + "_" + kind + ".csv"));
            else current.delete();
        }
        current = null; client = null; callback = null; running = false; writing = null;
        if (stopService) {
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
        }
    }

    /** The time in a line "time,lat,lon,accuracy,speed", or 0 when the line was cut off while it was written. */
    static long lineTime(String line) {
        String[] c = line == null ? new String[0] : line.split(",");
        if (c.length < 5) return 0;
        try { Double.parseDouble(c[1]); Double.parseDouble(c[2]); Double.parseDouble(c[3]); Double.parseDouble(c[4]); return Long.parseLong(c[0].trim()); } catch (NumberFormatException e) { return 0; }
    }

    /** cur_START_KIND.csv whose last point is at `last` -> done_START_LAST_KIND.csv; null when there is nothing in it worth keeping. */
    static String doneName(String cur, long last) {
        String[] p = cur.replace(".csv", "").split("_");
        if (p.length != 3) return null;
        try { long st = Long.parseLong(p[1]); return last > st ? "done_" + st + "_" + last + "_" + p[2] + ".csv" : null; } catch (NumberFormatException e) { return null; }
    }

    /**
     * 1.0.49: when Android ended Breath during a recording (battery limits, a second copy of the app), its file kept the name cur_ and nobody ever read it:
     * the walk was then saved as an estimate without a route. Such files are finished here with the time of their last point.
     */
    static synchronized int rescue(Context ctx) {
        File[] files = new File(ctx.getFilesDir(), DIR).listFiles((d, n) -> n.startsWith("cur_") && n.endsWith(".csv"));
        int n = 0; if (files == null) return 0;
        for (File f : files) {
            if (f.getName().equals(writing)) continue;
            long last = 0;
            try (java.io.BufferedReader r = new java.io.BufferedReader(new java.io.FileReader(f))) { String l; while ((l = r.readLine()) != null) last = Math.max(last, lineTime(l)); } catch (Exception e) { continue; }
            String to = doneName(f.getName(), last);
            if (to == null) f.delete(); else if (f.renameTo(new File(f.getParentFile(), to))) n++;
        }
        if (n > 0) { SharedPreferences sp = AutoDetectPlugin.prefs(ctx); sp.edit().putInt("rescued", sp.getInt("rescued", 0) + n).putLong("rescuedAt", System.currentTimeMillis()).apply(); }
        return n;
    }

    @Override public void onDestroy() { if (current != null) finish(false); super.onDestroy(); }

    private Notification notification(String k) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        SharedPreferences sp = AutoDetectPlugin.prefs(this);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, sp.getString("t_gpsChannel", "Automatic route recording"), NotificationManager.IMPORTANCE_LOW));
        }
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent pi = PendingIntent.getActivity(this, 8, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String name = sp.getString("t_" + (k == null ? "walk" : k), k == null ? "walk" : k);
        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_tracking)
            .setContentTitle(sp.getString("t_gpsTitle", "Breath is recording your route").replace("{k}", name))
            .setContentText(sp.getString("t_gpsBody", "It stops by itself when you stop moving."))
            .setOngoing(true).setSilent(true).setContentIntent(pi)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE).build();   // Android 12 holds such a notification back for ten seconds otherwise
    }
}
