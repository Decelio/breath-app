package com.decelio.breath;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.Test;

public class WayFinderTest {
    static final long MIN = 60000L, T = 1798106400000L;
    static WayFinder.Event e(String k, int on, long m) { return new WayFinder.Event(k, on == 1, T + m * MIN); }
    static final List<WayFinder.Way> NONE = new ArrayList<>();

    @Test public void aRideWithoutTheApp() {
        List<WayFinder.Way> w = WayFinder.find(Arrays.asList(e("bike", 1, 0), e("bike", 0, 36)), NONE, 0);
        assertEquals(1, w.size()); assertEquals(9.0, w.get(0).km, 0.01); assertTrue(w.get(0).est); assertEquals(36 * 60, w.get(0).secs());
    }
    @Test public void theMeasuredLengthWins() {
        List<WayFinder.Way> w = WayFinder.find(Arrays.asList(e("bike", 1, 0), e("bike", 0, 36)), Arrays.asList(new WayFinder.Way("bike", T + MIN, T + 36 * MIN, 8.2, false)), 0);
        assertEquals(1, w.size()); assertEquals(8.2, w.get(0).km, 0.001); assertFalse(w.get(0).est);
    }
    @Test public void aShortStopIsOneWay() { assertEquals(1, WayFinder.find(Arrays.asList(e("walk", 1, 0), e("walk", 0, 6), e("walk", 1, 8), e("walk", 0, 14)), NONE, 0).size()); }
    @Test public void whatDoesNotCount() {
        assertTrue(WayFinder.find(Arrays.asList(e("walk", 1, 0), e("walk", 0, 4)), NONE, 0).isEmpty());          // four minutes
        assertTrue(WayFinder.find(Arrays.asList(e("vehicle", 1, 0), e("vehicle", 0, 40)), NONE, 0).isEmpty());   // the bus
        assertTrue(WayFinder.find(Arrays.asList(e("bike", 1, 0)), NONE, 0).isEmpty());                           // still going
        assertTrue(WayFinder.find(Arrays.asList(e("bike", 1, 0), e("bike", 0, 30)), NONE, T + 31 * MIN).isEmpty()); // the app has it already
    }
    @Test public void aRecordingAlone() { assertEquals(1, WayFinder.find(new ArrayList<>(), Arrays.asList(new WayFinder.Way("run", T, T + 20 * MIN, 3, false)), 0).size()); }
    @Test public void length() {
        List<String> L = new ArrayList<>(); for (int i = 0; i <= 100; i++) L.add((T + i * 3000L) + "," + String.format(java.util.Locale.US, "%.6f", 45 + i * 0.0001) + ",7.600000,5.0,3.7");   // 11.1 m every 3 s
        assertEquals(1.112, WayFinder.km(L, "bike"), 0.01);
        L.add(50, (T + 50 * 3000L) + ",46.000000,7.600000,5.0,3"); L.add(20, "broken"); L.add(21, (T + 60000L) + ",45.5,7.6,80.0,1"); assertEquals(1.112, WayFinder.km(L, "bike"), 0.03);
    }
}
