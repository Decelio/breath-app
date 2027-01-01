package com.decelio.breath;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.Calendar;

/**
 * "Time to move": checked by StepWorker every ~15 minutes, even when Breath is closed. If there were fewer than 60 steps
 * in the last chosen minutes (e.g. 60 min) inside the chosen hours, one gentle notification asks for a short walk.
 * Settings come from the app (SystemPlugin.setMoveReminder); nothing leaves the phone.
 */
public final class MoveReminder {
    static final String PREFS = "breath_move";
    static final int NOTIF_ID = 4242, MIN_STEPS = 60;

    static void configure(Context c, boolean on, int minutes, int fromHour, int toHour, String title, String body) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("on", on).putInt("mins", Math.max(30, minutes))
            .putInt("from", fromHour).putInt("to", toHour).putString("title", title).putString("body", body)
            .putLong("activeAt", c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("on", false) ? c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getLong("activeAt", System.currentTimeMillis()) : System.currentTimeMillis()).apply();
    }

    /** Quiet = fewer than MIN_STEPS in the whole chosen time, looked at over the real last minutes (Walked), no recorded activity in it, and somebody was looking all that time. */
    static boolean sat(int steps, long activeAt, long now, long mins) { return steps >= 0 && steps < MIN_STEPS && now - activeAt >= mins; }

    static void check(Context c, float counter, long now) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!sp.getBoolean("on", false)) return;
        if (counter < 0) { CareLog.add(c, "sitting: the step sensor gave no answer"); return; }
        long mins = sp.getInt("mins", 60) * 60000L;
        if (RouteService.running) { active(c, now); return; }
        int lately = Walked.since(c, counter, now - mins);
        if (!sat(lately, sp.getLong("activeAt", now), now, mins)) { CareLog.add(c, lately < 0 ? "sitting: nobody was looking long enough" : lately < MIN_STEPS ? "sitting: an activity not long ago" : "sitting: has walked"); return; }
        Calendar cal = Calendar.getInstance(); cal.setTimeInMillis(now);
        int h = cal.get(Calendar.HOUR_OF_DAY), from = sp.getInt("from", 9), to = sp.getInt("to", 20);
        if (h < from || h >= to) { CareLog.add(c, "sitting: outside the hours"); return; }
        if (now < sp.getLong("quietUntil", 0) || HealthAlarm.muted(c, NOTIF_ID, now)) { CareLog.add(c, "sitting: later or not today"); return; }
        if (now - sp.getLong("notified", 0) < mins) return;
        sp.edit().putLong("notified", now).apply();
        HealthAlarm.show(c, NOTIF_ID, sp.getString("title", "Time to move"), sp.getString("body", "Stand up and walk a little."));
    }

    /** A recorded walk or ride counts as moving (on a bike the step counter stands still). */
    static void active(Context c, long now) { c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong("activeAt", now).apply(); }

    /** Snoozed: the background check stays quiet until then (the alarm itself comes back at that time). */
    static void snoozed(Context c, long until) { c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong("quietUntil", until + 60000L).putLong("notified", until).apply(); }

    static boolean movedSince(Context c, float counter, long t) { SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); return !sp.getBoolean("on", false) || sp.getLong("activeAt", 0) > t || Walked.since(c, counter, t) >= MIN_STEPS; }
}
