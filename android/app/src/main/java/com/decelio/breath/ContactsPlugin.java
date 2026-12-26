package com.decelio.breath;

import android.Manifest;
import android.content.Context;
import android.database.Cursor;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.telephony.PhoneNumberUtils;
import android.telephony.TelephonyManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Friends from the contacts (1.0.42). Read only after a tap on "find" and the phone's own question; nothing is stored.
 * The page gets the name for showing it beside a found friend, and the fingerprint (SHA-256) of each number for asking the server.
 */
@CapacitorPlugin(name = "BreathContacts", permissions = @Permission(alias = "contacts", strings = { Manifest.permission.READ_CONTACTS }))
public class ContactsPlugin extends Plugin {
    static final int MOST = 3000;

    @PluginMethod
    public void read(PluginCall call) {
        if (getPermissionState("contacts") == PermissionState.GRANTED) readNow(call);
        else requestPermissionForAlias("contacts", call, "asked");
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        if (getPermissionState("contacts") == PermissionState.GRANTED) readNow(call); else call.reject("denied");
    }

    /** A number as the whole world writes it (+39...), with the country of the SIM card for local ones. */
    @PluginMethod
    public void normal(PluginCall call) {
        String e = e164(call.getString("number", ""), country());
        if (e == null) call.reject("bad_number"); else call.resolve(new JSObject().put("number", e));
    }

    private void readNow(PluginCall call) {
        String land = country();
        new Thread(() -> {
            Map<String, String> all = new LinkedHashMap<>();
            try (Cursor c = getContext().getContentResolver().query(Phone.CONTENT_URI, new String[] { Phone.DISPLAY_NAME, Phone.NUMBER, Phone.NORMALIZED_NUMBER }, null, null, Phone.TIMES_CONTACTS + " DESC")) {
                while (c != null && c.moveToNext() && all.size() < MOST) {
                    String n = c.getString(2);
                    if (n == null || !n.startsWith("+")) n = e164(c.getString(1), land);
                    if (n != null && !all.containsKey(n)) all.put(n, c.getString(0) == null ? "" : c.getString(0));
                }
                JSArray list = new JSArray();
                for (Map.Entry<String, String> e : all.entrySet()) list.put(new JSObject().put("n", e.getValue()).put("h", sha(e.getKey())));
                call.resolve(new JSObject().put("list", list));
            } catch (Exception e) { call.reject("read_failed"); }
        }).start();
    }

    private String country() {
        TelephonyManager t = (TelephonyManager) getContext().getSystemService(Context.TELEPHONY_SERVICE);
        String c = t == null ? "" : t.getSimCountryIso();
        if (c == null || c.isEmpty()) c = t == null ? "" : t.getNetworkCountryIso();
        if (c == null || c.isEmpty()) c = Locale.getDefault().getCountry();
        return c.toUpperCase(Locale.ROOT);
    }

    static String e164(String number, String land) {
        if (number == null) return null;
        String d = number.replaceAll("[^0-9+]", "");
        if (d.startsWith("00")) d = "+" + d.substring(2);
        if (d.startsWith("+")) return d.length() >= 9 && d.length() <= 16 ? d : null;
        return d.length() < 6 || land.isEmpty() ? null : PhoneNumberUtils.formatNumberToE164(d, land);
    }

    static String sha(String s) throws Exception {
        StringBuilder o = new StringBuilder();
        for (byte b : MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8))) o.append(String.format(Locale.ROOT, "%02x", b));
        return o.toString();
    }
}
