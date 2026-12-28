package com.decelio.breath;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

/** A recording that Android broke off is not lost (1.0.49). */
public class AutoTrackTest {
    @Test public void aWholeLineAndACutOne() {
        assertEquals(1798106400000L, AutoTrackService.lineTime("1798106400000,45.062800,7.693600,8.0,1.40"));
        assertEquals(0, AutoTrackService.lineTime("1798106400000,45.0628,7.69"));
        assertEquals(0, AutoTrackService.lineTime("1798106400000,45.0628,7.6936,8.0,-"));
        assertEquals(0, AutoTrackService.lineTime("")); assertEquals(0, AutoTrackService.lineTime(null));
    }
    @Test public void theFileGetsTheTimeOfItsLastPoint() {
        assertEquals("done_1000_5000_bike.csv", AutoTrackService.doneName("cur_1000_bike.csv", 5000));
        assertNull(AutoTrackService.doneName("cur_1000_bike.csv", 0)); assertNull(AutoTrackService.doneName("cur_x_bike.csv", 5000)); assertNull(AutoTrackService.doneName("cur_1000.csv", 5000));
    }
}
