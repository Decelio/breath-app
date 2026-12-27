package com.decelio.breath;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Walks, runs and rides that Android noticed and the app has not taken in yet, because nobody has opened it (1.0.45).
 * The same rules as autoSegments() and trackToAct() in www/app/08-detect.js, only shorter: these are shown to a Guardian until the app hands in the real ones.
 * Free of Android classes, so it is tested on the build machine.
 */
final class WayFinder {
    private WayFinder() { }
    static final long GAP = 3 * 60000L, SHORT = 5 * 60000L;

    static final class Way {
        final String kind; final long from, to; double km; boolean est;
        Way(String kind, long from, long to, double km, boolean est) { this.kind = kind; this.from = from; this.to = to; this.km = km; this.est = est; }
        long secs() { return (to - from) / 1000; }
    }
    static final class Event { final String kind; final boolean on; final long t; Event(String kind, boolean on, long t) { this.kind = kind; this.on = on; this.t = t; } }

    static double speed(String k) { return "bike".equals(k) ? 15 : "run".equals(k) ? 9.5 : "walk".equals(k) ? 4.8 : 0; }   // km an hour, when nothing was measured
    private static double cap(String k) { return ("bike".equals(k) ? 45 : "run".equals(k) ? 25 : 12) * 1.3 / 3.6; }

    /** Start and stop events (any order) after `seen`, and the measured recordings: what has ended, at least five minutes long. */
    static List<Way> find(List<Event> events, List<Way> tracks, long seen) {
        List<Event> ev = new ArrayList<>(); for (Event e : events) if (e.t > seen && speed(e.kind) > 0) ev.add(e);
        Collections.sort(ev, (a, b) -> Long.compare(a.t, b.t));
        List<Way> out = new ArrayList<>(); java.util.Map<String, Long> open = new java.util.HashMap<>(); java.util.Map<String, Integer> last = new java.util.HashMap<>();
        for (Event e : ev) {
            if (e.on) { if (!open.containsKey(e.kind)) open.put(e.kind, e.t); continue; }
            Long st = open.remove(e.kind); if (st == null) continue;
            Integer i = last.get(e.kind); Way p = i == null ? null : out.get(i);
            if (p != null && st - p.to < GAP) out.set(i, new Way(e.kind, p.from, Math.max(p.to, e.t), 0, true)); else { out.add(new Way(e.kind, st, e.t, 0, true)); last.put(e.kind, out.size() - 1); }
        }
        List<Way> res = new ArrayList<>(); List<Way> used = new ArrayList<>();
        for (Way w : out) {
            if (w.to - w.from < SHORT || w.to - w.from > 600 * 60000L) continue;
            w.km = speed(w.kind) * w.secs() / 3600d;
            for (Way t : tracks) {
                if (used.contains(t) || t.from > w.to + GAP || t.to < w.from - GAP) continue; used.add(t);
                if (t.km >= 0.1 && Math.min(w.to, t.to) - Math.max(w.from, t.from) >= 0.6 * (w.to - w.from)) { w.km = t.km; w.est = false; }
            }
            res.add(w);
        }
        for (Way t : tracks) if (!used.contains(t) && t.to > seen && t.km >= 0.3 && t.to - t.from >= SHORT) res.add(t);
        return res;
    }

    /** Length of a recording: lines "time,lat,lon,accuracy,speed"; bad fixes, trembling on the spot and impossible jumps do not count. */
    static double km(Iterable<String> lines, String kind) {
        double m = 0, la = 0, lo = 0; long t = 0; boolean first = true;
        for (String l : lines) {
            try {
                String[] c = l.split(","); if (c.length < 4) continue; long q = Long.parseLong(c[0]); double a = Double.parseDouble(c[1]), o = Double.parseDouble(c[2]), acc = Double.parseDouble(c[3]);
                if (!(acc <= 35)) continue;
                if (!first) { double d = dist(la, lo, a, o), s = Math.max(1, (q - t) / 1000d); if (d < Math.max(5, acc * 0.5) || d / s > cap(kind)) continue; m += d; }
                first = false; la = a; lo = o; t = q;
            } catch (NumberFormatException ignored) { }
        }
        return m / 1000d;
    }
    static double dist(double a, double b, double c, double d) {
        double r = Math.PI / 180, x = Math.pow(Math.sin((c - a) * r / 2), 2) + Math.cos(a * r) * Math.cos(c * r) * Math.pow(Math.sin((d - b) * r / 2), 2);
        return 12742000 * Math.asin(Math.sqrt(x));
    }
}
