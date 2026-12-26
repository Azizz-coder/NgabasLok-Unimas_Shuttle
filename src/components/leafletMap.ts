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
 */

const OSM_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const ESRI_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_ATTRIBUTION =
  'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics';

/** Marker offset (in degrees ~133 m) applied ONLY to duplicate-coordinate stops. */
export const DUP_OFFSET = 0.0012;

/** Zoom threshold at which all stop labels expand beside their numbered badges. */
const DETAILED_ZOOM_THRESHOLD = 16;

/** Below this zoom, per-leg chevron divIcons are hidden (lean overview). */
const CHEVRON_ZOOM_THRESHOLD = 15;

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
 * Resolves the display coordinate for a stop occurrence. Primary stops
 * (dupIndex === 0) stay on their exact coordinates along the road polyline;
 * duplicate return/terminal stops get a small offset so both markers remain
 * visible and clickable without overlapping hit targets.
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

  // Dedicated pane for stop markers, elevated above route lines, chevrons,
  // and default overlays so every numbered stop stays clickable even when
  // decorative divIcons sit on top of it in the shared marker pane.
  const stopPane = map.createPane('nl-stops');
  stopPane.style.zIndex = '650'; // above overlay/marker panes (400/600)
  stopPane.style.pointerEvents = 'none';
  // Chevron/decoration pane stays below stops but above route lines.
  const decoPane = map.createPane('nl-decor');
  decoPane.style.zIndex = '450';
  decoPane.style.pointerEvents = 'none';

  const arrowEntries: {
    a: { lat: number; lng: number };
    b: { lat: number; lng: number };
    marker: Marker;
  }[] = [];

  const updateArrowRotations = () => {
    for (const entry of arrowEntries) {
      const pA = map.latLngToLayerPoint([entry.a.lat, entry.a.lng]);
      const pB = map.latLngToLayerPoint([entry.b.lat, entry.b.lng]);
      const deg = computePixelBearingDeg(pA, pB);
      const el = entry.marker.getElement()?.querySelector('.nl-arrow');
      if (el instanceof HTMLElement) {
        el.style.transform = `rotate(${deg.toFixed(2)}deg)`;
      }
    }
  };

  const syncZoomDetailClass = () => {
    const zoom = map.getZoom();
    const detailed = Number.isFinite(zoom) && zoom >= DETAILED_ZOOM_THRESHOLD;
    container.classList.toggle('nl-zoom-detailed', detailed);
    // Lean zoom (< 15): hide per-leg chevron divIcons so the overview map
    // shows only the pulsing next-leg polyline + Start/Return badges —
    // no scattered arrows. Bearings still re-sync for when they reappear.
    container.classList.toggle('nl-zoom-lean', !detailed && zoom < CHEVRON_ZOOM_THRESHOLD);
    updateArrowRotations();
  };
  map.on('zoomend', syncZoomDetailClass);

  const osmLayer = L.tileLayer(OSM_TILES, { attribution: OSM_ATTRIBUTION, maxZoom: 19 });
  const esriLayer = L.tileLayer(ESRI_TILES, { attribution: ESRI_ATTRIBUTION, maxZoom: 19 });
  let activeTile: TileLayer = osmLayer;
  osmLayer.addTo(map);

  const routeLayer: LayerGroup = L.layerGroup().addTo(map);
  const arrowLayer: LayerGroup = L.layerGroup().addTo(map);
  const markerLayer: LayerGroup = L.layerGroup().addTo(map);

  let fittedRoute: string | null = null;
  let lastHandledFocusSeq = -1;
  let openPopupStop: string | null = null;
  let isClearingLayers = false;

  const coord = (stop: string) => getStopCoords(stop);

  /**
   * Adds AT MOST ONE clean direction chevron per major stop-to-stop leg —
   * not scattered along every waypoint. The chevron is placed at the leg's
   * projected midpoint and its bearing is computed strictly in projected
   * pixel space (`latLngToLayerPoint`) over the leg's full road geometry,
   * so it always points along actual travel direction (zero backwards
   * arrows at any zoom). Outbound = solid filled; return = hollow dashed.
   */
  const addLegChevron = (
    legPath: { lat: number; lng: number }[],
    phase: LegPhase,
  ): void => {
    if (legPath.length < 2) return;
    // Bearing over the whole leg: first -> last road point (projected).
    const pA = map.latLngToLayerPoint([legPath[0].lat, legPath[0].lng]);
    const pB = map.latLngToLayerPoint(
      [legPath[legPath.length - 1].lat, legPath[legPath.length - 1].lng],
    );
    // Skip degenerate legs that render as a point at this zoom.
    if (Math.abs(pB.x - pA.x) < 2 && Math.abs(pB.y - pA.y) < 2) return;
    const deg = computePixelBearingDeg(pA, pB);

    // Place at the projected midpoint of the leg's geometry (a real road
    // point, so the chevron hugs the polyline).
    const midIdx = Math.floor((legPath.length - 1) / 2);
    const mid = legPath[midIdx];

    const svgPath = '<path d="M2 2.5 L14.5 8 L2 13.5 L5.5 8 Z" />';
    const retTag =
      phase === 'return'
        ? '<span class="nl-arrow-ret-tag" aria-hidden="true">↺</span>'
        : '';

    const arrowMarker = L.marker([mid.lat, mid.lng], {
      interactive: false,
      keyboard: false,
      pane: 'nl-decor',
      icon: L.divIcon({
        className: 'nl-arrow-wrap',
        html: `<span class="nl-arrow nl-arrow-${phase}" style="transform: rotate(${deg.toFixed(2)}deg)"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">${svgPath}</svg></span>${retTag}`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      }),
      zIndexOffset: 0,
    });

    arrowMarker.on('add', () => {
      const p1 = map.latLngToLayerPoint([legPath[0].lat, legPath[0].lng]);
      const p2 = map.latLngToLayerPoint([
        legPath[legPath.length - 1].lat,
        legPath[legPath.length - 1].lng,
      ]);
      const el = arrowMarker.getElement()?.querySelector('.nl-arrow');
      if (el instanceof HTMLElement) {
        el.style.transform = `rotate(${computePixelBearingDeg(p1, p2).toFixed(2)}deg)`;
      }
    });

    arrowMarker.addTo(arrowLayer);
    arrowEntries.push({ a: legPath[0], b: legPath[legPath.length - 1], marker: arrowMarker });
  };

  /**
   * Emits one chevron per major leg (stop[i] -> stop[i+1]) along the road
   * path for the given phase. The wrap-around final leg is included in the
   * return phase. Legs must belong to the requested phase.
   */
  const addDirectionArrows = (
    path: { lat: number; lng: number }[],
    phase: LegPhase,
    stopPathIdx: number[],
    allStops: string[],
  ): void => {
    const stops = stopPathIdx.length;
    if (stops < 2) return;
    for (let leg = 0; leg < stops; leg++) {
      if (getLegPhase(allStops, leg) !== phase) continue;
      const a = stopPathIdx[leg];
      // Final stop's leg wraps to the path end, then conceptually to stop 1
      // (the geometric wrap is drawn once on the full-path return slice).
      const b = leg + 1 < stops ? stopPathIdx[leg + 1] : path.length - 1;
      if (a === undefined || b === undefined) continue;
      const legPath =
        b > a ? path.slice(a, b + 1) : [...path.slice(a), ...path.slice(0, b + 1)];
      addLegChevron(legPath, phase);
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

    const labelClass = opts.labelLeft
      ? 'nl-marker-label nl-label-left'
      : 'nl-marker-label';

    return `<div class="${classes.join(' ')}">
      ${opts.isNext ? '<span class="nl-beacon"></span><span class="nl-beacon nl-beacon-outer"></span>' : ''}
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
      arrowLayer.clearLayers();
      markerLayer.clearLayers();
      arrowEntries.length = 0;
      isClearingLayers = false;

      if (roadPath.length < 2) return;

      // Fit bounds once per route BEFORE adding arrows so pixel-space
      // bearings read the active map projection cleanly.
      const routeKey = `${route.id}:${route.stops.length}:${roadPath.length}`;
      if (fittedRoute !== routeKey) {
        fittedRoute = routeKey;
        map.fitBounds(
          L.latLngBounds(roadPath.map((c) => [c.lat, c.lng] as [number, number])),
          { padding: [28, 28] },
        );
        syncZoomDetailClass();
      }

      const stopPathIndices = computeStopPathIndices(route.stops, roadPath);
      const returnStartPathIdx = getReturnPhaseStartPathIndex(route.stops, stopPathIndices);

      const outboundPath =
        returnStartPathIdx > 0 ? roadPath.slice(0, returnStartPathIdx + 1) : roadPath;
      const returnPath =
        returnStartPathIdx >= 0 && returnStartPathIdx < roadPath.length - 1
          ? roadPath.slice(returnStartPathIdx)
          : [];

      // Outbound primary route stroke (solid).
      if (outboundPath.length >= 2) {
        L.polyline(
          outboundPath.map((c) => [c.lat, c.lng] as [number, number]),
          {
            color: 'var(--nl-route)',
            weight: 5,
            opacity: 0.92,
            className: 'nl-route-line nl-route-outbound',
          },
        ).addTo(routeLayer);
      }

      // Return leg stroke (dashed) so outbound vs return loop phases read clearly.
      if (returnPath.length >= 2) {
        L.polyline(
          returnPath.map((c) => [c.lat, c.lng] as [number, number]),
          {
            color: 'var(--nl-route)',
            weight: 4.5,
            opacity: 0.85,
            dashArray: '10 6',
            className: 'nl-route-line nl-route-return',
          },
        ).addTo(routeLayer);
      }

      // Directional chevrons: at most one per major leg, solid filled
      // outbound vs dashed hollow return.
      addDirectionArrows(outboundPath, 'outbound', stopPathIndices, route.stops);
      addDirectionArrows(returnPath, 'return', stopPathIndices, route.stops);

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
      const markersByStop = new Map<string, Marker>();
      // Corridor declutter: track which side the previous close stop's label
      // used so consecutive neighbours (Rafflesia, Asma, Desa Ilmu 12,
      // Cempaka, BRC) alternate left/right instead of overlapping.
      let prevClose = false;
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
          Math.abs(prevBase.lat - base.lat) < 0.004 &&
          Math.abs(prevBase.lng - base.lng) < 0.004;
        if (closeToPrev && prevClose) {
          // Two+ in a row: alternate the side.
          labelLeft = !prevLabelLeft;
        } else {
          labelLeft = false;
        }
        prevClose = closeToPrev;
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
            // 40px hit target (visual dot stays 28px; padding is transparent)
            // so touch taps and clicks land reliably even with neighboring
            // markers or expanded labels nearby.
            iconSize: [40, 40],
            iconAnchor: [20, 20],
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
          { direction: 'top', offset: [0, -20], className: 'nl-stop-tooltip' },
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
