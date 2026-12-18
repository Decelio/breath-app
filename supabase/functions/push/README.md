# Phone pushes for Breath (one-time setup, about 10 minutes)

The app registers each phone with Supabase (`push_register`). When the bell gets something new, the database calls this
Edge Function, which sends the notification through Firebase Cloud Messaging (FCM HTTP v1).
Firebase project: `breath-6faa8` · Supabase project: `kcvobqnjzsuxlgthzsxq`.

1. **Database:** run `supabase/schema.sql` from the newest release branch in the SQL editor (it adds `push_send` and turns on `pg_net`).
   If `pg_net` stays off: Database → Extensions → enable **pg_net**.
2. **Firebase key:** Firebase console → ⚙ Project settings → **Service accounts** → **Generate new private key**.
   A `.json` file downloads. Never send it to anyone or put it in GitHub.
3. **Supabase secrets:** Edge Functions → **Secrets** → add
   - `FIREBASE_SERVICE_ACCOUNT` = the whole content of that `.json` file
   - `PUSH_SECRET` = the value returned by step 5 (you can add it after step 5)
4. **Deploy the function:** Edge Functions → **Deploy a new function** → **Via Editor** → name it exactly `push` →
   replace the example code with `index.ts` from this folder → **Deploy**. Then open the function's **Details** and turn
   **Verify JWT** OFF (the database calls it with `PUSH_SECRET`, not a user token).
5. **Connect database → function** (SQL editor, once):
   ```sql
   insert into push_config (id, url, secret)
   values (1, 'https://kcvobqnjzsuxlgthzsxq.supabase.co/functions/v1/push', encode(extensions.gen_random_bytes(24), 'hex'))
   on conflict (id) do update set url = excluded.url
   returning secret;
   ```
   Copy the returned `secret` into the `PUSH_SECRET` secret (step 3). If you ran it before, `select secret from push_config;` shows it again.
   After changing `index.ts`, deploy the function again (the 1.0.13 version adds group messages and the test push).
6. **Check from the phone:** Breath → Settings → Notifications → **Check phone notifications**. Every ✗ says what to fix; "Copy report" gives the details.
7. **Test:** install the new APK, allow notifications, send a friend request or a message from a second phone with the
   app closed. Problems show in Edge Functions → push → **Logs**.
