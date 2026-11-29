/** Device location. Nothing is stored: the coordinates go straight to the caller. */

/** @param {{code?: number}|undefined} error GeolocationPositionError or undefined */
export function locationErrorMessage(error) {
  switch (error?.code) {
    case 1:
      return 'Location access is off. Search for a city, or allow location in your browser and tap Locate.';
    case 2:
      return 'Your device could not find a location. Search for a city instead.';
    case 3:
      return 'Location lookup took too long. Try again, or search for a city.';
    default:
      return 'Location could not be read. Search for a city instead, or check your browser settings.';
  }
}

/**
 * Ask the browser for the position.
 * @param {{onStart: () => void, onPlace: (place: object) => void, onError: (message: string) => void}} handlers
 */
export function requestLocation({ onStart, onPlace, onError }) {
  if (!navigator.geolocation) {
    onError('This browser does not support location. Search for a city instead.');
    return;
  }
  onStart();
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => onPlace({ latitude: coords.latitude, longitude: coords.longitude, needsName: true }),
    (error) => onError(locationErrorMessage(error)),
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 }
  );
}
