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
 * Water, daily walk and "time to move" reminders with snooze buttons (1.0.25). Everything happens in the background: a button never opens the app.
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
    static void set(Context c, JSONArray items, String m15, String h1, String no) {
        JSONArray old = list(c);
        for (int i = 0; i < old.length(); i++) {
            int id = old.optJSONObject(i).optInt("id"); boolean stays = false;
            for (int j = 0; j < items.length(); j++) if (items.optJSONObject(j).optInt("id") == id) stays = true;
            cancel(c, id); if (!stays) { cancel(c, id + AGAIN); NotificationManagerCompat.from(c).cancel(id); }
        }
        prefs(c).edit().putString("list", items.toString()).putString("m15", m15).putString("h1", h1).putString("no", no).apply();
        planAll(c);
    }

    static JSONArray list(Context c) { try { return new JSONArray(prefs(c).getString("list", "[]")); } catch (Exception e) { return new JSONArray(); } }

    static void planAll(Context c) { JSONArray l = list(c); for (int i = 0; i < l.length(); i++) plan(c, l.optJSONObject(i)); }

    private static void plan(Context c, JSONObject o) { if (o != null) at(c, next(System.currentTimeMillis(), o.optInt("hour"), o.optInt("minute"), TimeZone.getDefault()), o.optInt("id"), o.optInt("id"), o.optString("title"), o.optString("body"), 0); }

    private static Intent intent(Context c, String action, int id) { return new Intent(c, HealthAlarm.class).setAction(action).putExtra("id", id); }

    private static void at(Context c, long when, int code, int id, String title, String body, long since) {
        AlarmManager am = c.getSystemService(AlarmManager.class); if (am == null) return;
        Intent i = intent(c, FIRE, id).putExtra("title", title).putExtra("body", body).putExtra("since", since);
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

    static void cancel(Context c, int code) {
        AlarmManager am = c.getSystemService(AlarmManager.class); PendingIntent p = PendingIntent.getBroadcast(c, code, intent(c, FIRE, 0), PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (am != null && p != null) { am.cancel(p); p.cancel(); }
    }

    /** One look for every health reminder, with its three buttons. */
    static void show(Context c, int id, String title, String body) {
        SharedPreferences sp = prefs(c); HealthChannel.ensure(c);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, "breath_health").setSmallIcon(R.drawable.ic_stat_breath).setColor(0xFF2F7A4B).setContentTitle(title).setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body)).setAutoCancel(true).setCategory(NotificationCompat.CATEGORY_REMINDER).setPriority(NotificationCompat.PRIORITY_DEFAULT);
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (open != null) b.setContentIntent(PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        b.addAction(0, sp.getString("m15", "In 15 min"), snooze(c, id, 15, title, body)).addAction(0, sp.getString("h1", "In 1 hour"), snooze(c, id, 60, title, body))
            .addAction(0, sp.getString("no", "Dismiss"), PendingIntent.getBroadcast(c, id, intent(c, CLOSE, id), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        try { if (NotificationManagerCompat.from(c).areNotificationsEnabled()) NotificationManagerCompat.from(c).notify(id, b.build()); } catch (SecurityException ignored) { }
    }

    private static PendingIntent snooze(Context c, int id, int mins, String title, String body) {
        return PendingIntent.getBroadcast(c, id * 100 + mins, intent(c, SNOOZE, id).putExtra("mins", mins).putExtra("title", title).putExtra("body", body), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @Override
    public void onReceive(Context c, Intent in) {
        String a = in.getAction(); int id = in.getIntExtra("id", 0); if (a == null || id == 0) return;
        long now = System.currentTimeMillis(); String title = in.getStringExtra("title"), body = in.getStringExtra("body");
        if (SNOOZE.equals(a)) {
            int mins = in.getIntExtra("mins", 15); NotificationManagerCompat.from(c).cancel(id);
            if (id == MoveReminder.NOTIF_ID) MoveReminder.snoozed(c, now + mins * 60000L);
            at(c, now + mins * 60000L, id + AGAIN, id, title, body, now);
        } else if (CLOSE.equals(a)) { NotificationManagerCompat.from(c).cancel(id); cancel(c, id + AGAIN); }
        else if (FIRE.equals(a)) {
            long since = in.getLongExtra("since", 0);
            if (since == 0) { JSONArray l = list(c); for (int i = 0; i < l.length(); i++) { JSONObject o = l.optJSONObject(i); if (o != null && o.optInt("id") == id) plan(c, o); } }
            else if (id == MoveReminder.NOTIF_ID && MoveReminder.movedSince(c, since)) return;   // already walked: nothing to say
            if (since == 0 && quiet(c, id, now)) return;
            show(c, id, title, body);
        }
    }
}
