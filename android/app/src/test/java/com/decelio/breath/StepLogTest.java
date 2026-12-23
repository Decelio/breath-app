package com.decelio.breath;

import static org.junit.Assert.assertEquals;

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
}
