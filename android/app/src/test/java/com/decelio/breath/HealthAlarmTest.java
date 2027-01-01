package com.decelio.breath;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.Calendar;
import java.util.TimeZone;
import org.junit.Test;

public class HealthAlarmTest {
    static final TimeZone TZ = TimeZone.getTimeZone("Europe/Rome");
    static long at(int month, int d, int h, int m) { Calendar c = Calendar.getInstance(TZ); c.clear(); c.set(2027, month, d, h, m); return c.getTimeInMillis(); }

    @Test public void speaksOnlyAfterTheFirstQuietDay() throws Exception {
        org.json.JSONObject d = new org.json.JSONObject().put("2027-01-03", 5200d).put("2027-01-04", 640d); org.json.JSONArray none = new org.json.JSONArray();
        assertTrue(HealthAlarm.firstDry(d, none, 1000, "2027-01-04", "2027-01-03"));
        assertFalse(HealthAlarm.firstDry(d, none, 500, "2027-01-04", "2027-01-03"));
        assertFalse(HealthAlarm.firstDry(d, none, 1000, "2027-01-05", "2027-01-04"));
        assertFalse(HealthAlarm.firstDry(d, new org.json.JSONArray().put("2027-01-04"), 1000, "2027-01-04", "2027-01-03"));
    }
    @Test public void yesterdayOverTheClockChange() { assertEquals(at(2, 27, 10, 10), HealthAlarm.before(at(2, 28, 10, 10), 1, TZ)); }
    @Test public void anOldPlanSpeaksTheWordsOfThisVersion() throws Exception {
        org.json.JSONObject all = new org.json.JSONObject("{\"en\":{\"m15\":\"In 15 min\",\"water\":[\"Water reminder\",\"W\"],\"move\":[\"M\",\"m\"]},\"fa\":{\"m15\":\"\u06f1\u06f5\",\"water\":[\"new\",\"words\"]}}");
        assertEquals("fa", CareText.lang(all, null, "\u06f1\u06f5")); assertEquals("en", CareText.lang(all, "en", "\u06f1\u06f5")); assertEquals(null, CareText.lang(all, null, "?"));
        assertEquals("new", CareText.words(all, 213, "fa", "old", "thirsty")[0]); assertEquals("words", CareText.words(all, 217, "fa", "old", "thirsty")[1]); assertEquals("M", CareText.words(all, 4242, "en", "old", "x")[0]);
        assertEquals("old", CareText.words(all, 4242, "fa", "old", "x")[0]); assertEquals("old", CareText.words(all, 101, "en", "old", "x")[0]); assertEquals("old", CareText.words(all, 210, null, "old", "x")[0]);
    }
    @Test public void laterToday() { assertEquals(at(0, 5, 11, 0), HealthAlarm.next(at(0, 5, 9, 30), 11, 0, TZ)); }
    @Test public void tomorrowWhenPassed() { assertEquals(at(0, 6, 11, 0), HealthAlarm.next(at(0, 5, 11, 0), 11, 0, TZ)); }
    @Test public void sameClockTimeAfterTheClockChange() { assertEquals(at(2, 28, 11, 0), HealthAlarm.next(at(2, 27, 12, 0), 11, 0, TZ)); }
    @Test public void aReminderThatNeverRang() {
        long m = 60000L, due = 1000 * m; assertTrue(HealthAlarm.missed(due, 0, due + 21 * m, 0)); assertFalse("rang", HealthAlarm.missed(due, due + 9 * m, due + 90 * m, 0)); assertFalse("may still come", HealthAlarm.missed(due, 0, due + 10 * m, 0));
        assertFalse("the phone was off", HealthAlarm.missed(due, 0, due + 90 * m, due + 30 * m)); assertFalse("never planned", HealthAlarm.missed(0, 0, due, 0)); assertTrue("rang yesterday only", HealthAlarm.missed(due, due - 1440 * m, due + 60 * m, 0));
    }
}
