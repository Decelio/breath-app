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
        l.lastValue = 0;                    // boot receiver
        l.record(250, at(16, 8, 0));        // +250 after reboot
        assertEquals(550, l.today(at(16, 9, 0)));
    }

    @Test public void rebootWithoutReceiverStillCounts() {
        StepLog l = new StepLog(TZ);
        l.record(5000, at(16, 7, 0));
        l.record(120, at(16, 7, 20));       // counter dropped = reboot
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
}
