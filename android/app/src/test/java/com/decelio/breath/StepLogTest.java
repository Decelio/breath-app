package com.decelio.breath;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.util.Calendar;
import java.util.TimeZone;
import org.junit.Test;

public class StepLogTest {
    private static final TimeZone TZ = TimeZone.getTimeZone("Europe/Rome");

    private static long at(int d, int h, int m) {
        Calendar c = Calendar.getInstance(TZ); c.clear(); c.set(2026, Calendar.DECEMBER, d, h, m, 0); return c.getTimeInMillis();
    }

    @Test public void countsStepsTakenWhileAppClosed() {
        StepLog l = new StepLog(TZ);
        l.record(10000, at(16, 0, 5));      // background reading just after midnight
        l.record(11488, at(16, 8, 30));     // next reading after the morning walk, app never opened
        assertEquals(1488, l.today(at(16, 8, 31)));
    }

    @Test public void splitsAcrossMidnight() {
        StepLog l = new StepLog(TZ);
        l.record(0, at(15, 23, 0));
        l.record(1200, at(16, 1, 0));       // 2 hours, 1200 steps, evenly spread
        assertEquals(600, l.today(at(16, 9, 0)));
        assertEquals(600, l.today(at(15, 12, 0)));
    }

    @Test public void survivesReboot() {
        StepLog l = new StepLog(TZ);
        l.record(5000, at(16, 7, 0));
        l.record(5300, at(16, 7, 30));      // +300
        l.boot = 7;
        l.record(250, at(16, 8, 0), 8, 20 * 60000L);        // +250 after reboot
        assertEquals(550, l.today(at(16, 9, 0)));
    }

    @Test public void rebootWithoutReceiverStillCounts() {
        StepLog l = new StepLog(TZ);
        l.record(5000, at(16, 7, 0));
        l.record(120, at(16, 7, 20), 3, 10 * 60000L);       // counter dropped = reboot
        assertEquals(120, l.today(at(16, 9, 0)));
    }

    @Test public void dayKeyIsLatinDigitsInAnyLocale() {
        java.util.Locale old = java.util.Locale.getDefault();
        try { java.util.Locale.setDefault(new java.util.Locale("fa", "IR"));
            assertEquals("2026-12-16", StepLog.dayKey(at(16, 9, 0), TZ));
        } finally { java.util.Locale.setDefault(old); }
    }

    @Test public void survivesJsonRoundTrip() {
        StepLog l = new StepLog(TZ);
        l.record(100, at(16, 6, 0)); l.record(900, at(16, 7, 0));
        StepLog r = StepLog.fromJson(l.toJson(), TZ);
        assertEquals(800, r.today(at(16, 8, 0)));
        r.record(1000, at(16, 8, 0));
        assertEquals(900, r.today(at(16, 8, 0)));
    }

    // ---- the 170,681 steps of 23 December 2026 ----
    @Test public void aLateReadingIsNotAReboot() {
        StepLog l = new StepLog(TZ);
        l.record(56800, at(16, 7, 0), 4, 5 * 86400000L);
        l.record(57000, at(16, 7, 15), 4, 5 * 86400000L);     // background worker
        for (int i = 0; i < 3; i++) l.record(56900, at(16, 7, 16 + i), 4, 5 * 86400000L);   // the open app still held an older value
        l.record(57100, at(16, 7, 30), 4, 5 * 86400000L);
        assertEquals(300, l.today(at(16, 8, 0)));
    }
    @Test public void aRestartedProfileIsNotAReboot() {        // Dual app: BOOT_COMPLETED arrives, the counter goes on
        StepLog l = new StepLog(TZ);
        l.record(57000, at(16, 7, 0), 4, 5 * 86400000L); l.record(57040, at(16, 7, 10), 4, 5 * 86400000L);
        assertEquals(40, l.today(at(16, 8, 0)));
    }
    @Test public void impossibleJumpWaitsForProof() {
        StepLog l = new StepLog(TZ);
        l.record(1000, at(16, 7, 0), 4, 9000000L); l.record(58000, at(16, 7, 5), 4, 9000000L);
        assertEquals(0, l.today(at(16, 7, 6)));
        l.record(1300, at(16, 7, 10), 4, 9000000L); assertEquals(300, l.today(at(16, 7, 11)));
    }
    @Test public void delayedBatchIsKept() {                   // 900 steps handed over at once after a minute: counted once enough time has passed
        StepLog l = new StepLog(TZ);
        l.record(1000, at(16, 7, 0), 4, 9000000L); l.record(1900, at(16, 7, 1), 4, 9000000L); l.record(1950, at(16, 7, 15), 4, 9000000L);
        assertEquals(950, l.today(at(16, 7, 16)));
    }
    @Test public void sensorStartingOverInsideOneSession() {
        StepLog l = new StepLog(TZ);
        l.record(9000, at(16, 7, 0), 4, 9000000L); l.record(20, at(16, 7, 5), 4, 9000000L); l.record(120, at(16, 7, 10), 4, 9000000L); l.record(220, at(16, 7, 15), 4, 9000000L);
        assertEquals(200, l.today(at(16, 8, 0)));
    }
    @Test public void oldBrokenLogIsRepairedOnce() throws Exception {
        StepLog l = StepLog.fromJson("{\"lv\":57100,\"lt\":" + at(16, 7, 0) + ",\"d\":{\"2026-12-15\":4200,\"2026-12-16\":170681}}", TZ);
        l.record(57200, at(16, 7, 10), 4, 6 * 86400000L);
        assertEquals(100, l.today(at(16, 8, 0))); assertEquals(4200, l.today(at(15, 12, 0)));
        StepLog r = StepLog.fromJson(l.toJson(), TZ); assertEquals(2, r.version); assertEquals(4, r.boot);
    }

    // ---- two copies of Breath on one phone (Dual app), 24 December 2026 ----
    @Test public void twoCopiesAgree() {        // one is read every 15 minutes, the other sleeps from 17:00 to 9:00; both see the same counter
        StepLog a = new StepLog(TZ), b = new StepLog(TZ); long up = 5 * 86400000L; float v = 20000; long lastStep = at(15, 12, 0);
        for (int m = 0; m <= 26 * 60; m += 15) { long t = at(15, 8, 0) + m * 60000L; int h = (8 + m / 60) % 24; boolean walks = h >= 8 && h < 22; if (walks) { v += 60; lastStep = t; }
            a.record(v, a.when(v, lastStep, t), 4, up); if (m <= 9 * 60 || m >= 25 * 60) b.record(v, b.when(v, lastStep, t), 4, up); }
        int a1 = a.today(at(15, 23, 0)), b1 = b.today(at(15, 23, 0)), a2 = a.today(at(16, 23, 0)), b2 = b.today(at(16, 23, 0));
        assertEquals(a1 + a2, b1 + b2, 2); assertEquals("the same day in both copies: " + a1 + " and " + b1, a1, b1, a1 * 0.09);
    }
    @Test public void theTimeOfTheLastStepCounts() {   // walked until 21:30, opened in the morning before getting up: all of it was yesterday
        StepLog l = new StepLog(TZ); l.record(1000, at(15, 18, 0), 4, 9000000L); l.record(4000, l.when(4000, at(15, 21, 30), at(16, 7, 0)), 4, 9000000L);
        assertEquals(3000, l.today(at(15, 23, 0))); assertEquals(0, l.today(at(16, 8, 0)));
    }
    @Test public void aWrongTimeStampIsNotBelieved() {
        StepLog l = new StepLog(TZ); l.record(1000, at(16, 7, 0), 4, 9000000L); long now = at(16, 9, 0);
        assertEquals(now, l.when(4000, at(16, 7, 1), now)); assertEquals(now, l.when(4000, at(16, 9, 30), now)); assertEquals(now, l.when(4000, 0, now)); assertEquals(at(16, 8, 50), l.when(4000, at(16, 8, 50), now));
    }
    // ---- 1,469 in one copy, 3,099 in the other, 29 December 2026 ----
    @Test public void asleepSinceTheEvening() {
        StepLog guess = new StepLog(TZ); guess.record(10000, at(28, 18, 30), 4, 9000000L); guess.record(13099, at(29, 9, 45), 4, 9000000L);
        assertEquals("what he saw: about half", 1469, guess.today(at(29, 9, 45)), 120);
        StepLog awake = new StepLog(TZ); awake.record(10000, at(28, 18, 30), 4, 9000000L); awake.record(10000, at(29, 0, 0) + 5000, 4, 9000000L); awake.record(13099, at(29, 9, 45), 4, 9000000L);
        assertEquals("one reading after midnight is enough", 3099, awake.today(at(29, 9, 45)), 1);
        StepLog told = new StepLog(TZ); told.record(10000, at(28, 18, 30), 4, 9000000L); told.minutes = new org.json.JSONArray();
        for (int m = 0; m < 5; m++) told.minutes.put(new org.json.JSONArray().put(at(28, 20, m)).put(at(28, 20, m + 1)).put(100));
        for (int m = 0; m < 30; m++) told.minutes.put(new org.json.JSONArray().put(at(29, 8, m)).put(at(29, 8, m + 1)).put(103));
        told.record(13599, at(29, 9, 45), 4, 9000000L); assertEquals("the recorder knows the days", 3099, told.today(at(29, 9, 45)), 15); assertEquals(500, told.today(at(28, 22, 0)), 15);
    }
    @Test public void sleepIsNoWalk() { StepLog l = new StepLog(TZ); l.record(0, at(15, 20, 0)); l.record(4000, at(16, 10, 0)); assertTrue(l.today(at(15, 23, 0)) > 1100); assertEquals(4000, l.today(at(15, 23, 0)) + l.today(at(16, 11, 0)), 1); assertEquals(2, l.seen.optJSONObject("2026-12-15").optInt("n", 0) + l.seen.optJSONObject("2026-12-16").optInt("n", 0)); }
}
