package com.decelio.breath;

import static org.junit.Assert.assertEquals;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import org.junit.Test;

public class HandInTest {
    /** A server that answers one question and remembers what it was asked. */
    private static int ask(String status, String answer, String[] got) throws Exception {
        try (ServerSocket s = new ServerSocket(0, 1, InetAddress.getLoopbackAddress())) {
            Thread t = new Thread(() -> { try (Socket c = s.accept()) {
                InputStream in = c.getInputStream(); StringBuilder b = new StringBuilder(); byte[] q = new byte[4096]; int n;
                while (!b.toString().contains("{\"k\":1}") && (n = in.read(q)) > 0) b.append(new String(q, 0, n, "UTF-8")); got[0] = b.toString();
                OutputStream o = c.getOutputStream(); o.write(("HTTP/1.1 " + status + "\r\nContent-Type: application/json\r\nContent-Length: " + answer.length() + "\r\nConnection: close\r\n\r\n" + answer).getBytes("UTF-8")); o.flush();
            } catch (Exception ignored) { } }); t.start();
            int r = HandIn.send("http://127.0.0.1:" + s.getLocalPort(), "anon-key", "{\"k\":1}"); t.join(5000); return r;
        }
    }
    @Test public void answers() throws Exception {
        String[] g = new String[1]; assertEquals(HandIn.DONE, ask("200 OK", "true", g)); String q = g[0];
        assertEquals(true, q.startsWith("POST /rest/v1/rpc/bg_put") && q.contains("anon-key") && q.contains("application/json"));
        assertEquals(HandIn.UNKNOWN, ask("200 OK", "false", g)); assertEquals(HandIn.FAILED, ask("404 Not Found", "{}", g)); assertEquals(HandIn.FAILED, ask("500 Error", "true", g));
        assertEquals(HandIn.FAILED, HandIn.send("http://127.0.0.1:1", "a", "{}"));
    }
}
