---
name: ElderSafe — two separate apps (cloud vs Replit)
description: eldersafe.cloud is a different Python app, NOT the Replit app we build here. Avoids design-mismatch confusion.
---

# Two separate ElderSafe apps

There are **two unrelated apps** that both call themselves "ElderSafe". Do not confuse them.

- **eldersafe.cloud** — a separate **Python app** (server header: `gunicorn`), hosted elsewhere (likely Hostinger, same host as the `info@eldersafe.cloud` email). Has its own `/login` → `/dashboard` auth. The user screenshots this site's dashboard and treats it as the design "mockup".
- **Our Replit app** — Node.js/Express API + React (Vite) frontend, deployed at `elder-safe--donfreattwitter.replit.app`. **No custom domain** connects eldersafe.cloud to it.

**Why this matters:** A long debugging detour happened because the user reported the "logged-in dashboard looks nothing like the mockup". Root cause was NOT a code/design bug — our Replit dashboard already matches the mockup pixel-closely. The user was screenshotting the *Python* eldersafe.cloud site, not our app, and had not actually been logging into our Replit deployment (zero production login logs).

**How to apply:** If the user references eldersafe.cloud or a "mockup" dashboard, remember it's a different application. To check which app a URL serves, `curl -sI` it — `server: gunicorn` = the Python site; a Replit response = our app. The user chose (June 2026) to **keep the two apps separate**; our app stays on its `.replit.app` URL and eldersafe.cloud is not pointed at it.
