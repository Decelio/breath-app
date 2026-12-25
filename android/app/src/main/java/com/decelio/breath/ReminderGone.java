package com.decelio.breath;

import android.content.Context;
import android.content.SharedPreferences;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.ExistingWorkPolicy;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import java.util.concurrent.TimeUnit;

/**
 * "You have been sitting" and "go for a walk" go away by themselves once somebody has walked (1.0.37, the owner's wish).
 * Every reading of the step counter asks here (StepStore.record). While such a reminder is on the screen, a small job reads the counter
 * every few minutes; it ends with the reminder, after two hours at the latest, so it costs nothing on a normal day.
 */
public class ReminderGone extends Worker {
    private static final String PREFS = "breath_gone", WORK = "breath_gone";
    static final long LIMIT = 2 * 3600000L;
    public ReminderGone(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    /** How many steps answer this reminder; 0 = it does not ask to walk (water). */
    static int need(int id) { return id == MoveReminder.NOTIF_ID ? MoveReminder.MIN_STEPS : id == HealthAlarm.WALK ? 300 : 0; }
    static boolean answered(int id, int steps, boolean recording) { return need(id) > 0 && (recording || steps >= need(id)); }
    /** Minutes until the next look; 0 = stop looking. */
    static int pause(long shownFor) { return shownFor >= LIMIT ? 0 : shownFor < 30 * 60000L ? 3 : 10; }

    static void shown(Context c, int id, long now) { if (need(id) == 0) return; prefs(c).edit().putLong("" + id, now).apply(); look(c, 3); }
    static void look(Context c, int minutes) {
        try { WorkManager.getInstance(c).enqueueUniqueWork(WORK, ExistingWorkPolicy.REPLACE, new OneTimeWorkRequest.Builder(ReminderGone.class).setInitialDelay(minutes, TimeUnit.MINUTES).build()); } catch (IllegalStateException ignored) { }
    }
    static boolean waiting(Context c) { return !prefs(c).getAll().isEmpty(); }

    /** The newest reading of the counter: is one of the reminders answered? */
    static void check(Context c, float count, long now) {
        SharedPreferences sp = prefs(c);
        for (int id : new int[] { MoveReminder.NOTIF_ID, HealthAlarm.WALK }) {
            long t = sp.getLong("" + id, 0); if (t == 0) continue;
            boolean yes = answered(id, count < 0 ? -1 : Walked.since(c, count, t), RouteService.running);
            if (yes) { NotificationManagerCompat.from(c).cancel(id); HealthAlarm.cancel(c, id + HealthAlarm.AGAIN); }
            if (yes || now - t >= LIMIT || now < t) sp.edit().remove("" + id).apply();
        }
    }

    @NonNull @Override public Result doWork() {
        Context c = getApplicationContext(); if (!waiting(c)) return Result.success();
        float v = -1; long[] stamp = new long[1]; try { v = StepWorker.read(c, stamp); } catch (SecurityException ignored) { }
        long now = System.currentTimeMillis(), first = now; if (v >= 0) StepStore.record(c, v, stamp[0], now); check(c, v, now);
        for (Object t : prefs(c).getAll().values()) if (t instanceof Long) first = Math.min(first, (Long) t);
        int next = waiting(c) ? pause(now - first) : 0;
        // REPLACE from inside the job would cancel the job itself: put the next look behind it
        if (next > 0) WorkManager.getInstance(c).enqueueUniqueWork(WORK, ExistingWorkPolicy.APPEND_OR_REPLACE, new OneTimeWorkRequest.Builder(ReminderGone.class).setInitialDelay(next, TimeUnit.MINUTES).build());
        return Result.success();
    }
}
