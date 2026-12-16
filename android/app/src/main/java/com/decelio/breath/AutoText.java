package com.decelio.breath;

import java.text.NumberFormat;
import java.util.Locale;

/** Builds the "activity detected" notification title from the template the app sends in the user's language. */
public final class AutoText {
    private AutoText() { }

    public static String title(String template, String kind, long minutes, String lang) {
        String m = NumberFormat.getIntegerInstance(Locale.forLanguageTag(lang == null ? "en" : lang)).format(minutes);
        String k = kind == null ? "" : kind;
        // English template starts with "Nice {k}" — keep the activity name lower-case there ("Nice walk!").
        if ("en".equals(lang) && template.startsWith("Nice {k}")) k = k.toLowerCase(Locale.ROOT);
        return template.replace("{k}", k).replace("{m}", m);
    }
}
