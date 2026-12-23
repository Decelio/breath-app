package com.decelio.breath;

/**
 * Saves the battery when a recording is on but the person is not moving (a long lunch, or "Finish" was forgotten).
 * After 10 minutes at one place the GPS is asked every 30 seconds instead of every second; the first real move brings it back at once.
 * After 60 minutes the person is reminded, once per stop. Plain Java, so it can be tested without a phone.
 */
class StillGuard {
    static final int NORMAL = 0, SLOW = 1, REMIND = 2;
    static final long SLOW_AFTER = 10 * 60000L, REMIND_AFTER = 60 * 60000L;
    private double la, lo;
    private long since = -1;
    private boolean told, slow;

    /** One position (t in milliseconds of the phone's own clock). Returns NORMAL, SLOW or (once per stop) REMIND. */
    int feed(long t, double la, double lo, float acc) {
        if (acc > 80 && since >= 0) return state(t);   // too vague to say that somebody moved
        if (since < 0 || meters(this.la, this.lo, la, lo) > Math.max(40, acc * 1.5)) { this.la = la; this.lo = lo; since = t; told = false; }
        return state(t);
    }
    void moved(long t) { since = -1; told = false; }

    private int state(long t) {
        slow = t - since >= SLOW_AFTER;
        if (!told && t - since >= REMIND_AFTER) { told = true; return REMIND; }
        return slow ? SLOW : NORMAL;
    }
    static double meters(double a, double b, double c, double d) {
        double k = Math.cos(Math.toRadians((a + c) / 2)), x = (d - b) * k, y = c - a; return Math.sqrt(x * x + y * y) * 111320;
    }
}
