package com.decelio.breath;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;
import org.junit.Test;

public class CareLogTest {
    @Test public void theSameWordIsCounted() { String l = CareLog.add("", 1, "sitting: has walked"); l = CareLog.add(l, 2, "sitting: has walked"); l = CareLog.add(l, 3, "210 rang"); assertEquals("1|2|2|sitting: has walked\n3|3|1|210 rang", l); }
    @Test public void itStaysShort() { String l = ""; for (int i = 0; i < 400; i++) l = CareLog.add(l, i, "x" + i); assertEquals(CareLog.KEEP, l.split("\n").length); assertTrue(l.endsWith("|x399")); }
}
