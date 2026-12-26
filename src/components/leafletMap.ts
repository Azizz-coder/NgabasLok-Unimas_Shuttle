import type { Map as LeafletMap, LayerGroup, TileLayer } from 'leaflet';
import { getRoadPath, getStopCoords } from '../data/shuttleData';
import { TRANSLATIONS } from '../data/translations';
import type { Language, RouteDefinition } from '../types/shuttle';

/**
 * Client-only Leaflet controller. All direct leaflet imports live inside the
 * exported builder so the library never loads during SSR/test runs, and the
 * dynamic import in CampusRouteSchematic keeps it out of the initial bundle.
 *
 * Route geometry comes deterministically from offline ROAD_WAYPOINTS via
 * getRoadPath() so campus loops always follow roads even without network
 * routing APIs.
 */

const OSM_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const ESRI_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_ATTRIBUTION =
  'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics';

/** Marker offset (in degrees ~42 m) applied ONLY to duplicate-coordinate stops. */
export const DUP_OFFSET = 0.00038;

/** Zoom threshold at which all stop labels expand beside their numbered badges. */
const DETAILED_ZOOM_THRESHOLD = 16;

/** Zoom level used when focusing a specific stop from the checklist. */
const FOCUS_ZOOM_LEVEL = 17;

export interface LeafletFocusRequest {
  stop: string;
  seq: number;
}

export interface LeafletRenderInput {
  route: RouteDefinition;
  currentStopIndex: number;
  nextStopIndex: number;
  pickupStop: string | null;
  dropoffStop: string | null;
  selectedStop: string | null;
  focusRequest?: LeafletFocusRequest | null;
  language: Language;
  tileMode: 'osm' | 'satellite';
  onSelectStop: (stop: string) => void;
}

export interface LeafletController {
  render(input: LeafletRenderInput): void;
  destroy(): void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Resolves the display coordinate for a stop occurrence. Primary stops
 * (dupIndex === 0) stay on their exact coordinates along the road polyline;
 * duplicate return/terminal stops get a small offset so both markers remain
 * visible and clickable.
 */
export function resolveStopMarkerPosition(
  base: { lat: number; lng: number },
  dupIndex: number,
): { lat: number; lng: number } {
  if (dupIndex <= 0) {
    return { lat: base.lat, lng: base.lng };
  }
  const dir = dupIndex % 2 === 1 ? 1 : -1;
  const ring = Math.floor((dupIndex - 1) / 2) + 1;
  return {
    lat: base.lat + dir * DUP_OFFSET * ring,
    lng: base.lng + dir * DUP_OFFSET * ring,
  };
}

/**
 * Resolves each stop `0..N-1` sequentially to its own point index along
 * `roadPath`, so duplicate-coordinate return stops map to the end of the
 * path rather than the first occurrence.
 */
export function computeStopPathIndices(
  stops: string[],
  roadPath: { lat: number; lng: number }[],
): number[] {
  const stopPathIndices: number[] = [];
  let pathCursor = 0;
  for (const stop of stops) {
    const c = getStopCoords(stop);
    const found = c
      ? roadPath.findIndex(
          (p, i) => i >= pathCursor && p.lat === c.lat && p.lng === c.lng,
        )
      : -1;
    if (found === -1) {
      stopPathIndices.push(pathCursor);
    } else {
      stopPathIndices.push(found);
      pathCursor = found + 1;
    }
  }
  return stopPathIndices;
}

export async function buildLeafletMap(
  container: HTMLElement,
): Promise<LeafletController> {
  const L = (await import('leaflet')).default;
  // Leaflet's own stylesheet must be present for tiles/controls to lay out.
  await import('leaflet/dist/leaflet.css');

  const map: LeafletMap = L.map(container, {
    dragging: true,
    zoomControl: true,
    attributionControl: true,
    scrollWheelZoom: true,
  });

  const syncZoomDetailClass = () => {
    const zoom = map.getZoom();
    container.classList.toggle(
      'nl-zoom-detailed',
      Number.isFinite(zoom) && zoom >= DETAILED_ZOOM_THRESHOLD,
    );
  };
  map.on('zoomend', syncZoomDetailClass);

  const osmLayer = L.tileLayer(OSM_TILES, { attribution: OSM_ATTRIBUTION, maxZoom: 19 });
  const esriLayer = L.tileLayer(ESRI_TILES, { attribution: ESRI_ATTRIBUTION, maxZoom: 19 });
  let activeTile: TileLayer = osmLayer;
  osmLayer.addTo(map);

  const routeLayer: LayerGroup = L.layerGroup().addTo(map);
  const markerLayer: LayerGroup = L.layerGroup().addTo(map);
  const arrowLayer: LayerGroup = L.layerGroup().addTo(map);

  let fittedRoute: string | null = null;
  let lastHandledFocusSeq = -1;
  let openPopupStop: string | null = null;
  let isClearingLayers = false;

  const coord = (stop: string) => getStopCoords(stop);

  /**
   * Chevron arrows along the road-following path so loop direction is
   * obvious. Placed at regular waypoint intervals across the whole path.
   */
  const addDirectionArrows = (path: { lat: number; lng: number }[]): void => {
    if (path.length < 4) return;
    const step = Math.max(4, Math.floor(path.length / 18));
    for (let i = step; i < path.length - 1; i += step) {
      const a = path[i - 1];
      const b = path[i];
      const angle =
        (Math.atan2(b.lng - a.lng, b.lat - a.lat) * 180) / Math.PI;
      L.marker([a.lat, a.lng], {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: 'nl-arrow-wrap',
          html: '<span class="nl-arrow" style="transform: rotate(0deg)"></span>',
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        }),
        zIndexOffset: -500,
      })
        .on('add', (e) => {
          const el = (e.target as L.Marker).getElement()?.querySelector('.nl-arrow');
          if (el instanceof HTMLElement) el.style.transform = `rotate(${-angle}deg)`;
        })
        .addTo(arrowLayer);
    }
  };

  const markerHtml = (opts: {
    stopNumber: number;
    isBus: boolean;
    isNext: boolean;
    isPickup: boolean;
    isDropoff: boolean;
    isSelected: boolean;
    isStart: boolean;
    isReturn: boolean;
    label: string;
    sublabel: string;
  }): string => {
    const classes = ['nl-map-marker'];
    if (opts.isBus) classes.push('nl-marker-bus');
    if (opts.isNext) classes.push('nl-marker-next');
    if (opts.isPickup) classes.push('nl-marker-pickup');
    if (opts.isDropoff) classes.push('nl-marker-dropoff');
    if (opts.isSelected) classes.push('nl-marker-selected');
    if (opts.isStart) classes.push('nl-marker-start');
    if (opts.isReturn) classes.push('nl-marker-return');

    const dotContent = opts.isBus ? '🚌' : String(opts.stopNumber);
    const cornerBadge = opts.isReturn
      ? '<span class="nl-badge nl-badge-return" aria-hidden="true">↺</span>'
      : opts.isStart
        ? '<span class="nl-badge nl-badge-start" aria-hidden="true">▶</span>'
        : '';
    const roleTag =
      opts.isPickup && opts.isDropoff
        ? '<span class="nl-role-pin nl-role-both" aria-hidden="true">▲■</span>'
        : opts.isPickup
          ? '<span class="nl-role-pin nl-role-pickup" aria-hidden="true">▲</span>'
          : opts.isDropoff
            ? '<span class="nl-role-pin nl-role-dropoff" aria-hidden="true">■</span>'
            : '';

    return `<div class="${classes.join(' ')}">
      ${opts.isNext ? '<span class="nl-beacon"></span><span class="nl-beacon nl-beacon-outer"></span>' : ''}
      ${cornerBadge}
      ${roleTag}
      <span class="nl-marker-dot">${dotContent}</span>
      <span class="nl-marker-label">${escapeHtml(opts.label)}${opts.sublabel ? `<em>${escapeHtml(opts.sublabel)}</em>` : ''}</span>
    </div>`;
  };

  const controller: LeafletController = {
    render(input: LeafletRenderInput) {
      const {
        route,
        currentStopIndex,
        nextStopIndex,
        pickupStop,
        dropoffStop,
        selectedStop,
        focusRequest,
        language,
        tileMode,
        onSelectStop,
      } = input;
      const t = TRANSLATIONS[language];

      // Tile source toggle.
      const wanted = tileMode === 'satellite' ? esriLayer : osmLayer;
      if (wanted !== activeTile) {
        map.removeLayer(activeTile);
        wanted.addTo(map);
        activeTile = wanted;
      }

      // Deterministic offline road-following path for the whole active loop.
      const roadPath = getRoadPath(route.id);

      isClearingLayers = true;
      routeLayer.clearLayers();
      markerLayer.clearLayers();
      arrowLayer.clearLayers();
      isClearingLayers = false;

      if (roadPath.length < 2) return;

      const stopPathIndices = computeStopPathIndices(route.stops, roadPath);

      // Full route: road-following polyline through every intermediate point.
      L.polyline(
        roadPath.map((c) => [c.lat, c.lng] as [number, number]),
        { color: 'var(--nl-route)', weight: 5, opacity: 0.9, className: 'nl-route-line' },
      ).addTo(routeLayer);

      // Directional chevrons along the loop.
      addDirectionArrows(roadPath);

      // Heading-off leg (current -> next, road-following) pulses on top.
      const legPath = roadSegmentBetween(
        route,
        currentStopIndex,
        nextStopIndex,
        stopPathIndices,
        roadPath,
      );
      if (legPath.length >= 2) {
        L.polyline(
          legPath.map((c) => [c.lat, c.lng] as [number, number]),
          {
            color: 'var(--nl-next)',
            weight: 7,
            opacity: 1,
            className: 'nl-next-leg',
          },
        ).addTo(routeLayer);
      }

      // ALL stops 1..N. Primary stops stay on their exact coordinates; only
      // duplicate-coordinate return/terminal stops receive DUP_OFFSET.
      const seenCoords = new Map<string, number>();
      const markersByStop = new Map<string, L.Marker>();

      route.stops.forEach((stop, idx) => {
        const base = coord(stop);
        if (!base) return;
        const key = `${base.lat.toFixed(7)},${base.lng.toFixed(7)}`;
        const dup = seenCoords.get(key) ?? 0;
        seenCoords.set(key, dup + 1);
        const c = resolveStopMarkerPosition(base, dup);

        const isBus = idx === currentStopIndex;
        const isNext = idx === nextStopIndex;
        const isPickup = stop === pickupStop;
        const isDropoff = stop === dropoffStop;
        const isSelected = stop === selectedStop;
        const isStart = idx === 0;
        const isReturn = dup > 0;
        const short = stop
          .replace('Perhentian Bas ', '')
          .replace('Perhentian bas ', '')
          .replace('Perhentian ', '')
          .replace('Kolej ', '');

        const sublabel = isBus
          ? t.schematicBusNowLabel
          : isNext
            ? `💡 ${t.schematicNextStopLabel}`
            : isReturn
              ? '↺'
              : '';

        const statusTags = [
          isBus ? `🚌 ${t.schematicBusNowLabel}` : '',
          isNext ? `💡 ${t.schematicNextStopLabel}` : '',
          isPickup ? `▲ ${t.schematicLegendPickup}` : '',
          isDropoff ? `■ ${t.schematicLegendDropoff}` : '',
        ].filter(Boolean);

        const marker = L.marker([c.lat, c.lng], {
          icon: L.divIcon({
            className: 'nl-marker-wrap',
            html: markerHtml({
              stopNumber: idx + 1,
              isBus,
              isNext,
              isPickup,
              isDropoff,
              isSelected,
              isStart,
              isReturn,
              label: `${idx + 1}. ${short}`,
              sublabel,
            }),
            iconSize: [26, 26],
            iconAnchor: [13, 13],
          }),
          keyboard: true,
          title: `${idx + 1}. ${stop}`,
          zIndexOffset: isBus
            ? 1000
            : isSelected
              ? 900
              : isNext
                ? 800
                : isPickup || isDropoff
                  ? 400
                  : isReturn
                    ? 100
                    : 0,
        });
        marker.on('click', () => {
          openPopupStop = stop;
          onSelectStop(stop);
        });
        marker.on('popupclose', () => {
          if (!isClearingLayers && openPopupStop === stop) {
            openPopupStop = null;
          }
        });
        marker.bindTooltip(
          `<strong>${idx + 1}. ${escapeHtml(stop)}</strong>${statusTags.length ? `<br/><span class="nl-popup-sub">${escapeHtml(statusTags.join(' · '))}</span>` : ''}`,
          { direction: 'top', offset: [0, -12], className: 'nl-stop-tooltip' },
        );
        marker.bindPopup(
          `<strong>${idx + 1}. ${escapeHtml(stop)}</strong><br/><span class="nl-popup-sub">${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}</span>`,
        );
        marker.addTo(markerLayer);
        markersByStop.set(stop, marker);
      });

      // Fit bounds once per route so panning stays user-controlled after.
      const routeKey = `${route.id}:${route.stops.length}:${roadPath.length}`;
      if (fittedRoute !== routeKey) {
        fittedRoute = routeKey;
        map.fitBounds(
          L.latLngBounds(roadPath.map((c) => [c.lat, c.lng] as [number, number])),
          { padding: [28, 28] },
        );
        syncZoomDetailClass();
      }

      // Checklist click-to-focus: pan/zoom to the clicked stop and open its
      // popup after fitBounds so route switches/initial mounts never override it.
      if (
        focusRequest &&
        focusRequest.seq !== lastHandledFocusSeq &&
        markersByStop.has(focusRequest.stop)
      ) {
        lastHandledFocusSeq = focusRequest.seq;
        openPopupStop = focusRequest.stop;
        const target = markersByStop.get(focusRequest.stop)!;
        const currentZoom = map.getZoom();
        const targetZoom = Number.isFinite(currentZoom)
          ? Math.max(currentZoom, FOCUS_ZOOM_LEVEL)
          : FOCUS_ZOOM_LEVEL;
        map.setView(target.getLatLng(), targetZoom, { animate: true });
        syncZoomDetailClass();
        target.openPopup();
      } else if (!selectedStop) {
        openPopupStop = null;
        map.closePopup();
      } else if (openPopupStop && markersByStop.has(openPopupStop)) {
        // Re-open the active popup after markerLayer rebuilds on selectedStop update.
        markersByStop.get(openPopupStop)!.openPopup();
      }
    },

    destroy() {
      map.off('zoomend', syncZoomDetailClass);
      map.remove();
    },
  };

  return controller;
}

/**
 * Road-following segment between two stop indices (wrapping), resolved by
 * STOP INDEX along the road path (each stop's own path position), never by
 * coordinate matching — shared coordinates (FAB/FAB Return) would otherwise
 * match the first occurrence and highlight half the loop.
 */
export function roadSegmentBetween(
  route: RouteDefinition,
  fromIdx: number,
  toIdx: number,
  stopPathIndices: number[],
  roadPath: { lat: number; lng: number }[],
): { lat: number; lng: number }[] {
  const stops = route.stops.length;
  if (stops < 2 || roadPath.length < 2) return [];
  const a = stopPathIndices[fromIdx % stops];
  const b = stopPathIndices[toIdx % stops];
  if (a === undefined || b === undefined) return [];
  if (b > a) return roadPath.slice(a, b + 1);
  if (b === a) return [roadPath[a]];
  // Wrapping leg (e.g. final stop -> stop 1): tail after a plus head to b.
  return [...roadPath.slice(a), ...roadPath.slice(0, b + 1)];
}
