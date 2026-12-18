import { EARTH_RADIUS_KM, FALLBACK_SPEED_KMH, OSRM_TIMEOUT_MS, ROAD_FACTOR } from "./constants";
import type { Hospital, TravelSource } from "./types";

export const TRAVEL_LABELS: Record<TravelSource, string> = {
  osrm: "OSRM public demo route estimate — verify live road conditions",
  fallback: "Estimated PoC fallback — haversine × 1.35 at 45 km/h; not live traffic",
};

interface CacheEntry {
  expires: number;
  value: TravelMatrix;
}

export interface TravelMatrix {
  travel_min: Record<string, number>;
  distance_km: Record<string, number>;
  source: TravelSource;
  label: string;
}

const globalOsrmCache = globalThis as unknown as { __crashrightOsrmCache?: Map<string, CacheEntry> };
const cache = globalOsrmCache.__crashrightOsrmCache ?? new Map<string, CacheEntry>();
globalOsrmCache.__crashrightOsrmCache = cache;

export function haversineKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function fallbackTravelMin(distanceKm: number): number {
  return (distanceKm * ROAD_FACTOR * 60) / FALLBACK_SPEED_KMH;
}

const round = (value: number) => Math.round(value * 100) / 100;

export function deterministicTravelMatrix(originLat: number, originLon: number, hospitals: Hospital[]): TravelMatrix {
  const travel_min: Record<string, number> = {};
  const distance_km: Record<string, number> = {};
  for (const hospital of hospitals) {
    const distance = haversineKm(originLat, originLon, hospital.lat, hospital.lon);
    distance_km[hospital.id] = round(distance);
    travel_min[hospital.id] = round(fallbackTravelMin(distance));
  }
  return { travel_min, distance_km, source: "fallback", label: TRAVEL_LABELS.fallback };
}

export async function getTravelMatrix(originLat: number, originLon: number, hospitals: Hospital[]): Promise<TravelMatrix> {
  const fallback = deterministicTravelMatrix(originLat, originLon, hospitals);
  const key = [originLat.toFixed(5), originLon.toFixed(5), ...hospitals.map((hospital) => `${hospital.id}:${hospital.lat.toFixed(5)},${hospital.lon.toFixed(5)}`)].join("|");
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return cached.value;

  const coordinates = [[originLon, originLat], ...hospitals.map((hospital) => [hospital.lon, hospital.lat])]
    .map(([lon, lat]) => `${lon},${lat}`)
    .join(";");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS);
  try {
    const response = await fetch(`https://router.project-osrm.org/table/v1/driving/${coordinates}?sources=0&annotations=duration`, {
      signal: controller.signal,
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`OSRM HTTP ${response.status}`);
    const body = (await response.json()) as { code?: string; durations?: number[][] };
    const durations = body.durations?.[0];
    if (body.code !== "Ok" || !durations || durations.length !== hospitals.length + 1) throw new Error("OSRM response did not contain a complete duration row");
    const travel_min: Record<string, number> = {};
    hospitals.forEach((hospital, index) => {
      const seconds = durations[index + 1];
      if (!Number.isFinite(seconds) || seconds < 0) throw new Error("OSRM returned an invalid duration");
      travel_min[hospital.id] = round(seconds / 60);
    });
    const value: TravelMatrix = { travel_min, distance_km: fallback.distance_km, source: "osrm", label: TRAVEL_LABELS.osrm };
    cache.set(key, { value, expires: Date.now() + 5 * 60000 });
    return value;
  } catch {
    cache.set(key, { value: fallback, expires: Date.now() + 30000 });
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}
