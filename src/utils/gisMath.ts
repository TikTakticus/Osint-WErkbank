export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface UtmCoordinate {
  zoneNumber: number;
  hemisphere: 'N' | 'S';
  easting: number;
  northing: number;
  formatted: string;
}

const EARTH_RADIUS_KM = 6371.0088; // Mean Earth radius (IUGG)
const WGS84_A = 6378137.0; // Semi-major axis in meters
const WGS84_F = 1 / 298.257223563; // Flattening
const WGS84_E2 = WGS84_F * (2 - WGS84_F); // First eccentricity squared
const UTM_K0 = 0.9996;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance between two WGS84 coordinates using the Haversine formula.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const rLat1 = toRadians(lat1);
  const rLat2 = toRadians(lat2);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);

  const a = sinDLat * sinDLat + Math.cos(rLat1) * Math.cos(rLat2) * sinDLng * sinDLng;
  const clampedA = Math.min(1, Math.max(0, a));
  const c = 2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA));
  return EARTH_RADIUS_KM * c;
}

export function kmToNauticalMiles(km: number): number {
  return km / 1.852;
}

/**
 * Total path length in km for an ordered sequence of coordinates.
 */
export function computePolylineDistanceKm(points: GeoPoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineDistanceKm(
      points[i - 1].lat,
      points[i - 1].lng,
      points[i].lat,
      points[i].lng
    );
  }
  return total;
}

/**
 * Computes spherical polygon area in km² (Chamberlain & Duquette / spherical excess approximation).
 */
export function computePolygonAreaKm2(points: GeoPoint[]): number {
  if (points.length < 3) return 0;
  let areaRad = 0;
  const len = points.length;

  for (let i = 0; i < len; i += 1) {
    const p1 = points[i];
    const p2 = points[(i + 1) % len];
    const lon1 = toRadians(p1.lng);
    const lon2 = toRadians(p2.lng);
    const lat1 = toRadians(p1.lat);
    const lat2 = toRadians(p2.lat);
    areaRad += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2));
  }

  return Math.abs((areaRad * EARTH_RADIUS_KM * EARTH_RADIUS_KM) / 2);
}

/**
 * Formats a decimal coordinate with hemisphere indicator (N/S or E/W).
 */
export function formatCoordinate(val: number, posLabel: string, negLabel: string): string {
  return `${Math.abs(val).toFixed(4)}° ${val >= 0 ? posLabel : negLabel}`;
}

/**
 * Converts decimal degrees to Degrees-Minutes-Seconds (DMS) string.
 */
export function decimalToDms(value: number, isLatitude: boolean): string {
  const hemisphere = isLatitude ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  const abs = Math.abs(value);
  let degrees = Math.floor(abs);
  const minutesFloat = (abs - degrees) * 60;
  let minutes = Math.floor(minutesFloat);
  let seconds = Number(((minutesFloat - minutes) * 60).toFixed(2));

  if (seconds >= 60) {
    seconds = 0;
    minutes += 1;
  }
  if (minutes >= 60) {
    minutes = 0;
    degrees += 1;
  }

  return `${degrees}° ${String(minutes).padStart(2, '0')}' ${seconds.toFixed(2).padStart(5, '0')}" ${hemisphere}`;
}

/**
 * Projects WGS84 geographic coordinates (lat in [-80, 84], lng in [-180, 180]) to UTM.
 */
export function latLngToUtm(lat: number, lng: number): UtmCoordinate | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -80 || lat > 84 || lng < -180 || lng > 180) {
    return null;
  }

  const normalizedLng = lng === 180 ? -180 : lng;
  let zoneNumber = Math.floor((normalizedLng + 180) / 6) + 1;

  // Special Norway / Svalbard zones
  if (lat >= 56 && lat < 64 && normalizedLng >= 3 && normalizedLng < 12) {
    zoneNumber = 32;
  } else if (lat >= 72 && lat < 84) {
    if (normalizedLng >= 0 && normalizedLng < 9) zoneNumber = 31;
    else if (normalizedLng >= 9 && normalizedLng < 21) zoneNumber = 33;
    else if (normalizedLng >= 21 && normalizedLng < 33) zoneNumber = 35;
    else if (normalizedLng >= 33 && normalizedLng < 42) zoneNumber = 37;
  }

  const latRad = toRadians(lat);
  const lngRad = toRadians(normalizedLng);
  const lonOrigin = (zoneNumber - 1) * 6 - 180 + 3;
  const lonOriginRad = toRadians(lonOrigin);

  const ePrimeSq = WGS84_E2 / (1 - WGS84_E2);
  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const tanLat = Math.tan(latRad);

  const N = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  const T = tanLat * tanLat;
  const C = ePrimeSq * cosLat * cosLat;
  const A = cosLat * (lngRad - lonOriginRad);

  const M =
    WGS84_A *
    ((1 - WGS84_E2 / 4 - (3 * WGS84_E2 * WGS84_E2) / 64 - (5 * Math.pow(WGS84_E2, 3)) / 256) * latRad -
      ((3 * WGS84_E2) / 8 + (3 * WGS84_E2 * WGS84_E2) / 32 + (45 * Math.pow(WGS84_E2, 3)) / 1024) *
        Math.sin(2 * latRad) +
      ((15 * WGS84_E2 * WGS84_E2) / 256 + (45 * Math.pow(WGS84_E2, 3)) / 1024) * Math.sin(4 * latRad) -
      ((35 * Math.pow(WGS84_E2, 3)) / 3072) * Math.sin(6 * latRad));

  const easting =
    UTM_K0 *
      N *
      (A +
        ((1 - T + C) * Math.pow(A, 3)) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * ePrimeSq) * Math.pow(A, 5)) / 120) +
    500000.0;

  let northing =
    UTM_K0 *
    (M +
      N *
        tanLat *
        ((A * A) / 2 +
          ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * ePrimeSq) * Math.pow(A, 6)) / 720));

  const hemisphere: 'N' | 'S' = lat >= 0 ? 'N' : 'S';
  if (lat < 0) {
    northing += 10000000.0;
  }

  const roundedE = Math.round(easting);
  const roundedN = Math.round(northing);
  return {
    zoneNumber,
    hemisphere,
    easting: roundedE,
    northing: roundedN,
    formatted: `${zoneNumber}${hemisphere} ${roundedE}E ${roundedN}N`,
  };
}
