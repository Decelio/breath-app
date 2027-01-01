package com.decelio.breath;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Hands in the steps of the last days, and what Android noticed, while Breath is closed (1.0.45): without it a Guardian saw nothing until the app was opened.
 * The app gives the address and a key that can only do this one thing (SystemPlugin.setHandIn). Called by StepWorker, at most twice an hour and only when something has changed.
 * No place and no route ever leaves the phone here.
 */
final class HandIn {
    private HandIn() { }
    static final String PREFS = "breath_handin"; static final long EVERY = 25 * 60000L;

    static void set(Context c, String url, String anon, String key, long seen, boolean ways) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (url == null || key == null || key.isEmpty() || !url.startsWith("https://")) { sp.edit().clear().apply(); return; }
        SharedPreferences.Editor e = sp.edit().putString("url", url).putString("anon", anon).putString("key", key).putLong("seen", seen).putBoolean("ways", ways);
        if (!key.equals(sp.getString("key", ""))) e.remove("sent").remove("at"); e.apply();
    }

    /** Blocks; only from a background thread. */
    static void run(Context c, long now) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); String key = sp.getString("key", ""), url = sp.getString("url", "");
        long at = sp.getLong("at", 0); if (key.isEmpty() || (now >= at && now - at < EVERY)) return;
        try {
            JSONObject days = new JSONObject(), all = StepStore.load(c).days; TimeZone tz = TimeZone.getDefault();
            for (int i = 0; i < 7; i++) { String k = StepLog.dayKey(HealthAlarm.before(now, i, tz), tz); if (all.has(k)) days.put(k, Math.round(all.optDouble(k, 0))); }
            JSONObject b = new JSONObject(); b.put("k", key); b.put("days", days); b.put("ways", sp.getBoolean("ways", false) ? ways(c, sp.getLong("seen", 0), now) : new JSONArray());
            String body = b.toString(); if (body.equals(sp.getString("sent", "")) && now - at < 6 * 3600000L) return;
            int r = send(url, sp.getString("anon", ""), body); if (r == FAILED) return;   // tried again a quarter of an hour later
            if (r == UNKNOWN) { sp.edit().clear().apply(); return; }   // the key is gone (account deleted): forget it; the app asks for a new one
            sp.edit().putString("sent", body).putLong("at", now).apply();
        } catch (Exception ignored) { }
    }

    static final int DONE = 1, UNKNOWN = 0, FAILED = -1;
    static int send(String url, String anon, String body) {
        HttpURLConnection h = null;
        try {
            h = (HttpURLConnection) new URL(url + "/rest/v1/rpc/bg_put").openConnection();
            h.setConnectTimeout(15000); h.setReadTimeout(15000); h.setRequestMethod("POST"); h.setDoOutput(true);
            h.setRequestProperty("Content-Type", "application/json"); h.setRequestProperty("apikey", anon);
            try (OutputStream o = h.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
            if (h.getResponseCode() / 100 != 2) return FAILED;
            byte[] q = new byte[16]; int n; try (InputStream in = h.getInputStream()) { n = in.read(q); }
            String a = new String(q, 0, Math.max(0, n), StandardCharsets.UTF_8).trim(); return a.startsWith("true") ? DONE : a.startsWith("false") ? UNKNOWN : FAILED;
        } catch (Exception e) { return FAILED; } finally { if (h != null) h.disconnect(); }
    }

    private static List<long[]> pieces(JSONArray a) { List<long[]> l = new ArrayList<>(); for (int i = 0; a != null && i < a.length(); i++) { JSONArray p = a.optJSONArray(i); if (p != null && p.length() == 3) l.add(new long[] { p.optLong(0), p.optLong(1), p.optLong(2) }); } return l; }

    static JSONArray ways(Context c, long seen, long now) throws org.json.JSONException {
        SharedPreferences sp = c.getSharedPreferences(AutoDetectReceiver.PREFS, Context.MODE_PRIVATE); JSONArray out = new JSONArray(); if (!sp.getBoolean("enabled", false)) return out;
        seen = Math.max(seen, now - 3 * 86400000L);
        List<WayFinder.Event> ev = new ArrayList<>(); JSONArray a = new JSONArray(sp.getString(AutoDetectReceiver.KEY, "[]"));
        for (int i = 0; i < a.length(); i++) { JSONObject o = a.optJSONObject(i); if (o != null) ev.add(new WayFinder.Event(o.optString("k"), o.optInt("e") == 1, o.optLong("t"))); }
        AutoTrackService.rescue(c); List<WayFinder.Way> tr = new ArrayList<>(); File[] f = new File(c.getFilesDir(), AutoTrackService.DIR).listFiles((d, n) -> n.startsWith("done_") && n.endsWith(".csv"));
        if (f != null) for (File x : f) try {
            String[] p = x.getName().replace(".csv", "").split("_"); List<String> L = new ArrayList<>();
            try (BufferedReader r = new BufferedReader(new FileReader(x))) { String l; while ((l = r.readLine()) != null) if (AutoTrackService.lineTime(l) > 0) L.add(l); }
            tr.add(new WayFinder.Way(p[3], Long.parseLong(p[1]), Long.parseLong(p[2]), WayFinder.km(L, p[3]), false));
        } catch (Exception ignored) { }
        List<WayFinder.Way> found = WayFinder.find(ev, tr, seen); long from = now; for (WayFinder.Way w : found) if (WayFinder.unsure(w)) from = Math.min(from, w.from);
        if (from < now) { List<List<long[]>> steps = new ArrayList<>(); steps.add(pieces(Walked.pieces(c))); steps.add(pieces(StepMinutes.read(c, from, now))); found = WayFinder.bySteps(found, steps); }   // the steps are asked only when there is something to check
        for (WayFinder.Way w : found) { if (w.km < 0.2 || out.length() >= 12) continue; JSONObject o = new JSONObject();
            o.put("k", w.kind); o.put("s", w.secs()); o.put("km", Double.parseDouble(String.format(Locale.US, "%.2f", w.km))); o.put("t", w.from); o.put("e", w.est); out.put(o); }
        return out;
    }
}
