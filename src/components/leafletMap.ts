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

      // Stop-boundary indices along the road path (each stop's own point
      // index), computed BEFORE use: legs are resolved by stop index so
      // shared coordinates (FAB / FAB Return) never highlight half the loop.
      const stopPathIndices: number[] = [];
      let pathCursor = 0;
      route.stops.forEach((stop) => {
        const c = coord(stop);
        const found = c
          ? roadPath.findIndex(
              (p, i) => i >= pathCursor && p.lat === c.lat && p.lng === c.lng,
            )
          : -1;
        if (found === -1) {
          // Stop missing from the road path (no coords): keep last cursor.
          stopPathIndices.push(pathCursor);
        } else {
          stopPathIndices.push(found);
          pathCursor = found + 1;
        }
      });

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

      // ALL stops 1..N. Primary stops keep their EXACT coordinates; only
      // return/terminal stops that share coordinates with an earlier stop
      // get a small offset + ↺ badge so both stay visible and tappable.
      const seenCoords = new Map<string, number>();

      route.stops.forEach((stop, idx) => {
        const base = coord(stop);
        if (!base) return;
        const key = `${base.lat.toFixed(7)},${base.lng.toFixed(7)}`;
        const dup = seenCoords.get(key) ?? 0;
        seenCoords.set(key, dup + 1);
        // Primary (dup === 0): exact coordinates. Duplicates: offset so the
        // return/terminal marker sits visibly beside its origin.
        const c =
          dup === 0
            ? { lat: base.lat, lng: base.lng }
            : {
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
 * Road-following segment between two stop indices (wrapping), resolved by
 * STOP INDEX along the road path (each stop's own path position), never by
 * coordinate matching — shared coordinates (FAB/FAB Return) would otherwise
 * match the first occurrence and highlight half the loop.
 */
function roadSegmentBetween(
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
