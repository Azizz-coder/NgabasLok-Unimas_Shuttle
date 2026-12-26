import type { Map as LeafletMap, LayerGroup, TileLayer } from 'leaflet';
import { getRoadPath, getStopCoords } from '../data/shuttleData';
import { TRANSLATIONS } from '../data/translations';
import type { Language, RouteDefinition } from '../types/shuttle';

/**
 * Client-only Leaflet controller. All direct leaflet imports live inside the
 * exported builder so the library never loads during SSR/test runs, and the
 * dynamic import in CampusRouteSchematic keeps it out of the initial bundle.
 */

const OSM_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const ESRI_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_ATTRIBUTION =
  'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics';

export interface LeafletRenderInput {
  route: RouteDefinition;
  currentStopIndex: number;
  nextStopIndex: number;
  pickupStop: string | null;
  dropoffStop: string | null;
  selectedStop: string | null;
  language: Language;
  tileMode: 'osm' | 'satellite';
  onSelectStop: (stop: string) => void;
}

export interface LeafletController {
  render(input: LeafletRenderInput): void;
  destroy(): void;
}

/** Marker offset (in degrees ~30 m) applied to duplicate-coordinate stops. */
const DUP_OFFSET = 0.00025;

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

  const osmLayer = L.tileLayer(OSM_TILES, { attribution: OSM_ATTRIBUTION, maxZoom: 19 });
  const esriLayer = L.tileLayer(ESRI_TILES, { attribution: ESRI_ATTRIBUTION, maxZoom: 19 });
  let activeTile: TileLayer = osmLayer;
  osmLayer.addTo(map);

  const routeLayer: LayerGroup = L.layerGroup().addTo(map);
  const markerLayer: LayerGroup = L.layerGroup().addTo(map);
  const arrowLayer: LayerGroup = L.layerGroup().addTo(map);

  let fittedRoute: string | null = null;

  const coord = (stop: string) => getStopCoords(stop);

  /**
   * Chevron arrows along the road-following path so loop direction is
   * obvious. One arrow per ~3 waypoints, skipping the immediate start and
   * end of each stop-to-stop leg to keep stops uncluttered.
   */
  const addDirectionArrows = (path: { lat: number; lng: number }[]): void => {
    if (path.length < 4) return;
    const step = Math.max(3, Math.floor(path.length / 12));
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
    const symbol = opts.isBus
      ? '🚌'
      : opts.isPickup && opts.isDropoff
        ? '▲■'
        : opts.isPickup
          ? '▲'
          : opts.isDropoff
            ? '■'
            : '●';
    const badge = opts.isStart
      ? '<span class="nl-badge nl-badge-start">▶</span>'
      : opts.isReturn
        ? '<span class="nl-badge nl-badge-return">↺</span>'
        : '';
    return `<div class="${classes.join(' ')}">
      ${opts.isNext ? '<span class="nl-beacon"></span><span class="nl-beacon nl-beacon-outer"></span>' : ''}
      ${badge}
      <span class="nl-marker-dot">${symbol}</span>
      <span class="nl-marker-label">${opts.label}${opts.sublabel ? `<em>${opts.sublabel}</em>` : ''}</span>
    </div>`;
  };

  const controller: LeafletController = {
    render(input: LeafletRenderInput) {
      const { route, currentStopIndex, nextStopIndex, pickupStop, dropoffStop, selectedStop, language, tileMode, onSelectStop } = input;
      const t = TRANSLATIONS[language];

      // Tile source toggle.
      const wanted = tileMode === 'satellite' ? esriLayer : osmLayer;
      if (wanted !== activeTile) {
        map.removeLayer(activeTile);
        wanted.addTo(map);
        activeTile = wanted;
      }

      // Road-following path for the whole active loop (waypoint geometry,
      // falls back to direct chords for any pair without waypoints).
      const roadPath = getRoadPath(route.id);

      routeLayer.clearLayers();
      markerLayer.clearLayers();
      arrowLayer.clearLayers();

      if (roadPath.length < 2) return;

      // Full route: road-following polyline through every intermediate point.
      L.polyline(
        roadPath.map((c) => [c.lat, c.lng] as [number, number]),
        { color: 'var(--nl-route)', weight: 5, opacity: 0.9, className: 'nl-route-line' },
      ).addTo(routeLayer);

      // Directional chevrons along the loop.
      addDirectionArrows(roadPath);

      // Heading-off leg (current -> next, road-following) pulses on top.
      const legPath = roadSegmentBetween(route, currentStopIndex, nextStopIndex);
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

      // ALL stops 1..N. Return/terminal stops that share coordinates with an
      // earlier stop get a small offset + ↺ badge so every stop stays visible.
      const seenCoords = new Map<string, number>();
      route.stops.forEach((stop, idx) => {
        const base = coord(stop);
        if (!base) return;
        const key = `${base.lat.toFixed(7)},${base.lng.toFixed(7)}`;
        const dup = seenCoords.get(key) ?? 0;
        seenCoords.set(key, dup + 1);
        // Offset duplicates perpendicular-ish: alternate NE/SW by dup count.
        const c = {
          lat: base.lat + (dup % 2 === 0 ? 1 : -1) * DUP_OFFSET * (Math.floor(dup / 2) + 1),
          lng: base.lng + (dup % 2 === 0 ? 1 : -1) * DUP_OFFSET * (Math.floor(dup / 2) + 1),
        };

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

        const marker = L.marker([c.lat, c.lng], {
          icon: L.divIcon({
            className: 'nl-marker-wrap',
            html: markerHtml({
              isBus,
              isNext,
              isPickup,
              isDropoff,
              isSelected,
              isStart,
              isReturn,
              label: `${idx + 1}. ${short}`,
              sublabel: isBus
                ? t.schematicBusNowLabel
                : isNext
                  ? `💡 ${t.schematicNextStopLabel}`
                  : isReturn
                    ? '↺'
                    : '',
            }),
            iconSize: undefined,
            iconAnchor: [14, 14],
          }),
          keyboard: true,
          title: `${idx + 1}. ${stop}`,
          zIndexOffset: isBus ? 1000 : isNext ? 800 : 0,
        });
        marker.on('click', () => onSelectStop(stop));
        marker.bindPopup(
          `<strong>${idx + 1}. ${stop}</strong><br/><span class="nl-popup-sub">${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}</span>`,
        );
        marker.addTo(markerLayer);
      });

      // Fit bounds once per route so panning stays user-controlled after.
      const routeKey = `${route.id}:${route.stops.length}:${roadPath.length}`;
      if (fittedRoute !== routeKey) {
        fittedRoute = routeKey;
        map.fitBounds(
          L.latLngBounds(roadPath.map((c) => [c.lat, c.lng] as [number, number])),
          { padding: [28, 28] },
        );
      }
    },

    destroy() {
      map.remove();
    },
  };

  return controller;
}

/**
 * Road-following segment between two stop indices (wrapping). Returns the
 * slice of the full road path from stop A (inclusive) to stop B (inclusive),
 * walking the path accumulated by getRoadPath in stop order.
 */
function roadSegmentBetween(
  route: RouteDefinition,
  fromIdx: number,
  toIdx: number,
): { lat: number; lng: number }[] {
  // Rebuild stop-boundary indices over the full path: each stop contributes
  // itself + the waypoints to the next stop.
  const stops = route.stops;
  if (stops.length < 2) return [];
  // The leg is the road points strictly between the two stops' own
  // coordinates; approximate with the waypoint chain of the from-stop.
  const from = getStopCoords(stops[fromIdx % stops.length]);
  const to = getStopCoords(stops[toIdx % stops.length]);
  if (!from || !to) return from && to ? [from, to] : [];
  const path = getRoadPath(route.id);
  const startIdx = path.findIndex((p) => p.lat === from.lat && p.lng === from.lng);
  const endIdx = path.findIndex((p) => p.lat === to.lat && p.lng === to.lng);
  if (startIdx === -1 || endIdx === -1) return [from, to];
  if (endIdx > startIdx) return path.slice(startIdx, endIdx + 1);
  // Wrapping leg (last -> first): take the tail after start plus head to end.
  return [...path.slice(startIdx), ...path.slice(0, endIdx + 1)];
}
