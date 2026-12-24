package com.decelio.breath;

import android.content.Context;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.Iterator;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The words of the water and "time to move" reminders, read from the installed version (www/care.json, made by docs/make-care.js).
 * Until 1.0.33 an alarm kept the words of the day it was planned, so after an update the old ones came back until Breath was opened (seen on the second copy of a Dual phone).
 */
final class CareText {
    static String key(int id) { return id >= 210 && id <= 217 ? "water" : id == MoveReminder.NOTIF_ID ? "move" : null; }

    /** The language the app gave; for plans of older versions the one whose button says the same as the kept one. */
    static String lang(JSONObject all, String given, String m15) {
        if (given != null && all.has(given)) return given;
        for (Iterator<String> i = all.keys(); i.hasNext(); ) { String l = i.next(); JSONObject o = all.optJSONObject(l); if (o != null && m15 != null && m15.equals(o.optString("m15"))) return l; }
        return null;
    }

    /** {title, body} of this version, or the kept ones where this version has none. */
    static String[] words(JSONObject all, int id, String lang, String title, String body) {
        String k = key(id); JSONObject o = lang == null || k == null ? null : all.optJSONObject(lang); JSONArray w = o == null ? null : o.optJSONArray(k);
        return w == null || w.length() < 2 ? new String[] { title, body } : new String[] { w.optString(0), w.optString(1) };
    }

    static String[] now(Context c, int id, String title, String body) {
        if (key(id) == null) return new String[] { title, body };
        try (InputStream in = c.getAssets().open("public/care.json")) {
            ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] q = new byte[4096]; for (int n; (n = in.read(q)) > 0; ) b.write(q, 0, n);
            JSONObject all = new JSONObject(b.toString("UTF-8")); android.content.SharedPreferences sp = HealthAlarm.prefs(c);
            return words(all, id, lang(all, sp.getString("lang", null), sp.getString("m15", null)), title, body);
        } catch (Exception e) { return new String[] { title, body }; }
    }

    private CareText() { }
}
