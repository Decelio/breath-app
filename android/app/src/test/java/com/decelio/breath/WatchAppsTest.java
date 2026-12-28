package com.decelio.breath;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class WatchAppsTest {
    @Test public void whereTheStepsGetStuck() {
        String[] a = { "android.permission.INTERNET", WatchApps.WRITE };
        assertEquals("ok", WatchApps.state(a, new int[] { 2, 2 }, 34)); assertEquals("ask", WatchApps.state(a, new int[] { 2, 1 }, 34)); assertEquals("ask", WatchApps.state(a, null, 35));
        assertEquals("maybe", WatchApps.state(a, new int[] { 2, 0 }, 33)); assertEquals("no", WatchApps.state(new String[] { "android.permission.INTERNET" }, new int[] { 2 }, 34)); assertEquals("no", WatchApps.state(null, null, 34));
    }
}
