# Airkind AI proxy (optional)

A Cloudflare Worker that lets the site ask Gemini questions about today's air **without putting an API key in the browser**.
If you skip it, Airkind still gives the full data-driven and tailored plan; only the "Ask Airkind" box stays hidden.

## Deploy (about five minutes, free tier)

1. Get a Gemini API key from Google AI Studio.
2. From this folder: `npx wrangler login`
3. Set your site's origin in `wrangler.toml` (`ALLOWED_ORIGINS`), for example `https://yourname.github.io`.
4. Store the key as a secret: `npx wrangler secret put GEMINI_API_KEY`
5. Deploy: `npx wrangler deploy` (it prints a `https://airkind-ai.<you>.workers.dev` URL).
6. In `index.html`, set `<meta name="airkind-ai-endpoint" content="https://airkind-ai.<you>.workers.dev">`.
   The Content-Security-Policy already allows `https://*.workers.dev`; for a custom domain add it to `connect-src`.

## What it protects

- The key lives only in Cloudflare as a secret.
- Only origins in `ALLOWED_ORIGINS` get CORS access; everything else gets 403.
- POST with JSON only, 6 KB body limit, strict field validation (unknown fields are dropped, enums are checked).
- The visitor's question is placed last in the prompt and labelled untrusted; the system prompt limits answers to air quality and refuses other topics.
- 10 requests per minute per IP, per isolate (also add a Cloudflare rate-limiting rule for a hard limit).
- 12-second upstream timeout; upstream errors are never passed to the browser.
- Answers are plain text, capped at 1,500 characters, and shown with `textContent` in the page.
- The model is set with `GEMINI_MODEL` (default `gemini-2.5-flash`); change it if Google retires that name.
