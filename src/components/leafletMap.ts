import type { Map as LeafletMap, LayerGroup, TileLayer } from 'leaflet';
import { getStopCoords } from '../data/shuttleData';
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

  let fittedRoute: string | null = null;

  const coord = (stop: string) => getStopCoords(stop);

  const markerHtml = (opts: {
    isBus: boolean;
    isNext: boolean;
    isPickup: boolean;
    isDropoff: boolean;
    isSelected: boolean;
    label: string;
    sublabel: string;
  }): string => {
    const classes = ['nl-map-marker'];
    if (opts.isBus) classes.push('nl-marker-bus');
    if (opts.isNext) classes.push('nl-marker-next');
    if (opts.isPickup) classes.push('nl-marker-pickup');
    if (opts.isDropoff) classes.push('nl-marker-dropoff');
    if (opts.isSelected) classes.push('nl-marker-selected');
    const symbol = opts.isBus
      ? '🚌'
      : opts.isPickup && opts.isDropoff
        ? '▲■'
        : opts.isPickup
          ? '▲'
          : opts.isDropoff
            ? '■'
            : '';
    return `<div class="${classes.join(' ')}">
      ${opts.isNext ? '<span class="nl-beacon"></span><span class="nl-beacon nl-beacon-outer"></span>' : ''}
      <span class="nl-marker-dot">${symbol || '●'}</span>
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

      const stopCoords = route.stops
        .map((s) => coord(s))
        .filter((c): c is { lat: number; lng: number } => c !== null);

      routeLayer.clearLayers();
      markerLayer.clearLayers();

      if (stopCoords.length < 2) return;

      // Full route: solid blue polyline through the exact coordinates.
      L.polyline(
        stopCoords.map((c) => [c.lat, c.lng] as [number, number]),
        { color: 'var(--nl-route)', weight: 5, opacity: 0.9, className: 'nl-route-line' },
      ).addTo(routeLayer);

      // Heading-off leg (current -> next) drawn on top with a pulsing class.
      const current = stopCoords[Math.min(currentStopIndex, stopCoords.length - 1)];
      const next = stopCoords[nextStopIndex % stopCoords.length];
      if (current && next) {
        L.polyline([[current.lat, current.lng], [next.lat, next.lng]], {
          color: 'var(--nl-next)',
          weight: 7,
          opacity: 1,
          className: 'nl-next-leg',
        }).addTo(routeLayer);
      }

      // Stop markers: numbered, clickable, ▲/■/bus/next-stop styling.
      route.stops.forEach((stop, idx) => {
        const c = coord(stop);
        if (!c) return;
        const isBus = idx === currentStopIndex;
        const isNext = idx === nextStopIndex;
        const isPickup = stop === pickupStop;
        const isDropoff = stop === dropoffStop;
        const isSelected = stop === selectedStop;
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
              label: `${idx + 1}. ${short}`,
              sublabel: isBus
                ? t.schematicBusNowLabel
                : isNext
                  ? `💡 ${t.schematicNextStopLabel}`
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
          `<strong>${idx + 1}. ${stop}</strong><br/><span class="nl-popup-sub">${getStopCoords(stop) ? `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}` : ''}</span>`,
        );
        marker.addTo(markerLayer);
      });

      // Fit bounds once per route so panning stays user-controlled after.
      const routeKey = `${route.id}:${route.stops.length}`;
      if (fittedRoute !== routeKey) {
        fittedRoute = routeKey;
        map.fitBounds(
          L.latLngBounds(stopCoords.map((c) => [c.lat, c.lng] as [number, number])),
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
