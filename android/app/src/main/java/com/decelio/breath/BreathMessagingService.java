package com.decelio.breath;

import android.app.ActivityManager;
import android.content.Context;
import androidx.annotation.NonNull;
import com.capacitorjs.plugins.pushnotifications.MessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/**
 * Replaces Capacitor's push service (see AndroidManifest): chat messages arrive as data only and become one
 * notification per chat (ChatNotifier), like Telegram. Everything still reaches the app's JavaScript when it runs.
 */
public class BreathMessagingService extends MessagingService {
    @Override
    public void onMessageReceived(@NonNull RemoteMessage msg) {
        Map<String, String> d = msg.getData();
        if (d.containsKey("chat") && !inForeground(this)) ChatNotifier.add(this, d);
        super.onMessageReceived(msg);
    }

    static boolean inForeground(Context c) {
        ActivityManager.RunningAppProcessInfo info = new ActivityManager.RunningAppProcessInfo();
        ActivityManager.getMyMemoryState(info);
        return info.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND;
    }
}
