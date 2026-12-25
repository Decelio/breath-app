package com.decelio.breath;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.SystemClock;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import com.google.android.gms.location.ActivityTransition;
import com.google.android.gms.location.ActivityTransitionEvent;
import com.google.android.gms.location.ActivityTransitionResult;
import com.google.android.gms.location.DetectedActivity;

import org.json.JSONArray;
import org.json.JSONObject;

/** Receives walk / run / bike start-stop events from Android, even when Breath is closed. */
public class AutoDetectReceiver extends BroadcastReceiver {
    static final String PREFS = "breath_auto";
    static final String KEY = "events";
    static final String CHANNEL = "breath_detected";

    static String kind(int type) {
        switch (type) {
            case DetectedActivity.WALKING: return "walk";
            case DetectedActivity.RUNNING: return "run";
            case DetectedActivity.ON_BICYCLE: return "bike";
            case DetectedActivity.IN_VEHICLE: return "vehicle";
            case DetectedActivity.STILL: return "still";
            default: return "other";
        }
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (!ActivityTransitionResult.hasResult(intent)) return;
        ActivityTransitionResult result = ActivityTransitionResult.extractResult(intent);
        if (result == null) return;
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray arr = new JSONArray(sp.getString(KEY, "[]"));
            long nowWall = System.currentTimeMillis(), nowEl = SystemClock.elapsedRealtime();
            for (ActivityTransitionEvent ev : result.getTransitionEvents()) {
                long t = nowWall - (nowEl - ev.getElapsedRealTimeNanos() / 1_000_000L);
                String k = kind(ev.getActivityType());
                boolean enter = ev.getTransitionType() == ActivityTransition.ACTIVITY_TRANSITION_ENTER;
                JSONObject o = new JSONObject();
                o.put("k", k); o.put("e", enter ? 1 : 0); o.put("t", t);
                arr.put(o);
                // automatic route recording: start when a walk/run/ride begins, stop when it ends
                if (k.equals("walk") || k.equals("run") || k.equals("bike")) { if (enter) { AutoTrackService.begin(ctx, k); if (ReminderGone.waiting(ctx)) ReminderGone.look(ctx, 1); } else AutoTrackService.end(ctx, k); }
                if (!enter && (k.equals("walk") || k.equals("run") || k.equals("bike"))) {
                    long start = -1;
                    for (int i = arr.length() - 2; i >= 0; i--) {
                        JSONObject p = arr.getJSONObject(i);
                        if (p.getString("k").equals(k) && p.getInt("e") == 1) { start = p.getLong("t"); break; }
                    }
                    if (start > 0 && t - start >= 10 * 60 * 1000L) maybeNotify(ctx, sp, k, (t - start) / 60000L);
                }
            }
            while (arr.length() > 300) arr.remove(0);
            sp.edit().putString(KEY, arr.toString()).apply();
        } catch (Exception ignored) { }
    }

    /** At most one notification every 4 hours, and only if the user turned them on. */
    private void maybeNotify(Context ctx, SharedPreferences sp, String k, long minutes) {
        if (!sp.getBoolean("notify", false)) return;
        long now = System.currentTimeMillis();
        if (now - sp.getLong("lastNotify", 0L) < 4 * 60 * 60 * 1000L) return;
        sp.edit().putLong("lastNotify", now).apply();
        notifyDone(ctx, k, minutes);
    }

    private void notifyDone(Context ctx, String k, long minutes) {
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
                nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Detected activities", NotificationManager.IMPORTANCE_LOW));
            }
            Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
            PendingIntent pi = PendingIntent.getActivity(ctx, 7, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String name = sp.getString("t_" + k, k.equals("walk") ? "walk" : k.equals("run") ? "run" : "ride");
            NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
                .setSmallIcon(R.drawable.ic_tracking)
                .setContentTitle(AutoText.title(sp.getString("t_title", "Nice {k}! {m} min detected"), name, minutes, sp.getString("t_lang", "en")))
                .setContentText(sp.getString("t_body", "Tap to save it to Breath and see your impact."))
                .setContentIntent(pi).setAutoCancel(true);
            NotificationManagerCompat.from(ctx).notify((int) (System.currentTimeMillis() % 100000), b.build());
        } catch (SecurityException ignored) { }
    }
}
