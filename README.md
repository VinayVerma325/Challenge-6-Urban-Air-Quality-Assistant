# Airkind

An urban air-quality assistant for winter smog. Pick a city (or use your location) and Airkind shows the air now and for the
next 24 hours, compares each pollutant with WHO guidelines, adds the weather, and builds a plan for **your** household with
the reason behind every step. An optional Gemini-powered "Ask Airkind" box answers questions from today's readings.

Built for Google PromptWars 2026, Challenge 6: Urban Air Quality Assistant.

## Run it

Airkind uses ES modules, so serve it over HTTP (opening `index.html` as a file will not load the scripts).

- Windows: double-click `start.bat` (needs Python), or
- Any OS: `npm start` (needs Node 20+), then open http://localhost:8000
- Or deploy the folder to any static host over HTTPS (for example GitHub Pages).

## What it does

| Need from the challenge               | How Airkind answers it                                                                                                   |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Tailored to **location**              | City search (Open-Meteo Geocoding) or device location; live air, weather and the cleanest hour for that place.           |
| Tailored to **lifestyle**             | "Make it yours": household (children, elderly, asthma, pregnancy), commute, cooking fuel, heating, equipment and budget. |
| Low-emission daily routines           | Commute swaps, cooking and heating changes, tied to today's level.                                                       |
| Indoor air-quality hacks              | Ventilate at the cleanest hour, Corsi-Rosenthal box or sized HEPA purifier, AC on recirculate, N95 guidance.             |
| Sustainable alternatives              | Source removal (LPG or induction instead of chulha), metro or bus for one trip, electric heating.                        |
| **Clearly explain the direct impact** | Every tailored step has a "Why it helps" line, and the commute section explains the effect of each choice.               |
| GenAI                                 | Optional "Ask Airkind" box (Gemini via a small proxy that keeps the API key off the browser). See `worker/README.md`.    |

### Data (Open-Meteo, no API key)

| Purpose                                                            | Endpoint                                        |
| ------------------------------------------------------------------ | ----------------------------------------------- |
| Air quality: US AQI, PM2.5, PM10, NO2, O3, SO2, CO, hourly outlook | `air-quality-api.open-meteo.com/v1/air-quality` |
| Weather: temperature, humidity, wind                               | `api.open-meteo.com/v1/forecast`                |
| City search                                                        | `geocoding-api.open-meteo.com/v1/search`        |

BigDataCloud's client-side reverse geocoder names the place when you use device location. Values are model estimates
(Copernicus CAMS via Open-Meteo), not local sensor readings. Follow local advisories. The India value is estimated from
current PM2.5 with CPCB breakpoints (the official index uses 24-hour averages).

### Experience

- A hero drawn from the reading: the sun fades into haze and far buildings vanish as the air worsens. Light and dark themes;
  at night the sun becomes a moon and skyline windows light up.
- GSAP motion (hero reveal, count-up, scroll reveals, parallax), switched off for reduced-motion users.
- Accessible: skip link, landmarks, labelled controls, `aria-live` readings, a data table behind the hourly chart, keyboard
  search, 44 px touch targets, forced-colors and high-contrast support, and measured WCAG AA contrast in every sky state.

## Project layout

```
index.html            page and Content Security Policy
theme-init.js         sets the theme before first paint
styles.css            design tokens, layout, themes
src/main.js           entry point
src/app.js            state, loading and rendering (exports init())
src/logic.js          pure functions: scales, hours, plan text, validation
src/lifestyle.js      household choices and the tailored plan with reasons
src/ai.js             client for the optional AI proxy
src/api.js            URL builders and a hardened fetch
src/panel.js          "Make it yours" and "Ask Airkind"
src/search.js         city search      src/location.js  device location
src/theme.js          light/dark       src/controls.js  static controls
src/views/            hero, ribbon, pollutants, weather, plan, status
src/skyline.js        seeded skyline   src/motion.js    GSAP animation
worker/               Gemini proxy (Cloudflare Worker) with its own README
tests/                136 unit and integration tests
e2e/                  Playwright browser tests and axe accessibility scans
scripts/serve.js      local static server
vendor/, fonts/       bundled GSAP and fonts (no CDN at run time)
```

## Develop and test

```
npm install
npm run lint         # ESLint
npm run typecheck    # strict TypeScript check of the pure modules (JSDoc types)
npm run format:check # Prettier
npm test             # 136 tests, Node's built-in runner + jsdom
npm run coverage     # with thresholds (lines 92, functions 90, branches 80)
npm run test:e2e     # Playwright (desktop and mobile) + axe (needs: npx playwright install chromium)
npm run check        # lint + types + format + coverage
```

GitHub Actions runs all of this on every push (`.github/workflows/ci.yml`), plus CodeQL and weekly Dependabot updates.

What the tests cover: CPCB breakpoints and category boundaries, hour handling, the tailored plan (every household, commute,
fuel and equipment case, with a reason for each step), request building and timeouts, the AI client, the proxy (validation,
CORS, rate limit, prompt-injection handling, upstream failures), storage and location handling, the full UI flow
(first run, search by mouse and keyboard, scale and theme switching, outages, malformed data, tampered storage), the HTML
structure (landmarks, unique ids, labels, heading order, strict CSP), and real browsers with axe in light and dark.

## Security and privacy

See `SECURITY.md`. In short: strict Content Security Policy, no `innerHTML`, validated inputs and responses, request timeout,
no cookies or referrer sent, subresource integrity on vendored scripts, coordinates rounded to two decimals, device
location never saved, and the AI key held only in a server-side secret.

## Attribution

[Open-Meteo](https://open-meteo.com/) (CC BY 4.0; free API for non-commercial use), [Copernicus Atmosphere Monitoring Service](https://atmosphere.copernicus.eu/),
[US EPA AQI](https://www.epa.gov/outdoor-air-quality-data/airdata-basic-information), CPCB National AQI, WHO Global Air Quality Guidelines 2021.

GSAP 3.15.1 is by GreenSock, used under its no-charge Standard License (https://gsap.com/standard-license). Bricolage
Grotesque and Newsreader are bundled in `fonts/` under the SIL Open Font License. Airkind is MIT licensed (`LICENSE`).
