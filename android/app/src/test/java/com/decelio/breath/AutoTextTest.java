package com.decelio.breath;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class AutoTextTest {
    @Test public void englishKeepsLowerCaseActivity() {
        assertEquals("Nice walk! 12 min detected", AutoText.title("Nice {k}! {m} min detected", "Walk", 12, "en"));
    }
    @Test public void persianUsesPersianDigits() {
        assertEquals("پیاده‌روی عالی! ۲۵ دقیقه ثبت شد", AutoText.title("{k} عالی! {m} دقیقه ثبت شد", "پیاده‌روی", 25, "fa"));
    }
    @Test public void italianTemplate() {
        assertEquals("Camminata: 40 min rilevati 👏", AutoText.title("{k}: {m} min rilevati 👏", "Camminata", 40, "it"));
    }
}
