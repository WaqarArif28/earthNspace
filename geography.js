import {
  EARTH_RADIUS_M,
  clampFinite,
} from './physics.js';

const DEG_PER_RAD = 180 / Math.PI;

export const REFERENCE_CITIES = Object.freeze([
  { name: 'London', country: 'United Kingdom', latitudeDeg: 51.5074, longitudeDeg: -0.1278 },
  { name: 'Paris', country: 'France', latitudeDeg: 48.8566, longitudeDeg: 2.3522 },
  { name: 'Madrid', country: 'Spain', latitudeDeg: 40.4168, longitudeDeg: -3.7038 },
  { name: 'Rome', country: 'Italy', latitudeDeg: 41.9028, longitudeDeg: 12.4964 },
  { name: 'Berlin', country: 'Germany', latitudeDeg: 52.52, longitudeDeg: 13.405 },
  { name: 'Moscow', country: 'Russia', latitudeDeg: 55.7558, longitudeDeg: 37.6173 },
  { name: 'Istanbul', country: 'Türkiye', latitudeDeg: 41.0082, longitudeDeg: 28.9784 },
  { name: 'Cairo', country: 'Egypt', latitudeDeg: 30.0444, longitudeDeg: 31.2357 },
  { name: 'Lagos', country: 'Nigeria', latitudeDeg: 6.5244, longitudeDeg: 3.3792 },
  { name: 'Nairobi', country: 'Kenya', latitudeDeg: -1.2921, longitudeDeg: 36.8219 },
  { name: 'Cape Town', country: 'South Africa', latitudeDeg: -33.9249, longitudeDeg: 18.4241 },
  { name: 'Johannesburg', country: 'South Africa', latitudeDeg: -26.2041, longitudeDeg: 28.0473 },
  { name: 'Dubai', country: 'United Arab Emirates', latitudeDeg: 25.2048, longitudeDeg: 55.2708 },
  { name: 'Karachi', country: 'Pakistan', latitudeDeg: 24.8607, longitudeDeg: 67.0011 },
  { name: 'Islamabad', country: 'Pakistan', latitudeDeg: 33.6844, longitudeDeg: 73.0479 },
  { name: 'Delhi', country: 'India', latitudeDeg: 28.6139, longitudeDeg: 77.209 },
  { name: 'Mumbai', country: 'India', latitudeDeg: 19.076, longitudeDeg: 72.8777 },
  { name: 'Dhaka', country: 'Bangladesh', latitudeDeg: 23.8103, longitudeDeg: 90.4125 },
  { name: 'Bangkok', country: 'Thailand', latitudeDeg: 13.7563, longitudeDeg: 100.5018 },
  { name: 'Singapore', country: 'Singapore', latitudeDeg: 1.3521, longitudeDeg: 103.8198 },
  { name: 'Jakarta', country: 'Indonesia', latitudeDeg: -6.2088, longitudeDeg: 106.8456 },
  { name: 'Beijing', country: 'China', latitudeDeg: 39.9042, longitudeDeg: 116.4074 },
  { name: 'Shanghai', country: 'China', latitudeDeg: 31.2304, longitudeDeg: 121.4737 },
  { name: 'Hong Kong', country: 'China', latitudeDeg: 22.3193, longitudeDeg: 114.1694 },
  { name: 'Seoul', country: 'South Korea', latitudeDeg: 37.5665, longitudeDeg: 126.978 },
  { name: 'Tokyo', country: 'Japan', latitudeDeg: 35.6762, longitudeDeg: 139.6503 },
  { name: 'Manila', country: 'Philippines', latitudeDeg: 14.5995, longitudeDeg: 120.9842 },
  { name: 'Sydney', country: 'Australia', latitudeDeg: -33.8688, longitudeDeg: 151.2093 },
  { name: 'Melbourne', country: 'Australia', latitudeDeg: -37.8136, longitudeDeg: 144.9631 },
  { name: 'Auckland', country: 'New Zealand', latitudeDeg: -36.8509, longitudeDeg: 174.7645 },
  { name: 'Honolulu', country: 'United States', latitudeDeg: 21.3099, longitudeDeg: -157.8581 },
  { name: 'Los Angeles', country: 'United States', latitudeDeg: 34.0522, longitudeDeg: -118.2437 },
  { name: 'San Francisco', country: 'United States', latitudeDeg: 37.7749, longitudeDeg: -122.4194 },
  { name: 'Vancouver', country: 'Canada', latitudeDeg: 49.2827, longitudeDeg: -123.1207 },
  { name: 'Mexico City', country: 'Mexico', latitudeDeg: 19.4326, longitudeDeg: -99.1332 },
  { name: 'Chicago', country: 'United States', latitudeDeg: 41.8781, longitudeDeg: -87.6298 },
  { name: 'New York', country: 'United States', latitudeDeg: 40.7128, longitudeDeg: -74.006 },
  { name: 'Toronto', country: 'Canada', latitudeDeg: 43.6532, longitudeDeg: -79.3832 },
  { name: 'Bogotá', country: 'Colombia', latitudeDeg: 4.711, longitudeDeg: -74.0721 },
  { name: 'Lima', country: 'Peru', latitudeDeg: -12.0464, longitudeDeg: -77.0428 },
  { name: 'Santiago', country: 'Chile', latitudeDeg: -33.4489, longitudeDeg: -70.6693 },
  { name: 'Buenos Aires', country: 'Argentina', latitudeDeg: -34.6037, longitudeDeg: -58.3816 },
  { name: 'São Paulo', country: 'Brazil', latitudeDeg: -23.5505, longitudeDeg: -46.6333 },
  { name: 'Rio de Janeiro', country: 'Brazil', latitudeDeg: -22.9068, longitudeDeg: -43.1729 },
  { name: 'Reykjavík', country: 'Iceland', latitudeDeg: 64.1466, longitudeDeg: -21.9426 },
  { name: 'Anchorage', country: 'United States', latitudeDeg: 61.2181, longitudeDeg: -149.9003 },
]);

function clampLatitude(value) {
  return clampFinite(value, -90, 90, 0);
}

export function wrapLongitudeDeg(value) {
  const longitude = Number.isFinite(Number(value))
    ? Number(value)
    : 0;
  return ((longitude + 180) % 360 + 360) % 360 - 180;
}

export function haversineDistanceM(a = {}, b = {}) {
  const lat1 = clampLatitude(a.latitudeDeg) * Math.PI / 180;
  const lat2 = clampLatitude(b.latitudeDeg) * Math.PI / 180;
  const dLat = lat2 - lat1;
  const dLon = wrapLongitudeDeg(
    Number(b.longitudeDeg) - Number(a.longitudeDeg),
  ) * Math.PI / 180;
  const h = Math.min(
    1,
    Math.max(
      0,
      Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1) *
          Math.cos(lat2) *
          Math.sin(dLon / 2) ** 2,
    ),
  );
  return EARTH_RADIUS_M *
    2 *
    Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function landingDirection(
  launchLongitudeDeg,
  landingLongitudeDeg,
) {
  const delta = wrapLongitudeDeg(
    Number(landingLongitudeDeg) - Number(launchLongitudeDeg),
  );
  if (Math.abs(delta) < 1e-9) return 'same location';
  return delta > 0 ? 'east' : 'west';
}

export function landingCoordinates(input = {}) {
  const latitudeDeg = clampLatitude(input.latitudeDeg);
  const launchLongitudeDeg = wrapLongitudeDeg(
    input.launchLongitudeDeg,
  );
  const objectAngleRad = clampFinite(
    input.objectAngleRad,
    -Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER,
    0,
  );
  const earthAngleRad = clampFinite(
    input.earthAngleRad,
    -Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER,
    0,
  );
  return {
    latitudeDeg,
    longitudeDeg: wrapLongitudeDeg(
      launchLongitudeDeg +
        (objectAngleRad - earthAngleRad) * DEG_PER_RAD,
    ),
  };
}

export function nearestReferenceCity(coordinates = {}) {
  const target = {
    latitudeDeg: clampLatitude(coordinates.latitudeDeg),
    longitudeDeg: wrapLongitudeDeg(coordinates.longitudeDeg),
  };
  return REFERENCE_CITIES.reduce((nearest, city) => {
    const distanceM = haversineDistanceM(target, city);
    if (!nearest || distanceM < nearest.distanceM) {
      return { ...city, distanceM };
    }
    return nearest;
  }, null);
}
