import { CAMPUS_PLACES, ROUTES, getStopCoords } from '../data/shuttleData';
import type { CampusPlace, RouteDefinition, RouteId } from '../types/shuttle';

/**
 * Offline-first cache for shuttle route loops, stops, places, and fallback
 * schedule info. Static data ships in the bundle, but this cache lets riders
 * refresh it from the network when possible and keep the last good copy on
 * weak or dropped mobile data.
 */

export const ROUTE_CACHE_STORAGE_KEY = 'ngabas_lok_route_cache_v2';
export const ROUTE_CACHE_ENDPOINT = '/api/shuttle-routes';

export interface RouteCachePayload {
  routes: Record<RouteId, RouteDefinition>;
  places: CampusPlace[];
  cachedAt: number;
}

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
}

/** The bundle's built-in schedule data, used as the initial cache entry. */
function buildBundlePayload(): RouteCachePayload {
  return {
    routes: JSON.parse(JSON.stringify(ROUTES)) as Record<RouteId, RouteDefinition>,
    places: JSON.parse(JSON.stringify(CAMPUS_PLACES)) as CampusPlace[],
    cachedAt: 0,
  };
}

export function loadCachedRoutes(rawJson: string | null): RouteCachePayload | null {
  if (!rawJson) return null;
  try {
    const parsed = JSON.parse(rawJson) as Partial<RouteCachePayload>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.routes?.route1 || !parsed.routes?.route2) return null;
    if (!Array.isArray(parsed.places) || parsed.places.length === 0) return null;
    // Reject stale caches whose stop names don't resolve in STOP_COORDS
    // (e.g. legacy "Kolej Rafflesia" / "Lorong 8 Desa Ilmu" / "(Cempaka)"),
    // which would otherwise hide college, Asma, and Desa Ilmu stops on the map.
    for (const route of [parsed.routes.route1, parsed.routes.route2]) {
      if (!Array.isArray(route.stops) || route.stops.length < 2) return null;
      if (route.stops.some((stop) => typeof stop !== 'string' || !getStopCoords(stop))) {
        return null;
      }
    }
    return {
      routes: parsed.routes,
      places: parsed.places,
      cachedAt: typeof parsed.cachedAt === 'number' ? parsed.cachedAt : 0,
    };
  } catch {
    return null;
  }
}

/** Reads the persisted cache; falls back to seeding it with bundle data. */
export function readRouteCache(): RouteCachePayload {
  if (hasLocalStorage()) {
    const cached = loadCachedRoutes(window.localStorage.getItem(ROUTE_CACHE_STORAGE_KEY));
    if (cached) return cached;
  }
  const bundle = buildBundlePayload();
  writeRouteCache(bundle);
  return bundle;
}

export function writeRouteCache(payload: RouteCachePayload): boolean {
  if (!hasLocalStorage()) return false;
  try {
    window.localStorage.setItem(ROUTE_CACHE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    // Ignore storage quota / restricted iframe storage errors
    return false;
  }
}

/**
 * Attempts a network refresh of route data. Never throws. The result tells
 * the caller which state to display:
 * - 'fresh': the server responded with new data.
 * - 'endpoint-missing': the API route returned a real HTTP response that is
 *   not OK (404 etc. — static hosting without server.ts). The bundle/local
 *   cache stays authoritative and the app must NOT be marked offline —
 *   Wi-Fi may be perfectly fine. The endpoint is flagged missing for the
 *   rest of the session so we stop requesting it.
 * - 'offline': the browser is actually offline, or a live network fetch
 *   genuinely failed (request never reached a server).
 */
export type RouteRefreshResult = {
  status: 'fresh' | 'endpoint-missing' | 'offline';
  data: RouteCachePayload | null;
};

let endpointKnownMissing = false;

export function isRouteEndpointKnownMissing(): boolean {
  return endpointKnownMissing;
}

export async function refreshRouteCache(): Promise<RouteRefreshResult> {
  if (typeof window === 'undefined' || !window.navigator.onLine) {
    return { status: 'offline', data: null };
  }
  // Stop re-requesting an endpoint that already told us it does not exist.
  if (endpointKnownMissing) {
    return { status: 'endpoint-missing', data: null };
  }
  try {
    const res = await fetch(ROUTE_CACHE_ENDPOINT, { headers: { Accept: 'application/json' } });
    if (!res.ok) {
      endpointKnownMissing = true;
      return { status: 'endpoint-missing', data: null };
    }
    const data = (await res.json()) as Partial<RouteCachePayload>;
    const next = loadCachedRoutes(JSON.stringify(data));
    if (!next) {
      // Responding server sent unusable data; treat the endpoint as absent.
      endpointKnownMissing = true;
      return { status: 'endpoint-missing', data: null };
    }
    writeRouteCache({ ...next, cachedAt: Date.now() });
    return { status: 'fresh', data: { ...next, cachedAt: Date.now() } };
  } catch {
    // navigator.onLine was true but the fetch never reached any server —
    // a genuinely failed live network request.
    return { status: 'offline', data: null };
  }
}
