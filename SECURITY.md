# Security

Airkind is a static front-end plus an optional small proxy for the AI box. It has no accounts and stores no personal data.

## In place

- **Content Security Policy** (meta tag in `index.html`, and `_headers` for hosts that support it): scripts, styles, fonts and
  images load only from this site; network requests may go only to the four data APIs and `*.workers.dev` (the optional AI
  proxy). No inline scripts or styles, no `eval`, `base-uri` and `form-action` locked.
- **Subresource integrity** (sha384) on the vendored GSAP scripts, which are served from this site, not a CDN.
- **No HTML injection.** Data from APIs, storage and the AI is written with `textContent` or DOM APIs only; `innerHTML` is not
  used (a test renders hostile model output and checks it stays text).
- **Validated input.** Search text is trimmed and capped; geocoding results and saved places need a name and valid
  coordinates; air-quality responses must have the expected shape; saved choices are checked against allowed values.
- **Hardened requests.** Ten-second timeout, `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`.
- **AI proxy** (`worker/`): the Gemini key is a server-side secret and never reaches the browser; CORS allow-list (403 for
  other origins); POST with JSON only; 6 KB body limit; strict field validation (unknown fields dropped, enums checked);
  the visitor's question is labelled untrusted and cannot change the system rules; per-IP rate limit; upstream timeout;
  upstream errors never leak; answers are plain text and capped.
- **Privacy.** Coordinates are rounded to two decimals before they are sent. Device location is never saved. Only a searched
  city, your scale, theme and household choices are stored, in this browser.
- **Supply chain.** No runtime npm dependencies. Dev tooling only; CI runs `npm audit`, CodeQL runs weekly and on every push,
  and Dependabot proposes updates.
- **Local server** (`npm start`): binds to `127.0.0.1`, blocks path traversal and dotfiles, sends `nosniff`, `no-referrer`
  and a Permissions-Policy.
- **Recommended headers** for any host: see `_headers` (HSTS, frame-ancestors, COOP and CORP).

## Reporting

Open a GitHub issue, or contact the maintainer, with steps to reproduce.
