package com.decelio.breath;

import android.content.Context;
import android.content.SharedPreferences;

import java.util.TimeZone;

/** Thread-safe shared access to the step log, used by the plugin, the background worker and the boot receiver. */
public final class StepStore {
    private static final String PREFS = "breath_steps", KEY = "log";
    private StepStore() { }

    public static synchronized StepLog load(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return StepLog.fromJson(sp.getString(KEY, "{}"), TimeZone.getDefault());
    }

    /** stamp = SensorEvent.timestamp (nanoseconds since the phone started), 0 if unknown. */
    public static StepLog record(Context ctx, float value, long stamp, long now) {
        // the last reading was yesterday: ask the phone's recorder when the steps were taken (it may take a moment, so never on the main thread)
        org.json.JSONArray mins = null; long last = load(ctx).lastTime;
        if (last > 0 && now - last > 30 * 60000L && !StepLog.dayKey(last, TimeZone.getDefault()).equals(StepLog.dayKey(now, TimeZone.getDefault())) && android.os.Looper.myLooper() != android.os.Looper.getMainLooper()) mins = StepMinutes.read(ctx, last, now);
        return record(ctx, value, stamp, now, mins);
    }
    private static synchronized StepLog record(Context ctx, float value, long stamp, long now, org.json.JSONArray mins) {
        StepLog l = load(ctx); l.minutes = mins;
        long t = l.when(value, stamp <= 0 ? 0 : now - (android.os.SystemClock.elapsedRealtimeNanos() - stamp) / 1000000L, now);
        l.record(value, t, bootNo(ctx), android.os.SystemClock.elapsedRealtime());
        l.prune(t);
        Walked.note(ctx, value, now); ReminderGone.check(ctx, value, now);
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, l.toJson()).apply();
        return l;
    }

    /** How many times this phone was restarted: the only safe sign that the counter began again at 0. */
    static int bootNo(Context ctx) { return android.provider.Settings.Global.getInt(ctx.getContentResolver(), android.provider.Settings.Global.BOOT_COUNT, -1); }
}
