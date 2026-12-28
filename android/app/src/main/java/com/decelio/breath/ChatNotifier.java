package com.decelio.breath;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.Person;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Telegram-style chat notifications: one per chat (direct or group) with its latest lines and the number of new
 * messages, bundled under a summary when several chats wait. Opening the chat in Breath clears it (SystemPlugin.clearChat).
 */
public final class ChatNotifier {
    static final String CHANNEL = "social", GROUP = "breath_chats", PREFS = "breath_chat_notifs";
    static final int SUMMARY_ID = 1999, KEEP = 6;

    static synchronized void add(Context c, Map<String, String> d) {
        try {
            String chat = d.get("chat");
            SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            JSONObject all = new JSONObject(sp.getString("all", "{}"));
            JSONObject one = all.optJSONObject(chat); if (one == null) one = new JSONObject();
            JSONArray lines = one.optJSONArray("lines"); if (lines == null) lines = new JSONArray();
            lines.put(new JSONObject().put("s", val(d, "sender")).put("t", val(d, "text")).put("at", System.currentTimeMillis()));
            while (lines.length() > KEEP) lines.remove(0);
            one.put("lines", lines).put("n", one.optInt("n", 0) + 1).put("title", val(d, "title")).put("type", val(d, "type"))
               .put("ref", val(d, "ref")).put("actor", val(d, "actor_id")).put("name", val(d, "sender"));
            all.put(chat, one);
            sp.edit().putString("all", all.toString()).apply();
            show(c, chat, one, all.length());
        } catch (Exception ignored) { }
    }

    private static void show(Context c, String chat, JSONObject one, int chats) throws Exception {
        ensureChannel(c);
        boolean group = chat.startsWith("g:");
        int n = one.optInt("n", 1);
        NotificationCompat.MessagingStyle style = new NotificationCompat.MessagingStyle(new Person.Builder().setName("You").build());
        if (group) style.setConversationTitle(one.optString("title")).setGroupConversation(true);
        JSONArray lines = one.getJSONArray("lines");
        for (int i = 0; i < lines.length(); i++) {
            JSONObject l = lines.getJSONObject(i);
            style.addMessage(l.optString("t"), l.optLong("at"), new Person.Builder().setName(l.optString("s")).build());
        }
        String title = group ? one.optString("title") : one.optString("name");
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_breath).setColor(0xFF10B981)
            .setContentTitle(n > 1 ? title + " (" + n + ")" : title)
            .setContentText(lines.getJSONObject(lines.length() - 1).optString("t"))
            .setStyle(style).setNumber(n).setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE).setPriority(NotificationCompat.PRIORITY_HIGH)
            .setGroup(GROUP).setContentIntent(open(c, chat, one));
        NotificationManagerCompat nm = NotificationManagerCompat.from(c);
        if (!nm.areNotificationsEnabled()) return;
        try {
            nm.notify(chat.hashCode(), b.build());
            if (chats > 1) {
                nm.notify(SUMMARY_ID, new NotificationCompat.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_stat_breath).setColor(0xFF10B981)
                    .setContentTitle("Breath").setGroup(GROUP).setGroupSummary(true).setAutoCancel(true)
                    .setStyle(new NotificationCompat.InboxStyle().setSummaryText(chats + " chats")).build());
            }
        } catch (SecurityException ignored) { }
    }

    /** Tapping opens Breath straight in that chat: breath://open?chat=…&type=…&ref=…&actor=…&name=… */
    private static PendingIntent open(Context c, String chat, JSONObject one) {
        Uri u = new Uri.Builder().scheme("breath").authority("open").appendQueryParameter("chat", chat)
            .appendQueryParameter("type", one.optString("type")).appendQueryParameter("ref", one.optString("ref"))
            .appendQueryParameter("actor", one.optString("actor")).appendQueryParameter("name", chat.startsWith("g:") ? one.optString("title") : one.optString("name")).build();
        Intent i = new Intent(Intent.ACTION_VIEW, u, c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, chat.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Called when the chat is opened in the app (or all, with chat = null). */
    static synchronized void clear(Context c, String chat) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        NotificationManagerCompat nm = NotificationManagerCompat.from(c);
        try {
            JSONObject all = new JSONObject(sp.getString("all", "{}"));
            if (chat == null) { java.util.Iterator<String> it = all.keys(); while (it.hasNext()) nm.cancel(it.next().hashCode()); all = new JSONObject(); }
            else { all.remove(chat); nm.cancel(chat.hashCode()); }
            if (all.length() < 2) nm.cancel(SUMMARY_ID);
            sp.edit().putString("all", all.toString()).apply();
        } catch (Exception ignored) { }
    }

    /** Requests, comments, likes, nudges: Firebase shows them itself while Breath is closed, with the tag "FCM-Notification:<time>". Reminders, recordings and chats are left alone. */
    static boolean seen(String what, String tag, String channel) {
        return "detected".equals(what) ? AutoDetectReceiver.CHANNEL.equals(channel) : tag != null && tag.startsWith("FCM-Notification");
    }

    static void clearSeen(Context c, String what) {
        try {
            NotificationManager m = c.getSystemService(NotificationManager.class); if (m == null) return;
            for (android.service.notification.StatusBarNotification s : m.getActiveNotifications()) if (seen(what, s.getTag(), s.getNotification().getChannelId())) m.cancel(s.getTag(), s.getId());
        } catch (Exception ignored) { }
    }

    private static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager m = c.getSystemService(NotificationManager.class);
        if (m != null && m.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Friends and messages", NotificationManager.IMPORTANCE_HIGH);
            m.createNotificationChannel(ch);
        }
    }

    private static String val(Map<String, String> d, String k) { String v = d.get(k); return v == null ? "" : v; }
}
