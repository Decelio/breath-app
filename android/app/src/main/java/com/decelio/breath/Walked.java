package com.decelio.breath;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * "Did you walk just now?" (1.0.33): the last hours of the step counter, one mark every two minutes at most. Every reading of the counter ends up here
 * (open app, background check, opening the app), and every reminder asks here before it speaks. Until 1.0.32 the reminder compared only two background
 * checks with each other, so a walk of a few minutes ago could be missed.
 */
final class Walked {
    private static final String PREFS = "breath_trail", KEY = "t";
    static final long KEEP = 36 * 3600000L, STEP = 2 * 60000L;
    private Walked() { }

    /** "time,count;time,count;..." with a new reading added. A counter that went down (the phone was restarted) starts again. */
    static String add(String trail, long now, float count) {
        StringBuilder b = new StringBuilder(); long prevT = -1; String last = null;
        for (String s : trail == null ? new String[0] : trail.split(";")) {
            int k = s.indexOf(','); if (k < 1) continue; long t; float v;
            try { t = Long.parseLong(s.substring(0, k)); v = Float.parseFloat(s.substring(k + 1)); } catch (NumberFormatException e) { continue; }
            if (v > count || t > now) return now + "," + count;   // restarted, or the clock was set back
            if (now - t > KEEP) { last = s; continue; }           // the newest of the old ones stays: it says where the count stood
            if (last != null) { b.append(last).append(';'); last = null; }
            b.append(s).append(';'); prevT = t;
        }
        if (last != null) b.append(last).append(';');
        if (prevT > 0 && now - prevT < STEP) { return b.substring(0, b.length() - 1); }
        return b.append(now).append(',').append(count).toString();
    }

    /** Steps since `from`, at most: counted from the last mark at or before it. -1 = nobody was looking at that time. */
    static int since(String trail, float count, long from) {
        float base = -1;
        for (String s : trail == null ? new String[0] : trail.split(";")) { int k = s.indexOf(','); if (k < 1) continue; if (Long.parseLong(s.substring(0, k)) > from) break; base = Float.parseFloat(s.substring(k + 1)); }
        return base < 0 || count < base ? -1 : Math.round(count - base);
    }

    /** The marks as pieces [[from, to, steps], ...]: about a quarter of an hour each, the second source for walks nobody told us about. */
    static org.json.JSONArray pieces(String trail) {
        org.json.JSONArray out = new org.json.JSONArray(); long pt = -1; float pv = 0;
        for (String s : trail == null ? new String[0] : trail.split(";")) {
            int k = s.indexOf(','); if (k < 1) continue;
            try { long t = Long.parseLong(s.substring(0, k)); float v = Float.parseFloat(s.substring(k + 1)); if (pt > 0 && t > pt && v > pv) out.put(new org.json.JSONArray().put(pt).put(t).put(Math.round(v - pv))); pt = t; pv = v; } catch (NumberFormatException ignored) { }
        }
        return out;
    }
    static org.json.JSONArray pieces(Context c) { return pieces(prefs(c).getString(KEY, "")); }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static synchronized void note(Context c, float count, long now) { String o = prefs(c).getString(KEY, ""), n = add(o, now, count); if (!n.equals(o)) prefs(c).edit().putString(KEY, n).apply(); }
    static int since(Context c, float count, long from) { return since(prefs(c).getString(KEY, ""), count, from); }
}
