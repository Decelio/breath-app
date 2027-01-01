package com.decelio.breath;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.Calendar;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Water, daily walk and "time to move" reminders with snooze buttons (1.0.25). Everything happens in the background: a button never opens the app; a tap on the reminder itself opens its page in Breath (later, not today, off).
 * The app gives the list of daily times (SystemPlugin.setHealthAlarms); each alarm plans its own next day. A snoozed one comes back once.
 */
public class HealthAlarm extends BroadcastReceiver {
    static final String PREFS = "breath_alarms", FIRE = "com.decelio.breath.HEALTH_FIRE", SNOOZE = "com.decelio.breath.HEALTH_SNOOZE", CLOSE = "com.decelio.breath.HEALTH_CLOSE";
    static final int AGAIN = 5000;   // request codes of snoozed alarms: id + AGAIN

    /** The next time the clock shows hour:minute. */
    static long next(long now, int hour, int minute, TimeZone tz) {
        Calendar c = Calendar.getInstance(tz); c.setTimeInMillis(now); c.set(Calendar.HOUR_OF_DAY, hour); c.set(Calendar.MINUTE, minute); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() <= now + 1000) c.add(Calendar.DAY_OF_MONTH, 1);
        return c.getTimeInMillis();
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** items: [{id, hour, minute, title, body}]; replaces the old list. A pending snooze stays unless its reminder is gone. */
    static void set(Context c, JSONArray items, String m15, String h1, String no, int goal, String lang) {
        JSONArray old = list(c);
        for (int i = 0; i < old.length(); i++) {
            int id = old.optJSONObject(i).optInt("id"); boolean stays = false;
            for (int j = 0; j < items.length(); j++) if (items.optJSONObject(j).optInt("id") == id) stays = true;
            cancel(c, id); if (!stays) { prefs(c).edit().remove("due" + id).apply(); cancel(c, id + AGAIN); NotificationManagerCompat.from(c).cancel(id); }
        }
        prefs(c).edit().putString("list", items.toString()).putString("m15", m15).putString("h1", h1).putString("no", no).putInt("goal", goal).putString("lang", lang).apply();
        if (!items.toString().equals(old.toString())) CareLog.add(c, "planned " + items.length() + " daily reminders");
        planAll(c);
    }

    static JSONArray list(Context c) { try { return new JSONArray(prefs(c).getString("list", "[]")); } catch (Exception e) { return new JSONArray(); } }

    static void planAll(Context c) { JSONArray l = list(c); for (int i = 0; i < l.length(); i++) plan(c, l.optJSONObject(i)); }

    private static void plan(Context c, JSONObject o) {
        if (o == null) return; final int id = o.optInt("id"); final long now = System.currentTimeMillis(), when = next(now, o.optInt("hour"), o.optInt("minute"), TimeZone.getDefault()); SharedPreferences sp = prefs(c);
        long due = sp.getLong("due" + id, 0);
        if (missed(due, sp.getLong("rang" + id, 0), now, now - android.os.SystemClock.elapsedRealtime())) { CareLog.add(c, id + " NEVER RANG, due " + new java.text.SimpleDateFormat("dd.MM. HH:mm", java.util.Locale.ROOT).format(new java.util.Date(due))); sp.edit().putString("missed", sp.getString("missed", "") + due + ",").apply(); }
        sp.edit().putLong("due" + id, when).apply(); at(c, when, id, id, o.optString("title"), o.optString("body"), 0);
    }
    /** Was it due more than 20 minutes ago (Android may be that late), with the phone on, and did it never ring? */
    static boolean missed(long due, long rang, long now, long bootedAt) { return due > 0 && now - due > 20 * 60000L && rang < due - 60000L && bootedAt < due; }
    /** How many were missed in the last three days. */
    static int missedLately(Context c, long now) { int n = 0; StringBuilder keep = new StringBuilder(); for (String s : prefs(c).getString("missed", "").split(",")) if (!s.isEmpty() && now - Long.parseLong(s) < 3 * 86400000L) { n++; keep.append(s).append(','); } prefs(c).edit().putString("missed", keep.toString()).apply(); return n; }

    private static Intent intent(Context c, String action, int id) { return new Intent(c, HealthAlarm.class).setAction(action).putExtra("id", id); }

    private static void at(Context c, long when, int code, int id, String title, String body, long since) { at(c, when, code, id, title, body, since, false); }
    private static void at(Context c, long when, int code, int id, String title, String body, long since, boolean again) {
        AlarmManager am = c.getSystemService(AlarmManager.class); if (am == null) return;
        Intent i = intent(c, FIRE, id).putExtra("title", title).putExtra("body", body).putExtra("since", since).putExtra("again", again).putExtra("when", when);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }

    /** The morning after a quiet day (item with "min"): it speaks only if yesterday had too few steps and the day before did not, so never two mornings in a row. "ok" = days the app already counts (an activity, a rest). */
    private static boolean quiet(Context c, int id, long now) {
        JSONArray l = list(c);
        for (int i = 0; i < l.length(); i++) {
            JSONObject o = l.optJSONObject(i); if (o == null || o.optInt("id") != id || o.optInt("min") <= 0) continue;
            JSONArray ok = o.optJSONArray("ok"); JSONObject days = StepStore.load(c).days; TimeZone tz = TimeZone.getDefault();
            return !firstDry(days, ok, o.optInt("min"), StepLog.dayKey(before(now, 1, tz), tz), StepLog.dayKey(before(now, 2, tz), tz));
        }
        return false;
    }
    static long before(long now, int days, TimeZone tz) { Calendar c = Calendar.getInstance(tz); c.setTimeInMillis(now); c.add(Calendar.DAY_OF_MONTH, -days); return c.getTimeInMillis(); }
    static boolean firstDry(JSONObject days, JSONArray ok, int min, String yesterday, String earlier) { return !good(days, ok, min, yesterday) && good(days, ok, min, earlier); }
    private static boolean good(JSONObject days, JSONArray ok, int min, String k) {
        for (int i = 0; ok != null && i < ok.length(); i++) if (k.equals(ok.optString(i))) return true;
        return days != null && days.optDouble(k, 0) >= min;
    }

    /** Does Android still hold this alarm? */
    static boolean waits(Context c, int code) { return PendingIntent.getBroadcast(c, code, intent(c, FIRE, 0), PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE) != null; }

    static void cancel(Context c, int code) {
        AlarmManager am = c.getSystemService(AlarmManager.class); PendingIntent p = PendingIntent.getBroadcast(c, code, intent(c, FIRE, 0), PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (am != null && p != null) { am.cancel(p); p.cancel(); }
    }

    /** One look for every health reminder, with its three buttons. */
    static void show(Context c, int id, String title0, String body0) {
        final String[] w = CareText.now(c, id, title0, body0); final String title = w[0], body = w[1];   // the words of the installed version, never the ones of an old plan
        SharedPreferences sp = prefs(c); HealthChannel.ensure(c);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, "breath_health").setSmallIcon(R.drawable.ic_stat_breath).setColor(0xFF2F7A4B).setContentTitle(title).setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body)).setAutoCancel(true).setCategory(NotificationCompat.CATEGORY_REMINDER).setPriority(NotificationCompat.PRIORITY_DEFAULT);
        Intent open = new Intent(Intent.ACTION_VIEW, android.net.Uri.parse("breath://open?care=" + id), c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        b.setContentIntent(PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        b.addAction(0, sp.getString("m15", "In 15 min"), snooze(c, id, 15, title, body)).addAction(0, sp.getString("h1", "In 1 hour"), snooze(c, id, 60, title, body))
            .addAction(0, sp.getString("no", "Dismiss"), PendingIntent.getBroadcast(c, id, intent(c, CLOSE, id), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        try {
            if (!NotificationManagerCompat.from(c).areNotificationsEnabled()) { CareLog.add(c, id + " NOT SHOWN: notifications are off for Breath"); return; }
            android.app.NotificationChannel ch = c.getSystemService(android.app.NotificationManager.class).getNotificationChannel("breath_health");
            NotificationManagerCompat.from(c).notify(id, b.build()); ReminderGone.shown(c, id, System.currentTimeMillis());
            CareLog.add(c, ch != null && ch.getImportance() == 0 ? id + " NOT SHOWN: the channel is off" : id + " shown");
        } catch (SecurityException e) { CareLog.add(c, id + " NOT SHOWN: refused by Android"); }
    }

    private static PendingIntent snooze(Context c, int id, int mins, String title, String body) {
        return PendingIntent.getBroadcast(c, id * 100 + mins, intent(c, SNOOZE, id).putExtra("mins", mins).putExtra("title", title).putExtra("body", body), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @Override
    public void onReceive(Context c, Intent in) {
        String a = in.getAction(); int id = in.getIntExtra("id", 0); if (a == null || id == 0) return;
        long now = System.currentTimeMillis(); String title = in.getStringExtra("title"), body = in.getStringExtra("body");
        if (SNOOZE.equals(a)) {
            later(c, id, in.getIntExtra("mins", 15), title, body);
        } else if (CLOSE.equals(a)) { NotificationManagerCompat.from(c).cancel(id); cancel(c, id + AGAIN); }
        else if (FIRE.equals(a)) {
            long since = in.getLongExtra("since", 0);
            if (since == 0) { prefs(c).edit().putLong("rang" + id, now).apply(); JSONArray l = list(c); for (int i = 0; i < l.length(); i++) { JSONObject o = l.optJSONObject(i); if (o != null && o.optInt("id") == id) plan(c, o); } }
            long when = in.getLongExtra("when", 0); CareLog.add(c, id + " rang" + (when > 0 && now - when > 5 * 60000L ? " " + (now - when) / 60000L + " min late" : ""));
            if (muted(c, id, now)) { CareLog.add(c, id + " quiet: not today"); return; }
            if (since == 0 && quiet(c, id, now)) { CareLog.add(c, id + " quiet: yesterday was fine"); return; }
            if (id != MoveReminder.NOTIF_ID && id != WALK) { show(c, id, title, body); return; }
            // these two ask to walk: first look at the sensor whether that has just happened
            final PendingResult wait = goAsync();
            new Thread(() -> {
                try {
                    long[] stamp = new long[1]; float v = -1; try { v = StepWorker.read(c, stamp, 4); } catch (SecurityException ignored) { }
                    long t = System.currentTimeMillis(); if (v >= 0) StepStore.record(c, v, stamp[0], t);
                    if (id == MoveReminder.NOTIF_ID) { if (since == 0 || !MoveReminder.movedSince(c, v, since)) show(c, id, title, body); else CareLog.add(c, id + " quiet: walked since"); }
                    else { int what = walk(v < 0 ? -1 : Walked.since(c, v, t - 45 * 60000L), v < 0 ? 0 : StepStore.load(c).today(t), goal(c), RouteService.running, in.getBooleanExtra("again", false));
                        if (what == SAY) show(c, id, title, body); else CareLog.add(c, id + (what == LATER ? " later: walking just now" : " quiet: goal reached or walked")); if (what == LATER) at(c, t + 60 * 60000L, id + AGAIN, id, title, body, t, true); }
                } finally { wait.finish(); }
            }).start();
        }
    }

    static final int WALK = 101, SAY = 0, LATER = 1, DROP = 2;
    /** The daily "go for a walk": nothing on a day that has reached its goal; an hour later (once) when somebody has just walked or is walking now. */
    static int walk(int stepsLately, double today, int goal, boolean recording, boolean again) {
        if (goal > 0 && today >= goal) return DROP;
        if (recording || stepsLately >= 300) return again ? DROP : LATER;
        return SAY;
    }
    private static int goal(Context c) { return prefs(c).getInt("goal", 0); }

    /** Later: the same reminder once more after so many minutes. */
    static void later(Context c, int id, int mins, String title, String body) {
        long now = System.currentTimeMillis(); NotificationManagerCompat.from(c).cancel(id);
        if (title == null) { title = "Breath"; body = ""; JSONArray l = list(c); for (int i = 0; i < l.length(); i++) { JSONObject o = l.optJSONObject(i); if (o != null && o.optInt("id") == id) { title = o.optString("title"); body = o.optString("body"); } }
            if (id == MoveReminder.NOTIF_ID) { SharedPreferences sp = c.getSharedPreferences(MoveReminder.PREFS, Context.MODE_PRIVATE); title = sp.getString("title", title); body = sp.getString("body", body); } }
        if (id == MoveReminder.NOTIF_ID) MoveReminder.snoozed(c, now + mins * 60000L);
        at(c, now + mins * 60000L, id + AGAIN, id, title, body, now);
    }

    /** Not today any more: 210 to 217 are the same reminder (water). */
    static int kind(int id) { return id >= 210 && id <= 217 ? 210 : id; }
    static void mute(Context c, int id, long until) { prefs(c).edit().putLong("mute" + kind(id), until).apply(); NotificationManagerCompat.from(c).cancel(id); cancel(c, id + AGAIN); }
    static boolean muted(Context c, int id, long now) { return now < prefs(c).getLong("mute" + kind(id), 0); }
}
