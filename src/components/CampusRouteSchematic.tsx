import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bus as BusIcon, ExternalLink, Layers, Map as MapIcon, Route } from 'lucide-react';
import { getStopCoords, getStopInfo } from '../data/shuttleData';
import { TRANSLATIONS } from '../data/translations';
import type { CampusPlace, Language, RouteDefinition, RouteId } from '../types/shuttle';
import {
  buildLeafletMap,
  type LeafletController,
  type LeafletFocusRequest,
} from './leafletMap';

interface CampusRouteSchematicProps {
  language: Language;
  highContrast: boolean;
  activeRouteId: RouteId;
  route: RouteDefinition;
  currentStopIndex: number;
  pickupStop: string | null;
  dropoffStop: string | null;
  places: CampusPlace[];
  focusRequest?: LeafletFocusRequest | null;
}

/** Google My Maps link kept as a secondary external button (no iframe). */
const MY_MAPS_FULL_URL =
  'https://www.google.com/maps/d/viewer?mid=1qS9FrZz4ivsGwYjYpn_AstRGxR4&ll=1.464943341542721,110.4256625034277&z=16&ehbc=2E312F';

const MAP_HEIGHT = 340;

/**
 * Campus map card with two modes:
 * - Map View (default): a real client-only Leaflet map (OpenStreetMap tiles
 *   with an Esri World Imagery satellite toggle) drawing the active route as
 *   a polyline through the exact STOP_COORDS, with a pulsing next-stop leg,
 *   a glowing next-stop beacon, stop markers, ▲/■ pickup/drop-off, and the
 *   simulated Bus Now marker. The layer is clearly labelled as a
 *   schedule-based estimate — positions come from the simulated loop state,
 *   never from live GPS.
 * - Schematic View: the clean SVG transit-style diagram (fallback) with the
 *   same next-stop beacon.
 *
 * No <iframe> is used anywhere: Leaflet renders its own tile <img> layers.
 */
export const CampusRouteSchematic: React.FC<CampusRouteSchematicProps> = ({
  language,
  highContrast,
  activeRouteId,
  route,
  currentStopIndex,
  pickupStop,
  dropoffStop,
  places,
  focusRequest = null,
}) => {
  const t = TRANSLATIONS[language];
  const [viewMode, setViewMode] = useState<'map' | 'diagram'>('map');
  const [selectedStop, setSelectedStop] = useState<string | null>(null);

  // Switching routes changes the stop set: drop any stale selection so the
  // bay card always refers to a stop on the active route.
  useEffect(() => {
    setSelectedStop(null);
  }, [activeRouteId]);

  // Checklist click-to-focus: select the stop and ensure Map View is active
  // so Leaflet pans/zooms to the stop and opens its popup.
  useEffect(() => {
    if (!focusRequest || !route.stops.includes(focusRequest.stop)) return;
    setSelectedStop(focusRequest.stop);
    setViewMode('map');
  }, [focusRequest, route.stops]);

  const stopCount = route.stops.length;
  const busIdx = Math.min(currentStopIndex, stopCount - 1);
  const nextIdx = (busIdx + 1) % stopCount;
  const nextStop = route.stops[nextIdx];

  const isPickup = (stop: string) => stop === pickupStop;
  const isDropoff = (stop: string) => stop === dropoffStop;
  const sharedStop = pickupStop !== null && pickupStop === dropoffStop;

  const selectedInfo = selectedStop ? getStopInfo(selectedStop) : null;
  const selectedPlaces = selectedInfo
    ? places.filter((p) => selectedInfo.placeIds.includes(p.id))
    : [];

  const lastUpdated = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const labelClass = highContrast ? 'fill-[#FFE033]' : 'fill-[#495057]';

  // SVG diagram geometry (Schematic View) — computed from the shared stops.
  const diagram = useMemo(() => {
    const W = 560;
    const H = 320;
    const PAD = 42;
    const nodes: { x: number; y: number; labelSide: 'top' | 'bottom' }[] = [];
    const topCount = Math.ceil(stopCount / 2);
    for (let i = 0; i < stopCount; i++) {
      const isTop = i < topCount;
      const rowIdx = isTop ? i : i - topCount;
      const rowLen = isTop ? topCount : stopCount - topCount;
      const step = (W - PAD * 2) / Math.max(1, rowLen - 1 || 1);
      const x = rowLen === 1 ? W / 2 : PAD + rowIdx * step;
      const y = isTop ? PAD : H - PAD;
      nodes.push({ x, y, labelSide: isTop ? 'top' : 'bottom' });
    }
    return { W, H, nodes };
  }, [stopCount]);

  const routePoints = diagram.nodes.map((n) => `${n.x},${n.y}`).join(' ');

  const chipActive = highContrast
    ? 'bg-[#FFE033] text-black border-[#FFE033]'
    : 'bg-[#212529] text-white border-[#212529]';
  const chipIdle = highContrast
    ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]/60'
    : 'bg-white text-[#495057] border-[#CED4DA]';

  return (
    <div className="p-3 space-y-3" data-testid="campus-route-schematic">
      {/* Honesty badge + timestamp header (shared by both views) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            data-testid="schematic-no-gps-badge"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
              highContrast
                ? 'bg-black text-[#FFE033] border border-[#FFE033]'
                : 'bg-[#FFF9DB] text-[#5C3C00] border border-[#F4C430]'
            }`}
          >
            <span aria-hidden="true">⏱</span> {t.schematicBadgeNoGps}
          </span>
          <span className="text-[10px] font-bold opacity-70">
            {t.schematicLastUpdated}: {lastUpdated}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Map / Schematic view toggle */}
          <div
            role="group"
            aria-label={`${t.campusMapTitle} view mode`}
            className="flex items-center p-0.5 rounded-lg border"
          >
            <button
              type="button"
              onClick={() => setViewMode('map')}
              aria-pressed={viewMode === 'map'}
              aria-label={t.schematicViewMap}
              data-testid="view-toggle-map"
              className={`min-h-[32px] px-2.5 py-1 rounded-md text-[10px] font-extrabold flex items-center gap-1 cursor-pointer ${viewMode === 'map' ? chipActive : chipIdle}`}
            >
              <MapIcon className="w-3 h-3" aria-hidden="true" />
              <span>{t.schematicViewMap}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('diagram')}
              aria-pressed={viewMode === 'diagram'}
              aria-label={t.schematicViewDiagram}
              data-testid="view-toggle-diagram"
              className={`min-h-[32px] px-2.5 py-1 rounded-md text-[10px] font-extrabold flex items-center gap-1 cursor-pointer ${viewMode === 'diagram' ? chipActive : chipIdle}`}
            >
              <Route className="w-3 h-3" aria-hidden="true" />
              <span>{t.schematicViewDiagram}</span>
            </button>
          </div>
          <a
            href={MY_MAPS_FULL_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="schematic-open-mymaps-link"
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
              highContrast
                ? 'bg-[#121212] text-[#FFE033] border-[#FFE033] hover:bg-[#1F1F1F]'
                : 'bg-white text-[#3B5BDB] border-[#BAC8FF] hover:bg-[#EDF2FF]'
            }`}
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.schematicOpenMyMaps}</span>
          </a>
        </div>
      </div>

      {viewMode === 'map' ? (
        <LeafletCampusMap
          language={language}
          route={route}
          currentStopIndex={busIdx}
          nextStopIndex={nextIdx}
          pickupStop={pickupStop}
          dropoffStop={dropoffStop}
          selectedStop={selectedStop}
          focusRequest={focusRequest}
          onSelectStop={setSelectedStop}
        />
      ) : (
        /* Schematic View: the clean SVG transit diagram with the next-stop
           beacon, mirroring the Leaflet layer. */
        <div
          role="img"
          aria-label={`${t.campusMapTitle}: ${route.name[language]}, ${stopCount} ${t.stepperTitle}, ${t.schematicNextStopLabel}: ${nextStop}`}
          className={`rounded-xl border overflow-hidden ${
            highContrast ? 'bg-black border-[#FFE033]' : 'bg-white border-[#E9ECEF]'
          }`}
        >
          <svg viewBox={`0 0 ${diagram.W} ${diagram.H}`} className="w-full h-auto block">
            <polyline
              points={routePoints}
              fill="none"
              stroke={highContrast ? '#FFE033' : '#E9ECEF'}
              strokeWidth="14"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <polyline
              points={routePoints}
              fill="none"
              stroke={highContrast ? '#FFE033' : route.accentHex}
              strokeWidth="6"
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={activeRouteId === 'route2' ? '16 10' : undefined}
            />
            {/* Pulsing heading-off leg: current -> next stop */}
            <polyline
              points={`${diagram.nodes[busIdx]?.x},${diagram.nodes[busIdx]?.y} ${diagram.nodes[nextIdx]?.x},${diagram.nodes[nextIdx]?.y}`}
              fill="none"
              className="nl-next-leg"
              stroke={highContrast ? '#FFE033' : '#3B5BDB'}
              strokeWidth="8"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Directional chevrons between consecutive stops (loop
                direction). Skipped on very short hops to avoid clutter. */}
            {diagram.nodes.slice(0, -1).map((node, i) => {
              const nextNode = diagram.nodes[i + 1];
              const mx = (node.x + nextNode.x) / 2;
              const my = (node.y + nextNode.y) / 2;
              const angle =
                (Math.atan2(nextNode.y - node.y, nextNode.x - node.x) * 180) / Math.PI;
              return (
                <g
                  key={`chev-${i}`}
                  transform={`translate(${mx},${my}) rotate(${angle})`}
                  aria-hidden="true"
                >
                  <path
                    d="M -3.5 -4.5 L 3.5 0 L -3.5 4.5"
                    fill="none"
                    stroke={highContrast ? 'rgba(255,224,51,0.9)' : 'rgba(33,37,41,0.55)'}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}

            {diagram.nodes.map((node, idx) => {
              const stop = route.stops[idx];
              const isBus = idx === busIdx;
              const isNext = idx === nextIdx;
              const isStart = idx === 0;
              const isReturn = idx > 0 && (stop.includes('(Return)') || stop.includes('(Terminal)'));
              const pickup = isPickup(stop);
              const dropoff = isDropoff(stop);
              const isSelected = stop === selectedStop;

              const fill = isBus
                ? highContrast ? '#FFE033' : '#212529'
                : isNext
                  ? highContrast ? '#FFE033' : '#3B5BDB'
                  : pickup && dropoff
                    ? '#F4C430'
                    : pickup
                      ? '#74B816'
                      : dropoff
                        ? '#E03131'
                        : highContrast ? '#121212' : '#FFFFFF';
              const ring =
                pickup || dropoff || isBus || isNext
                  ? highContrast ? '#FFE033' : isNext ? '#3B5BDB' : pickup ? '#74B816' : dropoff ? '#E03131' : '#212529'
                  : highContrast ? '#FFE033' : '#495057';

              const shortLabel = stop
                .replace('Perhentian bas ', '')
                .replace('Perhentian Bas ', '')
                .replace('Perhentian ', '')
                .replace('Kolej ', '');
              const above = node.labelSide === 'top';
              const labelY = above ? Math.max(node.y - 20, 12) : Math.min(node.y + 22, diagram.H - 8);

              return (
                <g
                  key={stop}
                  onClick={() => setSelectedStop(stop)}
                  style={{ cursor: 'pointer' }}
                  data-testid={`schematic-stop-${idx}`}
                >
                  <rect x={node.x - 28} y={node.y - 28} width={56} height={56} fill="transparent" aria-hidden="true" />
                  <circle cx={node.x} cy={node.y} r={pickup || dropoff || isBus || isNext ? 11 : 8} fill={fill} stroke={ring} strokeWidth={pickup || dropoff || isBus || isNext ? 4 : 2.5} />
                  <text x={node.x} y={node.y + 3.5} textAnchor="middle" fontSize="9" fontWeight="800" fill={isBus && !highContrast ? '#FFFFFF' : isNext && !highContrast ? '#FFFFFF' : highContrast ? '#000' : '#212529'}>
                    {idx + 1}
                  </text>

                  {/* Next-stop beacon: glowing lightbulb ring + label */}
                  {isNext && (
                    <g data-testid="diagram-next-beacon">
                      <circle cx={node.x} cy={node.y} r="17" fill="none" stroke={highContrast ? '#FFE033' : '#3B5BDB'} strokeWidth="2.5" className="nl-beacon-ring" />
                      <circle cx={node.x} cy={node.y} r="23" fill="none" stroke={highContrast ? 'rgba(255,224,51,0.5)' : 'rgba(59,91,219,0.4)'} strokeWidth="1.5" className="nl-beacon-halo" />
                      <text
                        x={node.x}
                        y={above ? Math.max(node.y - 30, 20) : Math.min(node.y + 38, diagram.H - 6)}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontWeight="800"
                        className={highContrast ? 'fill-[#FFE033]' : 'fill-[#1C3FAA]'}
                      >
                        💡 {t.schematicNextStopLabel}: {shortLabel}
                      </text>
                    </g>
                  )}

                  {/* Start (▶) / Return-Terminal (↺) direction badges */}
                  {isStart && (
                    <text
                      x={node.x - 18}
                      y={node.y + 4}
                      fontSize="12"
                      fontWeight="800"
                      aria-hidden="true"
                      className={highContrast ? 'fill-[#FFE033]' : 'fill-[#2B8A3E]'}
                    >
                      ▶
                    </text>
                  )}
                  {isReturn && (
                    <text
                      x={node.x + 10}
                      y={node.y + 4}
                      fontSize="11"
                      fontWeight="800"
                      aria-hidden="true"
                      className={highContrast ? 'fill-[#FFE033]' : 'fill-[#5C3C00]'}
                    >
                      ↺
                    </text>
                  )}

                  {pickup && dropoff && (
                    <>
                      <text x={node.x - 20} y={node.y - 8} fontSize="13" fontWeight="800" aria-hidden="true">▲</text>
                      <text x={node.x + 12} y={node.y - 8} fontSize="13" fontWeight="800" aria-hidden="true">■</text>
                    </>
                  )}
                  {pickup && !dropoff && (
                    <text x={node.x - 6.5} y={above ? Math.max(node.y - 16, 14) : Math.min(node.y + 26, diagram.H - 6)} fontSize="13" fontWeight="800" aria-hidden="true">▲</text>
                  )}
                  {dropoff && !pickup && (
                    <text x={node.x - 6.5} y={above ? Math.max(node.y - 16, 14) : Math.min(node.y + 26, diagram.H - 6)} fontSize="13" fontWeight="800" aria-hidden="true">■</text>
                  )}

                  <text x={node.x} y={labelY} textAnchor="middle" fontSize="9.5" fontWeight="700" className={labelClass}>
                    {shortLabel.length > 16 ? `${shortLabel.slice(0, 15)}…` : shortLabel}
                  </text>

                  {isSelected && (
                    <circle cx={node.x} cy={node.y} r="16" fill="none" stroke={highContrast ? '#FFE033' : '#3B5BDB'} strokeWidth="2" strokeDasharray="4 3" />
                  )}
                </g>
              );
            })}

            {/* Bus Now pill drawn inside the SVG with clamped coordinates */}
            <g data-testid="schematic-bus-marker">
              {(() => {
                const busNode = diagram.nodes[busIdx] ?? { x: diagram.W / 2, y: diagram.H / 2 };
                const pillW = 96;
                const below = busNode.y + 30 + 18 <= diagram.H - 4;
                const px = Math.min(Math.max(busNode.x - pillW / 2, 4), diagram.W - pillW - 4);
                const py = below ? busNode.y + 30 : Math.max(busNode.y - 50, 4);
                return (
                  <>
                    <rect x={px} y={py} width={pillW} height="18" rx="9" fill={highContrast ? '#FFE033' : '#212529'} />
                    <text x={px + pillW / 2} y={py} dominantBaseline="central" textAnchor="middle" fontSize="9" fontWeight="800" fill={highContrast ? '#000' : '#FFFFFF'}>
                      🚌 {t.schematicBusNowLabel}
                    </text>
                  </>
                );
              })()}
            </g>
          </svg>
        </div>
      )}

      {/* Legend (shared by both views) */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] font-bold" data-testid="schematic-legend">
        <span className={highContrast ? 'text-[#FFE033]' : 'text-[#74B816]'}>▲ {t.schematicLegendPickup}</span>
        <span className={highContrast ? 'text-[#FFE033]' : 'text-[#E03131]'}>■ {t.schematicLegendDropoff}</span>
        <span className={highContrast ? 'text-[#FFE033]' : 'text-[#212529]'}>
          <BusIcon className="inline w-3.5 h-3.5 -mt-0.5" aria-hidden="true" /> {t.schematicLegendBus}
        </span>
        <span className={highContrast ? 'text-[#FFE033]' : 'text-[#1C3FAA]'}>💡 {t.schematicNextStopLabel}: {nextStop}</span>
        {viewMode === 'diagram' && (
          <span className="inline-flex items-center gap-1" data-testid="legend-outbound-arrow">
            <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
              <path
                d="M2 2.5 L14.5 8 L2 13.5 L5.5 8 Z"
                fill={highContrast ? '#FFE033' : 'var(--nl-route, #3B5BDB)'}
              />
            </svg>
            <span>{t.schematicLegendOutbound}</span>
          </span>
        )}
        {viewMode === 'diagram' && (
          <span className="inline-flex items-center gap-1" data-testid="legend-return-arrow">
            <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
              <path
                d="M2 2.5 L14.5 8 L2 13.5 L5.5 8 Z"
                fill="none"
                stroke={highContrast ? '#FFE033' : 'var(--nl-route, #3B5BDB)'}
                strokeWidth="1.8"
                strokeDasharray="2.5 1.5"
              />
            </svg>
            <span>{t.schematicLegendReturn}</span>
          </span>
        )}
        {sharedStop && (
          <span className={highContrast ? 'text-[#FFE033]' : 'text-[#5C3C00]'} data-testid="schematic-shared-stop-note">
            ▲■ {t.schematicPickupDropoffSame}
          </span>
        )}
      </div>

      {/* Compact bay card for the selected stop (shared by both views) */}
      {selectedStop && selectedInfo ? (
        <div
          data-testid="schematic-bay-card"
          className={`rounded-xl border p-3.5 space-y-2 ${
            highContrast
              ? 'bg-[#121212] border-[#FFE033] text-[#FFE033]'
              : 'bg-[#F8F9FA] border-[#E9ECEF] text-[#212529]'
          }`}
          role="region"
          aria-label={`${t.schematicBayCardTitle}: ${selectedStop}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-sm font-extrabold">
              {route.stops.indexOf(selectedStop) + 1}. {selectedStop}
            </p>
            <button
              type="button"
              onClick={() => setSelectedStop(null)}
              aria-label={`Close ${t.schematicBayCardTitle}`}
              className="text-xs font-bold underline cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <p>
              <strong className="font-extrabold">{t.schematicBayLandmarkLabel}: </strong>
              {selectedInfo.landmark[language]}
            </p>
            <p>
              <strong className="font-extrabold">{t.schematicBayShelterLabel}: </strong>
              {selectedInfo.shelter[language]}
            </p>
          </div>
          {selectedPlaces.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <strong className="font-extrabold">{t.schematicBayPlacesLabel}:</strong>
              {selectedPlaces.map((p) => (
                <span
                  key={p.id}
                  className={`px-2 py-0.5 rounded-md font-bold border ${
                    highContrast
                      ? 'bg-black text-[#FFE033] border-[#FFE033]/60'
                      : 'bg-white text-[#495057] border-[#CED4DA]'
                  }`}
                >
                  {p.name}
                </span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="text-[10px] font-semibold opacity-70" data-testid="schematic-select-hint">
          {t.schematicSelectStopHint}
        </p>
      )}
    </div>
  );
};

/**
 * Leaflet Map View: a real interactive map mounted client-only. Dragging and
 * zoom controls are always on; OSM streets is the default base layer with an
 * Esri World Imagery satellite toggle. The active route is drawn as a blue
 * polyline through the exact coordinates, the current->next leg pulses, and
 * the next stop carries a glowing beacon ring. Markers use divIcon so their
 * halos/labels are styled by the [data-theme] CSS custom properties.
 */
function LeafletCampusMap({
  language,
  route,
  currentStopIndex,
  nextStopIndex,
  pickupStop,
  dropoffStop,
  selectedStop,
  focusRequest,
  onSelectStop,
}: {
  language: Language;
  route: RouteDefinition;
  currentStopIndex: number;
  nextStopIndex: number;
  pickupStop: string | null;
  dropoffStop: string | null;
  selectedStop: string | null;
  focusRequest: LeafletFocusRequest | null;
  onSelectStop: (stop: string) => void;
}): React.ReactElement {
  const t = TRANSLATIONS[language];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<LeafletController | null>(null);
  const [tileMode, setTileMode] = useState<'osm' | 'satellite'>('osm');
  const [mapReady, setMapReady] = useState(false);

  // Client-only mount: leaflet needs a real DOM with dimensions. The ref is
  // re-checked after the async import in case the view unmounted mid-load.
  useEffect(() => {
    let disposed = false;
    let controller: LeafletController | null = null;
    (async () => {
      if (!containerRef.current) return;
      const built = await buildLeafletMap(containerRef.current);
      if (disposed || !containerRef.current) {
        built.destroy();
        return;
      }
      controller = built;
      controllerRef.current = controller;
      setMapReady(true);
    })();
    return () => {
      disposed = true;
      controller?.destroy();
      controllerRef.current = null;
    };
  }, []);

  // Route + simulation state updates: redraw layers when props change.
  useEffect(() => {
    if (!mapReady) return;
    controllerRef.current?.render({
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
    });
  }, [mapReady, route, currentStopIndex, nextStopIndex, pickupStop, dropoffStop, selectedStop, focusRequest, language, tileMode, onSelectStop]);

  const nextStopName = route.stops[nextStopIndex];

  return (
    <div className="space-y-2" data-testid="leaflet-map-view">
      {/* Map canvas: explicit height, fully interactive (drag + zoom) */}
      <div
        ref={containerRef}
        className="nl-leaflet-map rounded-xl border overflow-hidden z-0"
        style={{ height: MAP_HEIGHT }}
        role="application"
        aria-label={`${t.campusMapTitle}: ${route.name[language]}`}
      />

      {/* Tile source toggle (OSM streets / Esri satellite) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Map tile source" className="flex items-center p-0.5 rounded-lg border border-[#CED4DA] bg-white">
          <button
            type="button"
            onClick={() => setTileMode('osm')}
            aria-pressed={tileMode === 'osm'}
            data-testid="tile-toggle-osm"
            className={`min-h-[30px] px-2.5 py-1 rounded-md text-[10px] font-extrabold flex items-center gap-1 cursor-pointer ${
              tileMode === 'osm' ? 'bg-[#212529] text-white' : 'text-[#495057]'
            }`}
          >
            <MapIcon className="w-3 h-3" aria-hidden="true" />
            <span>OSM</span>
          </button>
          <button
            type="button"
            onClick={() => setTileMode('satellite')}
            aria-pressed={tileMode === 'satellite'}
            data-testid="tile-toggle-satellite"
            className={`min-h-[30px] px-2.5 py-1 rounded-md text-[10px] font-extrabold flex items-center gap-1 cursor-pointer ${
              tileMode === 'satellite' ? 'bg-[#212529] text-white' : 'text-[#495057]'
            }`}
          >
            <Layers className="w-3 h-3" aria-hidden="true" />
            <span>Esri Satellite</span>
          </button>
        </div>
        {/* Overlay honesty note (schedule-based, not GPS) */}
        <p
          data-testid="map-overlay-note"
          className="text-[9px] font-bold max-w-[60%] text-right opacity-80"
        >
          ⏱ {t.schematicOverlayNote} · 💡 {t.schematicNextStopLabel}: {nextStopName}
        </p>
      </div>
    </div>
  );
}
