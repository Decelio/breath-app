# Tiny Tree's AI brain (optional)

Without this function Tiny Tree still answers questions about Breath and your own numbers on the phone.
With it, other questions get a short AI answer (20 per person per day, counted by `assistant_take()` in schema.sql).

1. Get an API key at https://console.anthropic.com (Settings → API keys). Set a monthly spend limit there.
2. Supabase → Edge Functions → **Secrets** → add `ANTHROPIC_API_KEY` = your key (optional: `ASSISTANT_MODEL`, default `claude-haiku-5-5`).
3. Edge Functions → **Deploy a new function** → **Via Editor** → name it exactly `assistant` → paste `index.ts` → Deploy.
   Keep **Verify JWT ON** for this one (the app calls it with the person's own sign-in).
4. In Breath, tap Tiny Tree and ask something outside the app ("why is walking good for the city?").

Only the question, the screen name, the language and a few rounded totals (steps today, km and CO₂ this week, streak, points) are sent.
