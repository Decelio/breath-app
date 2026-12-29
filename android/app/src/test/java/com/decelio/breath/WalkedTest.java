package com.decelio.breath;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.Random;
import org.junit.Test;

public class WalkedTest {
    static final long MIN = 60000L, T0 = 1798106400000L;

    @Test public void theOwnersCase() {   // sat for an hour, walked three minutes, and the reminder came
        String t = ""; for (int m = 0; m <= 60; m += 15) t = Walked.add(t, T0 + m * MIN, 5000);
        assertTrue(MoveReminder.sat(Walked.since(t, 5000, T0), T0 - 90 * MIN, T0 + 60 * MIN, 60 * MIN));
        t = Walked.add(t, T0 + 64 * MIN, 5300);
        assertEquals(300, Walked.since(t, 5300, T0 + 5 * MIN)); assertFalse(MoveReminder.sat(Walked.since(t, 5300, T0 + 5 * MIN), T0 - 90 * MIN, T0 + 65 * MIN, 60 * MIN));
        // still quiet half an hour later, because the walk lies inside the last hour; after a full quiet hour it may speak again
        assertFalse(MoveReminder.sat(Walked.since(t, 5300, T0 + 35 * MIN), 0, T0 + 95 * MIN, 60 * MIN)); assertTrue(MoveReminder.sat(Walked.since(t, 5310, T0 + 70 * MIN), 0, T0 + 130 * MIN, 60 * MIN));
    }
    @Test public void piecesOfTheTrail() {
        String t = Walked.add(Walked.add(Walked.add(Walked.add("", T0, 100), T0 + 15 * MIN, 1400), T0 + 30 * MIN, 1400), T0 + 45 * MIN, 1500);
        assertEquals("[[" + T0 + "," + (T0 + 15 * MIN) + ",1300],[" + (T0 + 30 * MIN) + "," + (T0 + 45 * MIN) + ",100]]", Walked.pieces(t).toString()); assertEquals("[]", Walked.pieces("x;1,").toString());
    }
    @Test public void aBikeRideCounts() { assertFalse(MoveReminder.sat(0, T0 + 50 * MIN, T0 + 60 * MIN, 60 * MIN)); }
    @Test public void silentWhenNobodyWasLooking() { String t = Walked.add("", T0, 100); assertEquals(-1, Walked.since(t, 100, T0 - MIN)); assertFalse(MoveReminder.sat(-1, 0, T0, 60 * MIN)); }
    @Test public void restartAndClock() { String t = Walked.add("", T0, 9000); assertEquals((T0 + MIN) + ",12.0", Walked.add(t, T0 + MIN, 12)); assertEquals((T0 - 5 * MIN) + ",9000.0", Walked.add(t, T0 - 5 * MIN, 9000)); }
    @Test public void brokenTextIsHarmless() { assertEquals(T0 + ",5.0", Walked.add("abc;1,;,3;x,y", T0, 5)); assertEquals(-1, Walked.since((String) null, 5, T0)); }
    @Test public void dailyWalk() {
        assertEquals(HealthAlarm.SAY, HealthAlarm.walk(20, 2000, 6000, false, false)); assertEquals(HealthAlarm.LATER, HealthAlarm.walk(900, 2000, 6000, false, false)); assertEquals(HealthAlarm.DROP, HealthAlarm.walk(900, 2000, 6000, false, true));
        assertEquals(HealthAlarm.DROP, HealthAlarm.walk(0, 6100, 6000, false, false)); assertEquals(HealthAlarm.LATER, HealthAlarm.walk(-1, 0, 6000, true, false)); assertEquals(HealthAlarm.SAY, HealthAlarm.walk(-1, 0, 0, false, false));
    }
    /** A thousand days with checks at irregular times: the reminder never comes within the hour after 60 steps or more, and a really quiet time is not missed for ever. */
    @Test public void aThousandDays() {
        Random r = new Random(7); int spoke = 0;
        for (int d = 0; d < 1000; d++) {
            String t = ""; float c = r.nextInt(100000); int n = 14 * 60; float[] at = new float[n]; int m = 0; while (m < n) { int sit = 5 + r.nextInt(150), go = 1 + r.nextInt(20); for (int k = 0; k < sit && m < n; k++) at[m++] = c; for (int k = 0; k < go && m < n; k++) { c += 60 + r.nextInt(60); at[m++] = c; } }
            for (int k = 0; k < n; k += 1 + r.nextInt(40)) {
                t = Walked.add(t, T0 + k * MIN, at[k]); boolean sat = MoveReminder.sat(Walked.since(t, at[k], T0 + (k - 60) * MIN), 0, T0 + k * MIN, 60 * MIN);
                if (sat) { spoke++; assertTrue("day " + d + " minute " + k, k >= 60 && at[k] - at[k - 60] < 60); }
            }
        }
        assertTrue(spoke > 1000);
    }
}
