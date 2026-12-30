package com.decelio.breath;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.SystemClock;

/**
 * The second way to notice a walk (1.0.56). On 30 December Android gave Breath the end of a walk but never its beginning, and after an update it gave nothing
 * at all for hours. So the step worker looks by itself: steps just now, and still walking half a minute later? Then the route is recorded from here on.
 * Only with "Record routes automatically" on; the beginning of the walk is added from the steps later (08-detect.js). A bike makes no steps, so rides still need Android.
 */
final class StepStart {
    static final long LOOK = 25_000L, LAST = 30_000L, AGAIN = 3 * 60_000L, TRY = 10 * 60_000L;
    static final int SOME = 150;
    /** Only for the test on an emulator (it has no steps): set by a receiver that exists in debug builds alone. */
    static volatile int test = -1;
    private StepStart() { }

    /** Walking is 70 to 240 steps a minute, kept up for the whole time of looking. */
    static boolean walking(int steps, long ms) { if (ms < 15_000L) return false; double r = steps * 60_000d / ms; return r >= 70 && r <= 240; }
    static String kind(int steps, long ms) { return steps * 60_000d / ms > 150 ? "run" : "walk"; }
    /** Is it worth half a minute of looking? `recent` = steps since the last mark (-1 = nobody was looking). */
    static boolean worth(int recent, long sinceStep) { return (recent < 0 || recent >= SOME) && sinceStep >= 0 && sinceStep <= LAST; }

    /** Blocks for about half a minute when somebody seems to walk; called by StepWorker. */
    static void check(Context c, float v, long stamp, long now) {
        SharedPreferences sp = AutoDetectPlugin.prefs(c);
        if (!sp.getBoolean("enabled", false) || !sp.getBoolean("gps", false) || !AutoTrackService.allowed(c) || AutoTrackService.running || RouteService.running) return;
        int n; long ms;
        if (test >= 0) { n = test; ms = LOOK; test = -1; }
        else {
            if (v < 0 || stamp <= 0) return;
            long since = (SystemClock.elapsedRealtimeNanos() - stamp) / 1_000_000L; int recent = Walked.since(c, v, now - 10 * 60_000L);
            if (!worth(recent, since)) { if (recent >= SOME && since >= 0 && since < 5 * 60_000L) later(c, sp, now); return; }
            long t0 = SystemClock.elapsedRealtime();
            try { Thread.sleep(LOOK); } catch (InterruptedException e) { return; }
            float w = StepWorker.readOnce(c); if (w < v) return;
            n = Math.round(w - v); ms = SystemClock.elapsedRealtime() - t0;
        }
        if (!walking(n, ms)) { later(c, sp, now); return; }                       // a red light, a shop: once more in three minutes
        if (AutoTrackService.running || RouteService.running) return;             // Android spoke while we were looking
        long at = System.currentTimeMillis();
        if (AutoTrackService.begin(c, kind(n, ms))) sp.edit().putString("stepGo", add(sp.getString("stepGo", ""), at)).apply();
        AutoDetectPlugin.ask(c, at);                                              // Android was silent about this walk: ask it afresh
    }

    private static void later(Context c, SharedPreferences sp, long now) { if (now - sp.getLong("stepTry", 0) < TRY) return; sp.edit().putLong("stepTry", now).apply(); try { StepWorker.soon(c, (int) (AGAIN / 60_000L)); } catch (Exception ignored) { } }

    /** The last twenty beginnings, "time,time,...": the app must know which recordings lack the first part of the walk. */
    static String add(String list, long at) { String[] p = list == null || list.isEmpty() ? new String[0] : list.split(","); StringBuilder b = new StringBuilder(); for (int i = Math.max(0, p.length - 19); i < p.length; i++) b.append(p[i]).append(','); return b.append(at).toString(); }
    static boolean isOurs(String list, long start) { for (String s : list == null ? new String[0] : list.split(",")) { try { if (Math.abs(Long.parseLong(s) - start) < 20_000L) return true; } catch (NumberFormatException ignored) { } } return false; }
}
