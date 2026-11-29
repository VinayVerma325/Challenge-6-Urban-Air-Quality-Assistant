/** Endpoints and static data. Nothing here touches the DOM. */
export const AIR_API = 'https://air-quality-api.open-meteo.com/v1/air-quality';
export const WEATHER_API = 'https://api.open-meteo.com/v1/forecast';
export const GEO_API = 'https://geocoding-api.open-meteo.com/v1/search';
export const PLACE_API = 'https://api.bigdatacloud.net/data/reverse-geocode-client';
export const REFRESH_MS = 30 * 60 * 1000;
export const FETCH_TIMEOUT_MS = 10000;

/* Category scales. `max` is the inclusive upper bound of each band. */
/**
 * @typedef {{ max: number, name: string, note: string, tone: string }} Category
 * @typedef {'india'|'us'} ScaleKey
 * @type {Record<ScaleKey, { label: string, note: string, cats: Category[] }>}
 */
export const SCALES = {
  us: {
    label: 'US AQI',
    note: 'US AQI as calculated by the air-quality model.',
    cats: [
      { max: 50, name: 'Good', note: 'Air quality is satisfactory on the US AQI scale.', tone: 'good' },
      {
        max: 100,
        name: 'Moderate',
        note: 'Air is generally acceptable; some people may be more sensitive.',
        tone: 'moderate'
      },
      {
        max: 150,
        name: 'Sensitive groups',
        note: 'Sensitive groups may want to take extra care outdoors.',
        tone: 'sensitive'
      },
      {
        max: 200,
        name: 'Unhealthy',
        note: 'Consider a gentler outdoor plan and follow local advice.',
        tone: 'unhealthy'
      },
      {
        max: 300,
        name: 'Very unhealthy',
        note: 'Reduce prolonged outdoor exertion and follow local guidance.',
        tone: 'very-unhealthy'
      },
      {
        max: Infinity,
        name: 'Hazardous',
        note: 'Avoid prolonged outdoor exertion and follow local guidance.',
        tone: 'hazardous'
      }
    ]
  },
  india: {
    label: 'India AQI (PM2.5)',
    note: 'Estimated from current PM2.5 using CPCB breakpoints. The official index uses 24-hour averages, so it can differ.',
    cats: [
      { max: 50, name: 'Good', note: 'Minimal impact on health.', tone: 'good' },
      {
        max: 100,
        name: 'Satisfactory',
        note: 'May cause minor breathing discomfort to very sensitive people.',
        tone: 'moderate'
      },
      {
        max: 200,
        name: 'Moderate',
        note: 'May cause discomfort to people with lung or heart disease, children and older adults.',
        tone: 'sensitive'
      },
      {
        max: 300,
        name: 'Poor',
        note: 'May cause breathing discomfort to most people on prolonged exposure.',
        tone: 'unhealthy'
      },
      {
        max: 400,
        name: 'Very poor',
        note: 'May cause respiratory illness on prolonged exposure.',
        tone: 'very-unhealthy'
      },
      {
        max: Infinity,
        name: 'Severe',
        note: 'Can affect healthy people and seriously affect those with existing conditions.',
        tone: 'hazardous'
      }
    ]
  }
};
export const TONE_COLOR = {
  good: '#d5eb9d',
  moderate: '#ecdc86',
  sensitive: '#ffc788',
  unhealthy: '#ffa889',
  'very-unhealthy': '#ff9179',
  hazardous: '#ff8fa1'
};
// PM2.5 (µg/m³) to index breakpoints: [concLow, concHigh, indexLow, indexHigh]
/** @type {[number, number, number, number][]} */
export const PM25_BREAKPOINTS = [
  [0, 30, 0, 50],
  [30, 60, 50, 100],
  [60, 90, 100, 200],
  [90, 120, 200, 300],
  [120, 250, 300, 400],
  [250, 380, 400, 500]
];

/* WHO 2021 guideline values in ug/m3 (24-hour; ozone is the 8-hour value). */
/** @type {Record<string, number>} */
export const WHO = {
  pm2_5: 15,
  pm10: 45,
  nitrogen_dioxide: 25,
  sulphur_dioxide: 40,
  ozone: 100,
  carbon_monoxide: 4000
};
/** @type {Record<string, [string, string]>} */
export const POLLUTANT_NAMES = {
  pm2_5: ['Fine particles', 'PM2.5'],
  pm10: ['Coarse particles', 'PM10'],
  nitrogen_dioxide: ['Nitrogen dioxide', 'NO2'],
  ozone: ['Ozone', 'O3'],
  sulphur_dioxide: ['Sulphur dioxide', 'SO2'],
  carbon_monoxide: ['Carbon monoxide', 'CO']
};

export const VERDICTS = [
  'The air is clean. Open the windows and get outside.',
  'Good enough for most people. Very sensitive lungs may notice it.',
  'Go easy outdoors today, especially with children or older family at home.',
  'Skip hard exercise outside. If you have to go out, wear a mask that seals.',
  'Keep outings short. Close the windows and run a purifier if you have one.',
  'Stay indoors if you can. This air affects everyone.'
];
