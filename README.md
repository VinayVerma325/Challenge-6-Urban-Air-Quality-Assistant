# Airkind

A responsive urban air-quality companion. Airkind finds your place (city search or device location), shows the air quality now and for the next 24 hours, compares each pollutant with WHO guidelines, adds the weather, and turns it into a short plan for the day.

## Run it

Double-click `start.bat` (Windows). It starts a small local web server and opens `http://localhost:8000`. Search for a city, or select **Use my location** and allow it in your browser. Close the server window to stop.

Any static host over HTTPS also works. Opening `index.html` directly shows the design, but browsers may block location from a local file; city search works either way.

## What it uses (all from Open-Meteo, no API key)

| Purpose | Endpoint |
| --- | --- |
| Air quality: US AQI, PM2.5, PM10, NO2, O3, SO2, CO, hourly outlook | `air-quality-api.open-meteo.com/v1/air-quality` |
| Weather: temperature, humidity, wind | `api.open-meteo.com/v1/forecast` |
| City search | `geocoding-api.open-meteo.com/v1/search` |

BigDataCloud's client-side reverse geocoder is used only to name the place when you use device location.

## Features

- **City search** with suggestions and keyboard support. The last searched city is remembered in this browser.
- **India and US scales.** The India view estimates an AQI from current PM2.5 using CPCB breakpoints. The official CPCB index uses 24-hour averages, so treat it as an estimate. Defaults to India when the place is in the Asia/Kolkata time zone.
- **Hourly ribbon** for the next 24 hours, with the cleanest and highest hours called out.
- **WHO comparison** for six pollutants (WHO 2021 24-hour guidelines; ozone uses the 8-hour value).
- **Weather** with a plain note on what the wind means for pollution.
- **A plan driven by the data:** commute, home and outdoor ideas change with the level and with the cleanest hour for opening windows.
- The hero is drawn from the reading: the sun is crisp in clean air and fades into haze as the level rises, and the far buildings of the skyline disappear as visibility drops.
- A first-run screen with quick city picks, a sticky reading that appears when you scroll, and a hourly ribbon you can hover or touch to read any hour.
- **Light and dark themes.** Use the sun/moon button in the top bar. It follows your system until you choose, then remembers your choice. At night the sun becomes a moon and the skyline windows light up.
- **GSAP motion** (`motion.js`): the hero reveals line by line, the reading counts up, the skyline rises, the hourly and pollutant bars grow as they scroll into view, the skyline layers move at different speeds as you scroll, and a few windows flicker at night. Motion is switched off for visitors who prefer reduced motion.
- Refreshes every 30 minutes while the page is open.

## Data and privacy

Values are model estimates (Copernicus CAMS via Open-Meteo), not readings from a local sensor or official station. Follow local advisories.

Coordinates are rounded to two decimals before being sent. Device location is never saved. A searched city name and your scale choice are stored in this browser's local storage only.

Attribution: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0), [Copernicus Atmosphere Monitoring Service](https://atmosphere.copernicus.eu/), [US EPA AQI](https://www.epa.gov/outdoor-air-quality-data/airdata-basic-information), CPCB National AQI, WHO Global Air Quality Guidelines 2021. Open-Meteo's free API is for non-commercial use.

## Files

`index.html`, `styles.css`, `app.js` (data, search, rendering, theme), `motion.js` (all GSAP animation), `vendor/` (GSAP 3.15.1 with ScrollTrigger and SplitText, bundled locally), `fonts/`, `start.bat`.

GSAP is by GreenSock and is used under its no-charge Standard License (https://gsap.com/standard-license).

## Fonts

Bricolage Grotesque and Newsreader are bundled in `fonts/` (SIL Open Font License; licenses included), so the app needs no font CDN.
