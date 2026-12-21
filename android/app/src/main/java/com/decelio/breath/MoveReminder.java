package com.decelio.breath;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.app.PendingIntent;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.Calendar;

/**
 * "Time to move": checked by StepWorker every ~15 minutes, even when Breath is closed. If the step counter barely moved
 * for the chosen time (e.g. 60 min) inside the chosen hours, one gentle notification asks for a short walk.
 * Settings come from the app (SystemPlugin.setMoveReminder); nothing leaves the phone.
 */
public final class MoveReminder {
    static final String PREFS = "breath_move";
    static final int NOTIF_ID = 4242, MIN_STEPS = 30;

    static void configure(Context c, boolean on, int minutes, int fromHour, int toHour, String title, String body) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("on", on).putInt("mins", Math.max(30, minutes))
            .putInt("from", fromHour).putInt("to", toHour).putString("title", title).putString("body", body)
            .putLong("activeAt", System.currentTimeMillis()).apply();
    }

    static void check(Context c, float counter, long now) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!sp.getBoolean("on", false) || counter < 0) return;
        float last = sp.getFloat("last", -1f);
        SharedPreferences.Editor e = sp.edit().putFloat("last", counter);
        // moved (or the counter restarted after a reboot): reset the quiet timer
        if (last < 0 || counter < last || counter - last >= MIN_STEPS) { e.putLong("activeAt", now).apply(); return; }
        e.apply();
        Calendar cal = Calendar.getInstance(); cal.setTimeInMillis(now);
        int h = cal.get(Calendar.HOUR_OF_DAY), from = sp.getInt("from", 9), to = sp.getInt("to", 20);
        if (h < from || h >= to) return;
        long quiet = now - sp.getLong("activeAt", now), mins = sp.getInt("mins", 60) * 60000L;
        if (quiet < mins || now - sp.getLong("notified", 0) < mins) return;
        sp.edit().putLong("notified", now).apply();
        Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        PendingIntent pi = i == null ? null : PendingIntent.getActivity(c, NOTIF_ID, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, "breath_health").setSmallIcon(R.drawable.ic_stat_breath).setColor(0xFF10B981)
            .setContentTitle(sp.getString("title", "Time to move")).setContentText(sp.getString("body", "Stand up and walk a little."))
            .setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_DEFAULT);
        if (pi != null) b.setContentIntent(pi);
        HealthChannel.ensure(c);
        try { if (NotificationManagerCompat.from(c).areNotificationsEnabled()) NotificationManagerCompat.from(c).notify(NOTIF_ID, b.build()); } catch (SecurityException ignored) { }
    }
}
