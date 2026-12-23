package com.decelio.breath;

import static org.junit.Assert.assertEquals;
import org.junit.Test;

public class StillGuardTest {
    private static final double LA = 45.0703, LO = 7.6869, M = 1 / 111320.0;
    private static final long MIN = 60000L;

    @Test public void walkingIsNeverSlowed() {
        StillGuard g = new StillGuard();
        for (int s = 0; s < 3 * 3600; s += 5) assertEquals(StillGuard.NORMAL, g.feed(s * 1000L, LA + s * 1.2 * M, LO, 12));
    }
    @Test public void sittingSlowsAfterTenMinutesAndRemindsOnce() {
        StillGuard g = new StillGuard(); int reminders = 0; long slowAt = -1;
        for (int s = 0; s < 3 * 3600; s += 5) { double noise = ((s / 5) % 3 - 1) * 12 * M; int r = g.feed(s * 1000L, LA + noise, LO - noise, 15); if (r == StillGuard.REMIND) reminders++; if (r != StillGuard.NORMAL && slowAt < 0) slowAt = s; }
        assertEquals(600, slowAt); assertEquals(1, reminders);
    }
    @Test public void theFirstMoveBringsItBack() {
        StillGuard g = new StillGuard(); g.feed(0, LA, LO, 10);
        assertEquals(StillGuard.SLOW, g.feed(20 * MIN, LA, LO, 10));
        assertEquals(StillGuard.NORMAL, g.feed(20 * MIN + 30000, LA + 45 * M, LO, 10));
    }
    @Test public void aVagueFixIsNotAMove() {
        StillGuard g = new StillGuard(); g.feed(0, LA, LO, 10); g.feed(11 * MIN, LA, LO, 10);
        assertEquals(StillGuard.SLOW, g.feed(12 * MIN, LA + 300 * M, LO, 400));
    }
}
