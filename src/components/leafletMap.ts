import type { Map as LeafletMap, LayerGroup, Marker, TileLayer } from 'leaflet';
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
 *
 * Visual language: the full loop renders as a MUTED reference polyline; the
 * ACTIVE leg (current stop -> next stop) is the only emphasized segment,
 * with the lightbulb beacon on the next stop. No chevron divIcons — Schematic
 * View owns the diagrammatic arrows.
 */

const OSM_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const ESRI_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_ATTRIBUTION =
  'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics';

/** Zoom threshold at which all stop labels expand beside their numbered badges. */
const DETAILED_ZOOM_THRESHOLD = 16;

/** Zoom level used when focusing a specific stop from the checklist. */
const FOCUS_ZOOM_LEVEL = 17;

export type LegPhase = 'outbound' | 'return';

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
 * Computes CSS `rotate(deg)` angle in screen/layer pixel space for a right-
 * pointing (+X) directional chevron moving from `from` to `to`.
 * 0 deg = East, +90 deg = South, 180 deg = West, -90 deg = North.
 */
export function computePixelBearingDeg(
  from: { x: number; y: number },
  to: { x: number; y: number },
): number {
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
}

/**
 * Tags a stop-to-stop leg (`stops[legIndex] -> stops[legIndex + 1]`) as
 * `'outbound'` or `'return'` using the first `(Return)` or `(Terminal)` stop.
 */
export function getLegPhase(stops: string[], legIndex: number): LegPhase {
  const firstReturnIdx = stops.findIndex((s) => /\((Return|Terminal)\)/i.test(s));
  if (firstReturnIdx === -1) return 'outbound';
  const returnStartStopIdx = Math.max(0, firstReturnIdx - 1);
  return legIndex >= returnStartStopIdx ? 'return' : 'outbound';
}

/**
 * Returns the index in `roadPath` where the return phase begins, or `-1`
 * if the route has no `(Return)`/`(Terminal)` stop.
 */
export function getReturnPhaseStartPathIndex(
  stops: string[],
  stopPathIndices: number[],
): number {
  const firstReturnIdx = stops.findIndex((s) => /\((Return|Terminal)\)/i.test(s));
  if (firstReturnIdx === -1) return -1;
  const returnStartStopIdx = Math.max(0, firstReturnIdx - 1);
  return stopPathIndices[returnStartStopIdx] ?? -1;
}

/**
 * Resolves the display coordinate for a stop occurrence. ALL stops —
 * including duplicate return/terminal stops — stay anchored on their exact
 * coordinates. (The old large lat/lng DUP_OFFSET drift pushed "10. FAB
 * (Return)" into the forest across Sungai Rengit; duplicate stops are now
 * separated visually by a tiny CSS badge offset only, never geography.)
 */
export function resolveStopMarkerPosition(
  base: { lat: number; lng: number },
  _dupIndex: number,
): { lat: number; lng: number } {
  return { lat: base.lat, lng: base.lng };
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

  // Dedicated pane for stop markers, elevated above route lines and default
  // overlays so every numbered stop stays clickable.
  const stopPane = map.createPane('nl-stops');
  stopPane.style.zIndex = '650'; // above overlay/marker panes (400/600)
  stopPane.style.pointerEvents = 'none';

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

  let fittedRoute: string | null = null;
  let fittedBounds: L.LatLngBounds | null = null;
  let lastSizeKey = '';
  let lastHandledFocusSeq = -1;
  let openPopupStop: string | null = null;
  let isClearingLayers = false;

  // Mobile-safe sizing: the container can mount with stale/zero dimensions
  // (lazy view switch, keyboard/URL bar shifts, orientation change). Without
  // invalidateSize + re-fitting changed bounds, the longer Route 2 loop can
  // clip or drift off-screen.
  const remeasure = () => {
    map.invalidateSize({ pan: false });
    const sizeKey = `${container.clientWidth}x${container.clientHeight}`;
    if (fittedBounds && container.clientWidth > 0 && container.clientHeight > 0 && sizeKey !== lastSizeKey) {
      lastSizeKey = sizeKey;
      map.fitBounds(fittedBounds, { padding: [36, 36] });
      syncZoomDetailClass();
    }
  };
  const remeasureTimer = window.setTimeout(remeasure, 250);
  window.addEventListener('resize', remeasure);

  const coord = (stop: string) => getStopCoords(stop);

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
    /** Flip the expanded label to the marker's left (corridor declutter). */
    labelLeft: boolean;
  }): string => {
    const classes = ['nl-map-marker'];
    if (opts.isBus) classes.push('nl-marker-bus');
    if (opts.isNext) classes.push('nl-marker-next');
    if (opts.isPickup) classes.push('nl-marker-pickup');
    if (opts.isDropoff) classes.push('nl-marker-dropoff');
    if (opts.isSelected) classes.push('nl-marker-selected');
    if (opts.isStart) classes.push('nl-marker-start');
    if (opts.isReturn) classes.push('nl-marker-return');
    // Duplicate-coordinate stops: tiny PIXEL offset (CSS) so the ↺ return
    // marker sits beside its origin marker — never a lat/lng geography shift.
    if (opts.isReturn) classes.push('nl-marker-dup');

    const dotContent = String(opts.stopNumber);
    const busBadge = opts.isBus
      ? '<span class="nl-badge nl-badge-bus" aria-hidden="true">🚌</span>'
      : '';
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

    const labelClass = opts.labelLeft
      ? 'nl-marker-label nl-label-left'
      : 'nl-marker-label';

    return `<div class="${classes.join(' ')}">
      ${opts.isNext ? '<span class="nl-beacon"></span><span class="nl-beacon nl-beacon-outer"></span>' : ''}
      ${busBadge}
      ${cornerBadge}
      ${roleTag}
      <span class="nl-marker-dot">${dotContent}</span>
      <span class="${labelClass}">${escapeHtml(opts.label)}${opts.sublabel ? `<em>${escapeHtml(opts.sublabel)}</em>` : ''}</span>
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
      isClearingLayers = false;

      if (roadPath.length < 2) return;

      // Fit bounds once per route so the whole loop is visible. Re-measure
      // the container first so bounds are computed against the LIVE viewport
      // (route switches right after a mobile layout shift otherwise clip the
      // longer Route 2 loop).
      const routeKey = `${route.id}:${route.stops.length}:${roadPath.length}`;
      if (fittedRoute !== routeKey) {
        fittedRoute = routeKey;
        fittedBounds = L.latLngBounds(roadPath.map((c) => [c.lat, c.lng] as [number, number]));
        map.invalidateSize({ pan: false });
        lastSizeKey = `${container.clientWidth}x${container.clientHeight}`;
        map.fitBounds(fittedBounds, { padding: [36, 36] });
        syncZoomDetailClass();
      }

      const stopPathIndices = computeStopPathIndices(route.stops, roadPath);

      // Full loop context: clear route polyline (outbound solid, return
      // dashed) so the entire Route 2 loop remains unmistakably visible even
      // when the bus is on a short leg like Asma Cake House -> Desa Ilmu 12.
      const returnStartPathIdx = getReturnPhaseStartPathIndex(route.stops, stopPathIndices);
      const outboundPath =
        returnStartPathIdx > 0 ? roadPath.slice(0, returnStartPathIdx + 1) : roadPath;
      const returnPath =
        returnStartPathIdx >= 0 && returnStartPathIdx < roadPath.length - 1
          ? roadPath.slice(returnStartPathIdx)
          : [];

      if (outboundPath.length >= 2) {
        L.polyline(
          outboundPath.map((c) => [c.lat, c.lng] as [number, number]),
          {
            color: 'var(--nl-route)',
            weight: 4.5,
            opacity: 0.85,
            className: 'nl-route-line nl-route-ref nl-route-ref-outbound',
          },
        ).addTo(routeLayer);
      }
      if (returnPath.length >= 2) {
        L.polyline(
          returnPath.map((c) => [c.lat, c.lng] as [number, number]),
          {
            color: 'var(--nl-route)',
            weight: 4,
            opacity: 0.78,
            dashArray: '8 8',
            className: 'nl-route-line nl-route-ref nl-route-ref-return',
          },
        ).addTo(routeLayer);
      }

      // ACTIVE leg only (current -> next, road-following): the emphasized
      // pulsing segment with the lightbulb beacon on the next stop. This is
      // the only highlighted direction cue in Map View.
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

      // ALL stops 1..N. Every stop — including duplicate-coordinate return/
      // terminal stops — anchors on its EXACT coordinates (no lat/lng drift);
      // duplicates get a tiny CSS pixel offset (.nl-marker-dup) instead, so
      // "10. FAB (Return)" sits beside stop 2, not across Sungai Rengit.
      const seenCoords = new Map<string, number>();
      const markersByStop = new Map<string, Marker>();
      // Corridor declutter: alternate left/right whenever a stop sits within
      // ~600m of the previous stop so consecutive neighbours (Rafflesia, Asma
      // Cake House, Desa Ilmu 12, Cempaka, BRC) never overlap labels.
      let prevLabelLeft = false;
      let labelLeft = false;

      route.stops.forEach((stop, idx) => {
        const base = coord(stop);
        if (!base) return;
        const key = `${base.lat.toFixed(7)},${base.lng.toFixed(7)}`;
        const dup = seenCoords.get(key) ?? 0;
        seenCoords.set(key, dup + 1);
        const c = resolveStopMarkerPosition(base, dup);
        const prevBase = idx > 0 ? coord(route.stops[idx - 1]) : null;
        const closeToPrev =
          prevBase !== null &&
          Math.abs(prevBase.lat - base.lat) < 0.0055 &&
          Math.abs(prevBase.lng - base.lng) < 0.0055;
        labelLeft = closeToPrev ? !prevLabelLeft : false;
        prevLabelLeft = labelLeft;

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
          interactive: true,
          bubblingMouseEvents: false,
          // Elevated stop pane (z-index 650): numbered stops always sit
          // above route lines and decorative chevrons, so overlapping
          // divIcons never steal clicks from Kolej Rafflesia, Asma Cake
          // House, Desa Ilmu 12, Cempaka, or BRC.
          pane: 'nl-stops',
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
              labelLeft,
            }),
            // 28px hit target matching the visual badge so closely spaced stops
            // (Asma Cake House, Desa Ilmu 12, Lake View, Cempaka) never steal
            // each other's clicks.
            iconSize: [28, 28],
            iconAnchor: [14, 14],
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
                  ? 500
                  : isReturn
                    ? 100
                    : 200 + (route.stops.length - idx),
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
          { direction: 'top', offset: [0, -14], className: 'nl-stop-tooltip' },
        );

        // Disambiguator: nearby stops (< ~500 m) render as selectable rows in
        // the popup, so a tap that lands on an overlapping neighbour can be
        // corrected in one click — duplicate/nearby stop pairs (FAB / FAB
        // Return, Cempaka / BRC) never trap the selection.
        const nearby = route.stops
          .map((other, oIdx) => ({ other, oIdx, oc: coord(other) }))
          .filter(
            (n) =>
              n.oIdx !== idx &&
              n.oc !== null &&
              Math.abs(n.oc.lat - c.lat) < 0.005 &&
              Math.abs(n.oc.lng - c.lng) < 0.005,
          )
          .slice(0, 3);
        const nearbyHtml =
          nearby.length > 0
            ? `<div class="nl-popup-nearby">${nearby
                .map(
                  (n) =>
                    `<button type="button" class="nl-popup-nearby-btn" data-stop="${escapeHtml(n.other)}">${n.oIdx + 1}. ${escapeHtml(n.other)}</button>`,
                )
                .join('')}</div>`
            : '';

        marker.bindPopup(
          `<strong>${idx + 1}. ${escapeHtml(stop)}</strong><br/><span class="nl-popup-sub">${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}</span>${nearbyHtml}`,
          // Anchor well ABOVE the 40px marker so the popup callout never
          // covers the selected stop's own numbered dot.
          { offset: [0, -18], closeButton: true },
        );
        // Event delegation: nearby-stop rows select that stop deterministically.
        marker.on('popupopen', (e) => {
          const popupEl = e.popup.getElement();
          if (!popupEl) return;
          popupEl.querySelectorAll('.nl-popup-nearby-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
              const target = (btn as HTMLElement).dataset.stop;
              if (!target || !markersByStop.has(target)) return;
              openPopupStop = target;
              map.closePopup();
              onSelectStop(target);
              markersByStop.get(target)!.openPopup();
            });
          });
        });
        marker.addTo(markerLayer);
        markersByStop.set(stop, marker);
      });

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
      window.clearTimeout(remeasureTimer);
      window.removeEventListener('resize', remeasure);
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
