package com.decelio.breath;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;

import java.io.File;

/**
 * Records the route of an activity the person started. It lives outside the app's screen: with the phone in a pocket and the screen off
 * it keeps writing every position to a file, and Breath reads that file when it is opened again.
 */
public class RouteService extends Service {
    static final String PREFS = "breath_route", CHANNEL = "breath_route";
    static final int NOTIF_ID = 4720, STILL_ID = 4721;
    interface Live { void fix(Location l, String source, int line); }
    static volatile Live live;                 // the open app, if there is one
    static volatile boolean running;
    static volatile String lastError = "";
    private static int lines;

    private RouteEngine engine;
    private final StillGuard still = new StillGuard();
    private PowerManager.WakeLock wake;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static File file(Context c) { return new File(c.getFilesDir(), "route_live.csv"); }

    static void begin(Context c, String kind, long start, String title, String text, long every, String stillTitle, String stillText) {
        file(c).delete(); lines = 0;
        prefs(c).edit().putBoolean("active", true).putString("kind", kind).putLong("start", start).putBoolean("paused", false).putLong("base", start)
            .putLong("every", every).putString("title", title).putString("text", text).putString("stillT", stillTitle).putString("stillB", stillText).apply();
        RouteLog.append(file(c), "R," + start); lines = 1;
        c.startForegroundService(new Intent(c, RouteService.class).setAction("go"));
    }

    static void mark(Context c, boolean pause, long base) {
        if (!prefs(c).getBoolean("active", false)) return;
        prefs(c).edit().putBoolean("paused", pause).putLong("base", base).apply();
        if (RouteLog.append(file(c), (pause ? "P," : "R,") + System.currentTimeMillis())) lines++;
        if (running) c.startService(new Intent(c, RouteService.class).setAction("note"));
    }

    static void end(Context c) {
        prefs(c).edit().putBoolean("active", false).apply();
        c.stopService(new Intent(c, RouteService.class));
        file(c).delete();
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @SuppressLint("WakelockTimeout")   // released in onDestroy; a recording may last hours
    @Override public int onStartCommand(Intent i, int flags, int id) {
        if (!prefs(this).getBoolean("active", false)) { stopSelf(); return START_NOT_STICKY; }
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, note(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); else startForeground(NOTIF_ID, note());
        } catch (Exception e) { lastError = "fgs:" + e.getClass().getSimpleName(); stopSelf(); return START_NOT_STICKY; }
        if (engine == null) {
            lines = RouteLog.read(file(this), 0).size();   // after a restart by Android
            engine = new RouteEngine(this, this::write);
            if (!engine.start(Math.max(1000, prefs(this).getLong("every", 1000)))) { lastError = "permission"; stopSelf(); return START_NOT_STICKY; }
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null) { wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "breath:route"); wake.acquire(); }
            running = true; lastError = ""; ReminderGone.check(this, -1, System.currentTimeMillis());
        } else { still.moved(0); engine.pace(normal()); }   // paused or resumed by hand: listen closely again
        return START_STICKY;
    }

    private void write(Location l, String source) {
        String s = RouteLog.fix(l.getTime(), l.getLatitude(), l.getLongitude(), l.hasAccuracy() ? l.getAccuracy() : 99f, l.hasSpeed() ? l.getSpeed() : -1f, l.hasAltitude() ? l.getAltitude() : -9999);
        if (RouteLog.append(file(this), s)) lines++;
        int st = still.feed(android.os.SystemClock.elapsedRealtime(), l.getLatitude(), l.getLongitude(), l.hasAccuracy() ? l.getAccuracy() : 99f);
        if (engine != null) engine.pace(st == StillGuard.NORMAL ? normal() : Math.max(30000, normal()));
        if (st == StillGuard.REMIND) remind();
        Live v = live; if (v != null) v.fix(l, source, lines);
    }

    private long normal() { return Math.max(1000, prefs(this).getLong("every", 1000)); }

    /** "Still walking?": an hour at one place usually means that Finish was forgotten. */
    private void remind() {
        String t = prefs(this).getString("stillT", ""), b = prefs(this).getString("stillB", "");
        if (t == null || t.isEmpty()) return;
        try {
            PendingIntent pi = PendingIntent.getActivity(this, 10, getPackageManager().getLaunchIntentForPackage(getPackageName()), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).notify(STILL_ID, new NotificationCompat.Builder(this, CHANNEL).setSmallIcon(R.drawable.ic_tracking)
                .setContentTitle(t).setContentText(b).setStyle(new NotificationCompat.BigTextStyle().bigText(b)).setAutoCancel(true).setContentIntent(pi).build());
        } catch (Exception ignored) { }
    }

    private Notification note() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        SharedPreferences sp = prefs(this);
        if (nm.getNotificationChannel(CHANNEL) == null) nm.createNotificationChannel(new NotificationChannel(CHANNEL, sp.getString("title", "Route recording"), NotificationManager.IMPORTANCE_LOW));
        PendingIntent pi = PendingIntent.getActivity(this, 9, getPackageManager().getLaunchIntentForPackage(getPackageName()), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        boolean paused = sp.getBoolean("paused", false);
        return new NotificationCompat.Builder(this, CHANNEL).setSmallIcon(R.drawable.ic_tracking).setContentTitle(sp.getString("title", "Breath")).setContentText(sp.getString("text", ""))
            .setCategory(NotificationCompat.CATEGORY_WORKOUT).setOngoing(true).setSilent(true).setContentIntent(pi).setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setWhen(sp.getLong("base", System.currentTimeMillis())).setShowWhen(!paused).setUsesChronometer(!paused)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE).build();
    }

    @Override public void onDestroy() {
        MoveReminder.active(this, System.currentTimeMillis());
        running = false; if (engine != null) engine.stop(); engine = null;
        try { ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).cancel(STILL_ID); } catch (Exception ignored) { }
        if (wake != null && wake.isHeld()) wake.release();
        super.onDestroy();
    }
}
