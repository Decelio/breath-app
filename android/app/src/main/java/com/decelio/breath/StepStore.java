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

    public static synchronized StepLog record(Context ctx, float value, long t) {
        StepLog l = load(ctx);
        l.record(value, t);
        l.prune(t);
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, l.toJson()).apply();
        return l;
    }

    /** After a reboot the counter restarts at 0: remember that so the next reading is not lost. */
    public static synchronized void markReboot(Context ctx) {
        StepLog l = load(ctx);
        if (l.lastValue >= 0) { l.lastValue = 0f; }
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, l.toJson()).apply();
    }
}
