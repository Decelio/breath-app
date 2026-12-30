package com.decelio.breath;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** A walk that Android said nothing about is noticed by the steps (1.0.56). */
public class StepStartTest {
    @Test public void whatIsWalking() {
        assertTrue(StepStart.walking(45, 25000)); assertTrue(StepStart.walking(32, 26500)); assertEquals("walk", StepStart.kind(45, 25000)); assertEquals("run", StepStart.kind(70, 25000));
        assertFalse(StepStart.walking(10, 25000)); assertFalse(StepStart.walking(0, 25000)); assertFalse(StepStart.walking(400, 25000)); assertFalse(StepStart.walking(20, 5000));
    }
    @Test public void whenToLook() {
        assertTrue(StepStart.worth(400, 3000)); assertTrue(StepStart.worth(-1, 3000));
        assertFalse(StepStart.worth(400, 60000)); assertFalse(StepStart.worth(40, 3000)); assertFalse(StepStart.worth(400, -5));
    }
    @Test public void ourOwnBeginnings() {
        String l = ""; for (int i = 1; i <= 25; i++) l = StepStart.add(l, i * 100000L);
        assertEquals(20, l.split(",").length); assertTrue(StepStart.isOurs(l, 2500000L + 900)); assertFalse(StepStart.isOurs(l, 100000L)); assertFalse(StepStart.isOurs("", 5)); assertFalse(StepStart.isOurs(null, 5));
    }
    @Test public void askedAfreshAfterARestart() {
        long h = 3600_000L, t = 100 * h;
        assertTrue(AutoDetectPlugin.askAgain(t, t - 3 * h, true, 0, t - h)); assertFalse(AutoDetectPlugin.askAgain(t, t - h, true, 0, t - 3 * h));
    }
}
