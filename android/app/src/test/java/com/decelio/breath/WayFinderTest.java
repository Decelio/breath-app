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
    private static String text(WayFinder.Event... e) { StringBuilder b = new StringBuilder(); for (WayFinder.Way w : WayFinder.find(Arrays.asList(e), NONE, 0)) b.append(w.kind).append((w.from - T) / MIN).append('-').append((w.to - T) / MIN).append(' '); return b.toString().trim(); }
    @Test public void lostEnds() {
        assertEquals("walk340-345 bike345-381", text(e("walk", 1, 0), e("walk", 1, 340), e("bike", 1, 345), e("bike", 0, 381)));
        assertEquals("bike345-382 walk382-400", text(e("bike", 1, 345), e("walk", 1, 382), e("walk", 0, 400)));
        assertEquals("walk0-345 bike345-381", text(e("walk", 1, 0), e("bike", 1, 345), e("bike", 0, 381), e("walk", 0, 383)));
        assertEquals("walk0-30", text(e("walk", 1, 0), e("walk", 1, 12), e("walk", 0, 30)));   // asked again in the middle
        assertEquals("", text(e("bike", 0, 381)));
    }
    @Test public void askAgain() {
        long h = 3600_000L; assertTrue(AutoDetectPlugin.askAgain(T, 0, true, 0, 0)); assertTrue(AutoDetectPlugin.askAgain(T, T - h, false, 0, 0)); assertTrue(AutoDetectPlugin.askAgain(T, T - h, true, T - h - 5000, 0)); assertTrue(AutoDetectPlugin.askAgain(T, T - 13 * h, true, 0, 0)); assertFalse(AutoDetectPlugin.askAgain(T, T - h, true, T - 2 * h, 0));
    }
    @Test public void aRecordingAlone() { assertEquals(1, WayFinder.find(new ArrayList<>(), Arrays.asList(new WayFinder.Way("run", T, T + 20 * MIN, 3, false)), 0).size()); }
    private static WayFinder.Way rec(String k, long a, long b, double km) { return new WayFinder.Way(k, T + a * MIN, T + b * MIN, km, false); }
    private static String far(List<WayFinder.Way> w) { StringBuilder b = new StringBuilder(); for (WayFinder.Way x : w) b.append(x.kind).append((x.from - T) / MIN).append('-').append((x.to - T) / MIN).append(' ').append(String.format(java.util.Locale.US, "%.1f", x.km)).append(x.est ? "~ " : " "); return b.toString().trim(); }
    @Test public void severalRecordingsOfOneWay() {
        assertEquals("bike0-30 7.0", far(WayFinder.find(Arrays.asList(e("bike", 1, 0), e("bike", 0, 12), e("bike", 1, 14), e("bike", 0, 30)), Arrays.asList(rec("bike", 0, 12, 3), rec("bike", 14, 30, 4)), 0)));   // a stop of two minutes
        assertEquals("bike4-30 6.5", far(WayFinder.find(Arrays.asList(e("walk", 1, 0), e("walk", 0, 4), e("bike", 1, 4), e("bike", 0, 30)), Arrays.asList(rec("walk", 0, 4, .3), rec("bike", 4, 30, 6.5)), 0)));   // a few steps to the bike
        assertEquals("walk0-10 0.8 bike10-30 5.0", far(WayFinder.find(Arrays.asList(e("walk", 1, 0), e("walk", 0, 10), e("bike", 1, 10), e("bike", 0, 30)), Arrays.asList(rec("bike", 10, 30, 5), rec("walk", 0, 10, .8)), 0)));   // each its own
    }
    @Test public void aStartTheMomentTheOneBeforeEnds() { assertEquals("run20-34 2.2~", far(WayFinder.find(Arrays.asList(e("bike", 1, 0), e("bike", 0, 20), e("run", 1, 20), e("run", 0, 34)), NONE, T + 20 * MIN))); }
    @Test public void theEndWasNeverTold() {
        List<long[]> L = new ArrayList<>(); for (int i = 0; i < 25; i++) L.add(new long[] { T + i * MIN, T + (i + 1) * MIN, 100 });
        List<WayFinder.Way> far = WayFinder.find(Arrays.asList(e("walk", 1, 0), e("walk", 0, 243)), NONE, 0); assertEquals("walk0-243 19.4~", far(far));
        assertEquals("walk0-30 1.9~", far(WayFinder.bySteps(far, Arrays.asList(new ArrayList<>(), L))));                         // 2,500 steps
        assertEquals("walk0-243 19.4~", far(WayFinder.bySteps(far, Arrays.asList(new ArrayList<long[]>()))));                    // nobody counted: as before
        assertEquals("walk0-30 1.9~", far(WayFinder.bySteps(WayFinder.find(Arrays.asList(e("walk", 1, 0), e("walk", 0, 30)), NONE, 0), Arrays.asList(L))));   // a real walk keeps its time
        assertEquals("walk0-60 3.0", far(WayFinder.bySteps(Arrays.asList(rec("walk", 0, 60, 3)), Arrays.asList(L))));           // measured
        assertEquals("bike0-60 15.0~", far(WayFinder.bySteps(WayFinder.find(Arrays.asList(e("bike", 1, 0), e("bike", 0, 60)), NONE, 0), Arrays.asList(L))));
    }
    @Test public void length() {
        List<String> L = new ArrayList<>(); for (int i = 0; i <= 100; i++) L.add((T + i * 3000L) + "," + String.format(java.util.Locale.US, "%.6f", 45 + i * 0.0001) + ",7.600000,5.0,3.7");   // 11.1 m every 3 s
        assertEquals(1.112, WayFinder.km(L, "bike"), 0.01);
        L.add(50, (T + 50 * 3000L) + ",46.000000,7.600000,5.0,3"); L.add(20, "broken"); L.add(21, (T + 60000L) + ",45.5,7.6,80.0,1"); assertEquals(1.112, WayFinder.km(L, "bike"), 0.03);
    }
}
