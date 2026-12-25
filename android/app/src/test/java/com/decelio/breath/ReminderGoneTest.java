package com.decelio.breath;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class ReminderGoneTest {
    static final long MIN = 60000L, T0 = 1798106400000L;
    /** Sat for an hour, the reminder came, stood up and walked: it goes. To the kitchen and back (30 steps): it stays. */
    @Test public void theOwnersWish() {
        String t = Walked.add("", T0, 5000); t = Walked.add(t, T0 + 3 * MIN, 5030);
        assertFalse(ReminderGone.answered(MoveReminder.NOTIF_ID, Walked.since(t, 5030, T0), false));
        assertTrue(ReminderGone.answered(MoveReminder.NOTIF_ID, Walked.since(t, 5090, T0), false));
    }
    @Test public void whoAsksForWhat() {
        assertTrue(ReminderGone.answered(MoveReminder.NOTIF_ID, 0, true)); assertFalse(ReminderGone.answered(MoveReminder.NOTIF_ID, -1, false));
        assertFalse(ReminderGone.answered(HealthAlarm.WALK, 100, false)); assertTrue(ReminderGone.answered(HealthAlarm.WALK, 300, false));
        for (int id = 210; id <= 217; id++) assertFalse(ReminderGone.answered(id, 9000, true));   // walking is no glass of water
    }
    @Test public void itStopsLooking() { assertEquals(3, ReminderGone.pause(0)); assertEquals(10, ReminderGone.pause(45 * MIN)); assertEquals(0, ReminderGone.pause(120 * MIN)); }
}
