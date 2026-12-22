package com.decelio.breath;

import static org.junit.Assert.*;

import org.junit.Test;

import java.io.File;
import java.io.FileWriter;
import java.util.List;
import java.util.Locale;

public class RouteLogTest {
    @Test public void writesNumbersTheSameInEveryLanguage() {
        Locale.setDefault(new Locale("fa", "IR"));
        assertEquals("F,1700000000000,45.062800,7.693600,4.5,1.60,220.0", RouteLog.fix(1700000000000L, 45.0628, 7.6936, 4.5f, 1.6f, 220));
    }
    @Test public void readsFromALineAndSkipsAHalfWrittenOne() throws Exception {
        File f = File.createTempFile("route", ".csv");
        RouteLog.append(f, "R,1"); RouteLog.append(f, RouteLog.fix(2, 45, 7, 5, 1, 200)); RouteLog.append(f, "P,3");
        try (FileWriter w = new FileWriter(f, true)) { w.write("F,4,45.1"); }
        List<String> l = RouteLog.read(f, 1);
        assertEquals(3, l.size()); assertTrue(l.get(0).startsWith("F,2")); assertEquals("P,3", l.get(1)); assertEquals("", l.get(2));
    }
}
