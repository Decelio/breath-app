package com.decelio.breath;

import org.json.JSONObject;

import java.util.Calendar;
import java.util.TimeZone;

/**
 * Pure bookkeeping for Android's step counter (steps since the phone last rebooted).
 * Every reading adds (value - lastValue) to the day(s) between the two readings, so steps taken
 * while Breath is closed are still counted. A drop in the value means the phone rebooted.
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

    /** Record a counter reading taken at time t. */
    public void record(float value, long t) {
        if (value < 0) return;
        if (lastValue < 0) { lastValue = value; lastTime = t; return; }    // first reading ever: start from here
        if (t < lastTime) t = lastTime;
        float delta = value >= lastValue ? value - lastValue : value;      // counter went down = reboot
        if (delta > 0) spread(delta, lastTime, t);
        lastValue = value; lastTime = t;
    }

    /** Add steps evenly over [from, to], splitting at midnights. */
    void spread(float steps, long from, long to) {
        try {
            if (to - from <= 0) { add(dayKey(to, tz), steps); return; }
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
        days.put(k, days.optDouble(k, 0d) + n);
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
    }

    public String toJson() {
        try { JSONObject o = new JSONObject(); o.put("lv", lastValue); o.put("lt", lastTime); o.put("d", days); return o.toString(); }
        catch (Exception e) { return "{}"; }
    }

    public static StepLog fromJson(String s, TimeZone tz) {
        StepLog l = new StepLog(tz);
        try { JSONObject o = new JSONObject(s); l.lastValue = (float) o.optDouble("lv", -1); l.lastTime = o.optLong("lt", 0); JSONObject d = o.optJSONObject("d"); if (d != null) l.days = d; }
        catch (Exception ignored) { }
        return l;
    }
}
