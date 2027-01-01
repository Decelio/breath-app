package com.decelio.breath;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * What became of every reminder (1.0.61): planned, rung, shown, or kept quiet and why. On 1 January 2027 the owner got none for water or sitting and nobody could say
 * whether Android never rang, Breath stayed silent, or they were switched off. Only on this phone; it leaves it in the full report alone, when a moderator copies it.
 */
final class CareLog {
    private static final String PREFS = "breath_care_log", KEY = "l";
    static final int KEEP = 120;
    private CareLog() { }

    /** Lines "time what" (newest last). The same word as the last line only raises its count: a check every quarter of an hour must not push the rest out. */
    static String add(String log, long now, String what) {
        String[] l = log == null || log.isEmpty() ? new String[0] : log.split("\n"); int n = l.length;
        if (n > 0) { String[] p = l[n - 1].split("\\|", 4); if (p.length == 4 && p[3].equals(what)) { l[n - 1] = p[0] + "|" + now + "|" + (Integer.parseInt(p[2]) + 1) + "|" + what; return String.join("\n", l); } }
        StringBuilder b = new StringBuilder(); for (int i = Math.max(0, n - KEEP + 1); i < n; i++) b.append(l[i]).append('\n');
        return b.append(now).append('|').append(now).append("|1|").append(what).toString();
    }
    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static synchronized void add(Context c, String what) { try { prefs(c).edit().putString(KEY, add(prefs(c).getString(KEY, ""), System.currentTimeMillis(), what)).apply(); } catch (RuntimeException ignored) { } }
    static String all(Context c) { return prefs(c).getString(KEY, ""); }
}
