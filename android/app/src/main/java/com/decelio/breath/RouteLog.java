package com.decelio.breath;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.io.FileWriter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * The route on disk, one line per event: "F,time,lat,lon,accuracy,speed,altitude", "P,time" (paused), "R,time" (going on).
 * Everything is written the moment it happens, so a walk survives even if Android closes Breath half-way.
 */
class RouteLog {
    static String fix(long t, double la, double lo, float acc, float speed, double alt) {
        return String.format(Locale.ROOT, "F,%d,%.6f,%.6f,%.1f,%.2f,%.1f", t, la, lo, acc, speed, alt);
    }

    static synchronized boolean append(File f, String line) {
        try (FileWriter w = new FileWriter(f, true)) { w.write(line + "\n"); return true; } catch (Exception e) { return false; }
    }

    /** Lines from number "from" on. A half-written last line (the phone died while writing) is left out. */
    static synchronized List<String> read(File f, int from) {
        List<String> out = new ArrayList<>();
        if (!f.exists()) return out;
        try (BufferedReader r = new BufferedReader(new FileReader(f))) {
            String l; int i = 0;
            while ((l = r.readLine()) != null) { if (i++ >= from) out.add(whole(l) ? l : ""); }
        } catch (Exception ignored) { }
        return out;
    }

    static boolean whole(String l) {
        String[] c = l.split(",");
        return c.length >= 2 && ((c[0].equals("F") && c.length == 7) || c[0].equals("P") || c[0].equals("R"));
    }
}
