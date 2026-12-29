package com.decelio.breath;

import org.json.JSONObject;

import java.util.Calendar;
import java.util.TimeZone;

/**
 * Pure bookkeeping for Android's step counter (steps since the phone last rebooted).
 * Every reading adds (value - lastValue) to the day(s) between the two readings, so steps taken
 * while Breath is closed are still counted.
 * Kept free of Android classes so it can be unit-tested on the build machine.
 */
public class StepLog {
    public float lastValue = -1f;
    public long lastTime = 0L;
    public JSONObject days = new JSONObject();   // "YYYY-MM-DD" -> steps
    private final TimeZone tz;

    public StepLog(TimeZone tz) { this.tz = tz; }

    public static String dayKey(long t, TimeZone tz) {
        Calendar c = Calendar.getInstance(tz); c.setTimeInMillis(t);
        return String.format(java.util.Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    static long nextMidnight(long t, TimeZone tz) {
        Calendar c = Calendar.getInstance(tz); c.setTimeInMillis(t);
        c.set(Calendar.HOUR_OF_DAY, 0); c.set(Calendar.MINUTE, 0); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        c.add(Calendar.DAY_OF_MONTH, 1);
        return c.getTimeInMillis();
    }

    // ---- 1.0.23: every reading is checked before it counts ----
    // The counter only goes back to 0 when the phone really restarts. Before, ANY lower value was taken for a restart and the
    // whole counter (all steps since the phone was switched on) was added to today: an older reading arriving late, or a second
    // user / Dual app profile starting (Android sends BOOT_COMPLETED for it too), was enough for 170,000 steps.
    public int boot = -1;                  // the phone's own restart number (Settings.Global.BOOT_COUNT)
    public int version = 1, rejected = 0;
    private float lowValue = -1f; private long lowTime = 0L;
    static final double DAY_MAX = 100000;   // more than a day of non-stop walking
    static final double SUSPECT = 40000;    // old logs only: such a day was made by the fault above
    private static final long HOLD = 2 * 3600000L;

    /** The most steps a person can take in this time: fast running for three hours, then a brisk walk without a break. */
    static double most(long ms) { double s = Math.max(0, ms) / 1000d; return 60 + (s <= 10800 ? s * 3.3 : 10800 * 3.3 + (s - 10800) * 1.8); }

    /** Same phone session (used by tests). */
    public void record(float value, long t) { record(value, t, boot, Long.MAX_VALUE / 4); }

    /** Record a counter reading taken at time t; bootNo = restart number, upMs = time since the restart. */
    public void record(float value, long t, int bootNo, long upMs) {
        if (value < 0 || Float.isNaN(value)) return;
        note(lastTime, t);
        if (version < 2) { repair(value, t, upMs); version = 2; }
        if (lastValue < 0) { base(value, t, bootNo); return; }             // first reading ever: start from here
        if (t < lastTime) t = lastTime;
        boolean restarted = boot >= 0 && bootNo >= 0 ? bootNo != boot : value < lastValue && upMs < t - lastTime;
        if (restarted) {
            long from = Math.max(lastTime, t - upMs);
            if (value <= most(t - from)) spread(value, from, t); else rejected++;
            base(value, t, bootNo); return;
        }
        if (boot < 0) boot = bootNo;
        if (value < lastValue) {                                           // an older reading that arrived late: nothing new
            if (value < lastValue / 2 && lowValue >= 0 && value > lowValue && t - lowTime > 60000L) {   // no: the sensor itself started over and now counts up
                float d = value - lowValue; if (d <= most(t - lowTime)) spread(d, lowTime, t); base(value, t, bootNo); return;
            }
            if (lowValue < 0 || value < lowValue) { lowValue = value; lowTime = t; }
            return;
        }
        float delta = value - lastValue;
        if (delta > most(t - lastTime)) {                                  // impossible: wait for a second reading instead of believing it
            rejected++; if (t - lastTime > HOLD) base(value, t, bootNo); return;
        }
        if (delta > 0) spread(delta, lastTime, t);
        base(value, t, bootNo);
    }

    private void base(float value, long t, int bootNo) { lastValue = value; lastTime = t; if (bootNo >= 0) boot = bootNo; lowValue = -1f; }

    /** Once, for logs written before 1.0.23: days that cannot be true are cleared, and the days since the restart may not exceed the counter. */
    void repair(float value, long t, long upMs) {
        try {
            java.util.List<String> all = new java.util.ArrayList<>(); java.util.Iterator<String> it = days.keys(); while (it.hasNext()) all.add(it.next());
            for (String k : all) if (days.optDouble(k, 0) > SUSPECT) { days.put(k, 0d); rejected++; }
            String bootDay = dayKey(Math.max(0, t - upMs), tz), big = null; double sum = 0;
            for (String k : all) if (k.compareTo(bootDay) > 0) { double v = days.optDouble(k, 0); sum += v; if (big == null || v > days.optDouble(big, 0)) big = k; }
            if (big != null && sum > value) { days.put(big, Math.max(0d, days.optDouble(big, 0) - (sum - value))); rejected++; }
        } catch (Exception ignored) { }
    }

    // ---- 1.0.32: when were the steps taken? ----
    /** The moment a reading belongs to: the sensor's own time stamp (the last step), unless that would make the steps impossible. */
    long when(float value, long stamp, long now) {
        if (stamp <= 0 || stamp > now || now - stamp > 3 * 86400000L) return now;
        long t = Math.max(stamp, lastTime);
        return lastValue >= 0 && value > lastValue && value - lastValue > most(t - lastTime) ? now : t;
    }
    // How probable a step is in each hour: used only when the phone let Breath sleep for more than three hours. Before, eight hours of sleep got as many steps as eight hours of the day.
    private static final double[] HOUR = { .03, .02, .02, .02, .02, .05, .3, .8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, .8, .6, .35, .12 };
    private double weight(long from, long to) {
        double w = 0; Calendar c = Calendar.getInstance(tz);
        for (long x = from; x < to;) { c.setTimeInMillis(x); long left = 3600000L - (c.get(Calendar.MINUTE) * 60000L + c.get(Calendar.SECOND) * 1000L + c.get(Calendar.MILLISECOND)), end = Math.min(to, x + left); w += HOUR[c.get(Calendar.HOUR_OF_DAY)] * (end - x); x = end; }
        return w;
    }
    // For the "step check" page: how often each day was read and the longest silence before a reading (minutes)
    public JSONObject seen = new JSONObject();
    private void note(long last, long t) {
        try { String k = dayKey(t, tz); JSONObject o = seen.optJSONObject(k); if (o == null) { o = new JSONObject(); seen.put(k, o); }
            o.put("n", o.optInt("n", 0) + 1); if (last > 0) o.put("g", Math.max(o.optLong("g", 0L), Math.max(0, t - last) / 60000L)); } catch (Exception ignored) { }
    }

    /** What the phone's own recorder knows: [[from, to, steps], ...] minute by minute. With it, steps after a long sleep go to the day they were taken on (1.0.52). */
    public org.json.JSONArray minutes;
    private double known(long from, long to) {
        double n = 0;
        for (int i = 0; minutes != null && i < minutes.length(); i++) { org.json.JSONArray m = minutes.optJSONArray(i); if (m != null && m.optLong(0) >= from - 60000L && m.optLong(0) < to) n += m.optDouble(2, 0); }
        return n;
    }

    /** Add steps over [from, to], splitting at midnights: evenly for short times, by the hours people walk for long ones. */
    void spread(float steps, long from, long to) {
        try {
            if (to - from <= 0) { add(dayKey(to, tz), steps); return; }
            double told = minutes == null || dayKey(from, tz).equals(dayKey(to, tz)) ? 0 : known(from, to);
            if (told > 0 && told >= steps * 0.5) {   // the total stays the counter's own, only the days come from the recorder
                double rest = steps;
                for (long cur = from; cur < to;) { long end = Math.min(nextMidnight(cur, tz), to); double part = end == to ? rest : steps * known(cur == from ? cur : cur + 60000L, end) / told; add(dayKey(cur, tz), part); rest -= part; cur = end; }
                return;
            }
            if (to - from > 3 * 3600000L) {
                double all = weight(from, to), rest = steps;
                for (long cur = from; cur < to;) { long end = Math.min(nextMidnight(cur, tz), to); double part = end == to ? rest : all > 0 ? steps * weight(cur, end) / all : 0; add(dayKey(cur, tz), part); rest -= part; cur = end; }
                return;
            }
            long span = to - from, cur = from;
            double left = steps;
            while (cur < to) {
                long end = Math.min(nextMidnight(cur, tz), to);
                double part = (end == to) ? left : steps * (double) (end - cur) / span;
                add(dayKey(cur, tz), part);
                left -= part; cur = end;
            }
        } catch (Exception ignored) { }
    }

    private void add(String k, double n) throws org.json.JSONException {
        days.put(k, Math.min(DAY_MAX, days.optDouble(k, 0d) + n));
    }

    public int today(long now) { return (int) Math.round(days.optDouble(dayKey(now, tz), 0d)); }

    /** Keep the last 120 days. */
    public void prune(long now) {
        long cut = now - 120L * 86400000L;
        String cutKey = dayKey(cut, tz);
        java.util.Iterator<String> it = days.keys();
        java.util.List<String> old = new java.util.ArrayList<>();
        while (it.hasNext()) { String k = it.next(); if (k.compareTo(cutKey) < 0) old.add(k); }
        for (String k : old) days.remove(k);
        String near = dayKey(now - 14L * 86400000L, tz); old.clear(); it = seen.keys(); while (it.hasNext()) { String k = it.next(); if (k.compareTo(near) < 0) old.add(k); } for (String k : old) seen.remove(k);
    }

    public String toJson() {
        try { JSONObject o = new JSONObject(); o.put("lv", lastValue); o.put("lt", lastTime); o.put("d", days); o.put("b", boot); o.put("ver", version); o.put("rej", rejected); o.put("s", seen); return o.toString(); }
        catch (Exception e) { return "{}"; }
    }

    public static StepLog fromJson(String s, TimeZone tz) {
        StepLog l = new StepLog(tz);
        try { JSONObject o = new JSONObject(s); l.lastValue = (float) o.optDouble("lv", -1); l.lastTime = o.optLong("lt", 0); JSONObject d = o.optJSONObject("d"); if (d != null) l.days = d; l.boot = o.optInt("b", -1); l.version = o.optInt("ver", d == null ? 2 : 1); l.rejected = o.optInt("rej", 0); JSONObject s2 = o.optJSONObject("s"); if (s2 != null) l.seen = s2; }
        catch (Exception ignored) { }
        return l;
    }
}
