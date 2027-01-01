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
    private static int rank(String k) { return "bike".equals(k) ? 3 : "run".equals(k) ? 2 : "walk".equals(k) ? 1 : 9; }
    private static void add(List<Way> l, String k, long a, long b) { if (b > a) l.add(new Way(k, a, b, 0, true)); }
    private static double cap(String k) { return ("bike".equals(k) ? 45 : "run".equals(k) ? 25 : 12) * 1.3 / 3.6; }

    /** Start and stop events (any order) after `seen`, and the measured recordings: what has ended, at least five minutes long. */
    static List<Way> find(List<Event> events, List<Way> tracks, long seen) {
        List<Event> ev = new ArrayList<>(); for (Event e : events) if (e.t >= seen && (speed(e.kind) > 0 || "vehicle".equals(e.kind))) ev.add(e);
        Collections.sort(ev, (a, b) -> Long.compare(a.t, b.t));
        List<Way> seg = new ArrayList<>(); java.util.Map<String, long[]> open = new java.util.HashMap<>();   // kind -> { start, where another kind began (0 = none) }
        long end = 0;
        for (Event e : ev) {
            end = e.t; long[] o = open.get(e.kind);
            if (e.on) {
                for (java.util.Map.Entry<String, long[]> x : open.entrySet()) if (!x.getKey().equals(e.kind) && x.getValue()[1] == 0) x.getValue()[1] = e.t;
                if (o == null || o[1] > 0 || e.t - o[0] > 3 * 3600000L) { if (o != null && o[1] > 0) add(seg, e.kind, o[0], o[1]); open.put(e.kind, new long[] { e.t, 0 }); }   // its end was lost
            } else if (o != null) { add(seg, e.kind, o[0], o[1] > 0 && e.t - o[0] > 6 * 3600000L ? o[1] : e.t); open.remove(e.kind); }
        }
        for (java.util.Map.Entry<String, long[]> x : open.entrySet()) if (x.getValue()[1] > 0 && end - x.getValue()[1] > 10 * 60000L) add(seg, x.getKey(), x.getValue()[0], x.getValue()[1]);
        Collections.sort(seg, (a, b) -> Long.compare(a.from, b.from));
        List<Way> mer = new ArrayList<>(); java.util.Map<String, Integer> last = new java.util.HashMap<>();
        for (Way g : seg) {
            Integer i = last.get(g.kind); Way p = i == null ? null : mer.get(i);
            if (p != null && g.from - p.to < GAP) mer.set(i, new Way(g.kind, p.from, Math.max(p.to, g.to), 0, true)); else { mer.add(g); last.put(g.kind, mer.size() - 1); }
        }
        List<Way> out = new ArrayList<>();   // a ride inside a "walk" is a ride
        for (Way g : mer) {
            List<Way> part = new ArrayList<>(); part.add(g);
            for (Way h : mer) if (rank(h.kind) > rank(g.kind) && h.to - h.from >= SHORT) {
                List<Way> q = new ArrayList<>(); for (Way x : part) if (h.to <= x.from || h.from >= x.to) q.add(x); else { add(q, x.kind, x.from, h.from); add(q, x.kind, h.to, x.to); }
                part = q;
            }
            out.addAll(part);
        }
        List<Way> res = new ArrayList<>();
        for (Way w : out) if (speed(w.kind) > 0 && w.to - w.from >= SHORT && w.to - w.from <= 600 * 60000L) { w.km = speed(w.kind) * w.secs() / 3600d; res.add(w); }
        // one way can have several recordings (a new one starts after every stop); each belongs to one way only: tracksOf() in 08-detect.js
        java.util.Map<Way, List<Way>> by = new java.util.HashMap<>(); List<Way> used = new ArrayList<>();
        for (Way t : tracks) {
            Way best = null; long most = Long.MIN_VALUE;
            for (Way w : res) {
                boolean same = w.kind.equals(t.kind); long ov = Math.min(w.to, t.to) - Math.max(w.from, t.from), v = ov + (same ? 1_000_000_000L : 0);
                if ((same ? ov >= -GAP : ov > 0 && ov >= (t.to - t.from) / 2) && v > most) { most = v; best = w; }
            }
            if (best == null) continue;
            used.add(t); List<Way> l = by.get(best); if (l == null) by.put(best, l = new ArrayList<>()); l.add(t);
        }
        for (Way w : res) {
            List<Way> l = by.get(w); if (l == null) continue; double km = 0; long over = 0;
            for (Way t : l) { km += t.km; over += Math.max(0, Math.min(w.to, t.to) - Math.max(w.from, t.from)); }
            if (km >= 0.1 && over >= 0.6 * (w.to - w.from)) { w.km = km; w.est = false; }
        }
        for (Way t : tracks) if (!used.contains(t) && t.to > seen && t.km >= 0.3 && t.to - t.from >= SHORT) res.add(t);
        return res;
    }

    /**
     * What Android called a walk can hold hours of sitting, when it never told the end (1.0.63: 1.9 km "lasted" 243 minutes and a Guardian read 19 km until the app was opened).
     * sources = pieces { from, to, steps }, one list for each way of counting. Only guessed walks and runs of twenty minutes or more; trimWalk() in 08-detect.js, without taking several walks apart.
     */
    static List<Way> bySteps(List<Way> ways, List<List<long[]>> sources) {
        List<Way> out = new ArrayList<>();
        for (Way w : ways) {
            double n = 0; if (unsure(w)) for (List<long[]> l : sources) n = Math.max(n, steps(l, w.from, w.to));
            double min = w.secs() / 60d; if (n <= 0 || n / min >= 220) { out.add(w); continue; }
            long to = n / min >= 40 ? w.to : Math.min(w.to, w.from + Math.max(300, Math.round(n / 105 * 78)) * 1000L);
            out.add(new Way(w.kind, w.from, to, n * ("run".equals(w.kind) ? 1.1 : 0.76) / 1000, true));
        }
        return out;
    }
    /** Only guessed, on foot and long enough to hold a forgotten end. */
    static boolean unsure(Way w) { return w.est && rank(w.kind) < 3 && w.secs() >= 1200; }
    private static double steps(List<long[]> l, long a, long b) { double n = 0; for (long[] p : l) n += p[2] * (double) Math.max(0, Math.min(b, p[1]) - Math.max(a, p[0])) / Math.max(1, p[1] - p[0]); return n; }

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
