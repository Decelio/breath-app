# Asleep: Italian, German, Dutch
On 2026-12-25 Hadi decided: English and Persian only for now, so that every change is less work. The translations up to 1.0.34 lie here.
To wake a language up: move `i18n/i18n-xx.js` back to `www/` and load it in `www/index.html`; fill the keys that `node tests/static.test.js` misses; add it to LANGS and the default in `www/app/01-core.js`, to `docs/make-care.js`, `tests/`, `supabase/functions/push/index.ts`, `ios-src/setup.rb`, and on the site to T, the language list and `docs/make-pages.py` (`site/*.json`). Dutch first: it is the target market.

looks/: twelve drawn looks (characters and landscapes) of 2026-12-25. The owner did not like them; not used.
