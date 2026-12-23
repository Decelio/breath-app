package com.decelio.breath;

import android.content.Context;
import android.content.SharedPreferences;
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
            .putLong("activeAt", c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("on", false) ? c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getLong("activeAt", System.currentTimeMillis()) : System.currentTimeMillis()).apply();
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
        if (now < sp.getLong("quietUntil", 0)) return;
        long quiet = now - sp.getLong("activeAt", now), mins = sp.getInt("mins", 60) * 60000L;
        if (quiet < mins || now - sp.getLong("notified", 0) < mins) return;
        sp.edit().putLong("notified", now).apply();
        HealthAlarm.show(c, NOTIF_ID, sp.getString("title", "Time to move"), sp.getString("body", "Stand up and walk a little."));
    }

    /** Snoozed: the background check stays quiet until then (the alarm itself comes back at that time). */
    static void snoozed(Context c, long until) { c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong("quietUntil", until + 60000L).putLong("notified", until).apply(); }

    static boolean movedSince(Context c, long t) { SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); return !sp.getBoolean("on", false) || sp.getLong("activeAt", 0) > t; }
}
