package com.decelio.breath;

import static org.junit.Assert.assertEquals;

import java.util.Calendar;
import java.util.TimeZone;
import org.junit.Test;

public class HealthAlarmTest {
    static final TimeZone TZ = TimeZone.getTimeZone("Europe/Rome");
    static long at(int month, int d, int h, int m) { Calendar c = Calendar.getInstance(TZ); c.clear(); c.set(2027, month, d, h, m); return c.getTimeInMillis(); }

    @Test public void laterToday() { assertEquals(at(0, 5, 11, 0), HealthAlarm.next(at(0, 5, 9, 30), 11, 0, TZ)); }
    @Test public void tomorrowWhenPassed() { assertEquals(at(0, 6, 11, 0), HealthAlarm.next(at(0, 5, 11, 0), 11, 0, TZ)); }
    @Test public void sameClockTimeAfterTheClockChange() { assertEquals(at(2, 28, 11, 0), HealthAlarm.next(at(2, 27, 12, 0), 11, 0, TZ)); }
}
