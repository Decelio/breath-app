package com.decelio.breath;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** What leaves the notification bar when it was seen in the app, and what must stay. */
public class ChatNotifierTest {
    @Test public void onlyWhatWasSeen() {
        assertTrue(ChatNotifier.seen("social", "FCM-Notification:123", "social"));
        assertFalse(ChatNotifier.seen("social", null, "social"));             // a chat: goes when the chat is opened
        assertFalse(ChatNotifier.seen("social", null, "breath_autotrack"));   // a recording that is running
        assertTrue(ChatNotifier.seen("detected", null, "breath_detected"));
        assertFalse(ChatNotifier.seen("detected", "FCM-Notification:123", "social"));
        assertFalse(ChatNotifier.seen("detected", null, "breath_autotrack"));
    }
}
