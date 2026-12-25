import React, { useMemo, useState } from 'react';
import { Bus as BusIcon, ExternalLink, Map as MapIcon, Route } from 'lucide-react';
import { getStopCoords, getStopInfo } from '../data/shuttleData';
import { TRANSLATIONS } from '../data/translations';
import type { CampusPlace, Language, RouteDefinition, RouteId } from '../types/shuttle';

interface CampusRouteSchematicProps {
  language: Language;
  highContrast: boolean;
  activeRouteId: RouteId;
  route: RouteDefinition;
  currentStopIndex: number;
  pickupStop: string | null;
  dropoffStop: string | null;
  places: CampusPlace[];
}

/** Google My Maps embed: the real campus base layer under the overlay. */
const MY_MAPS_EMBED_SRC =
  'https://www.google.com/maps/d/embed?mid=1qS9FrZz4ivsGwYjYpn_AstRGxR4&ll=1.464943341542721,110.4256625034277&z=16&ehbc=2E312F';
const MY_MAPS_FULL_URL =
  'https://www.google.com/maps/d/viewer?mid=1qS9FrZz4ivsGwYjYpn_AstRGxR4&ll=1.464943341542721,110.4256625034277&z=16&ehbc=2E312F';

/**
 * Campus map card with two modes:
 * - Map View (default): the Google My Maps embed as a background layer with
 *   an interactive simulated bus/stop overlay on top. Overlay markers are
 *   projected from the exact WGS84 stop coordinates (STOP_COORDS) via a
 *   mercator-ish linear fit of the active route's bounding box, so the
 *   polyline follows the real geography; the overlay is clearly labelled as
 *   a schedule-based estimate — never read from the iframe.
 * - Schematic View: the clean SVG transit-style diagram (fallback, kept via
 *   a compact toggle).
 *
 * The "Bus Now" pill and stop labels use percentage coordinates clamped
 * inside the overlay bounds so they can never clip outside the card.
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
}) => {
  const t = TRANSLATIONS[language];
  const [viewMode, setViewMode] = useState<'map' | 'diagram'>('map');
  const [selectedStop, setSelectedStop] = useState<string | null>(null);

  const stopCount = route.stops.length;

  // Project real lat/lng into percentage overlay coordinates. Longitude is
  // scaled by cos(lat) so metres-per-percent stays roughly uniform, then the
  // route's bounding box is fit to the inset-safe card area. Terminal stops
  // share coordinates with their origins, so duplicate points get a small
  // deterministic angular offset to keep both markers visible/tappable.
  const INSET = 14; // percent margin on each axis
  const markerPos = useMemo(() => {
    const coords = route.stops.map((s) => getStopCoords(s)).filter(
      (c): c is { lat: number; lng: number } => c !== null,
    );
    if (coords.length === 0) {
      return route.stops.map(() => ({ x: 50, y: 50 }));
    }
    const K = Math.cos((Math.PI / 180) * 1.465); // ~cos(route latitude)
    const lngs = coords.map((c) => c.lng * K);
    const lats = coords.map((c) => c.lat);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const spanLng = Math.max(maxLng - minLng, 1e-6);
    const spanLat = Math.max(maxLat - minLat, 1e-6);

    const seen = new Map<string, number>();
    return route.stops.map((stop, i) => {
      const c = getStopCoords(stop);
      if (!c) return { x: 50, y: 50 };
      // Nudge duplicates (e.g. FAB / FAB (Return)) apart deterministically.
      const dup = seen.get(`${c.lat},${c.lng}`) ?? 0;
      seen.set(`${c.lat},${c.lng}`, dup + 1);
      const jitter = dup === 0 ? 0 : (dup % 2 === 1 ? 1 : -1) * Math.ceil(dup / 2) * 2.2;
      const px = ((c.lng * K - minLng) / spanLng) * (100 - 2 * INSET) + INSET + jitter;
      // SVG y grows downward: north (max lat) maps to the top.
      const py = ((maxLat - c.lat) / spanLat) * (100 - 2 * INSET) + INSET - jitter;
      return {
        x: Math.min(Math.max(px, INSET), 100 - INSET),
        y: Math.min(Math.max(py, INSET), 100 - INSET),
      };
    });
  }, [route.stops]);

  // Polyline through the projected stops, in route order (connected loop).
  const routePolyline = useMemo(
    () => markerPos.map((p) => `${p.x},${p.y}`).join(' '),
    [markerPos],
  );

  const isPickup = (stop: string) => stop === pickupStop;
  const isDropoff = (stop: string) => stop === dropoffStop;
  const sharedStop = pickupStop !== null && pickupStop === dropoffStop;

  const busIdx = Math.min(currentStopIndex, stopCount - 1);
  const busPos = markerPos[busIdx] ?? { x: 50, y: 50 };
  const nextStop = route.stops[(busIdx + 1) % stopCount];

  const selectedInfo = selectedStop ? getStopInfo(selectedStop) : null;
  const selectedPlaces = selectedInfo ? places.filter((p) => selectedInfo.placeIds.includes(p.id)) : [];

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
        <div
          className="relative rounded-xl border overflow-hidden"
          style={{ height: 320 }}
          data-testid="map-overlay-view"
        >
          {/* Background layer: real Google My Maps campus map */}
          <iframe
            title={`${t.campusMapTitle} — Google My Maps background`}
            src={MY_MAPS_EMBED_SRC}
            className="absolute inset-0 w-full h-full"
            style={{ border: 0 }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />

          {/* Interactive overlay: simulated schedule-based markers. Never
              derived from the iframe — positioned relative to the card. */}
          <div
            className="absolute inset-0"
            role="img"
            aria-label={`${t.schematicMapViewLabel}: ${route.name[language]}, ${t.currentStop}: ${route.stops[busIdx]}`}
          >
            {/* Estimated route line through the real projected stop
                coordinates — geographic shape, schedule-based overlay. */}
            <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <polyline
                points={routePolyline}
                fill="none"
                stroke={highContrast ? 'rgba(255,224,51,0.55)' : 'rgba(59,91,219,0.55)'}
                strokeWidth="0.8"
                strokeLinejoin="round"
                strokeLinecap="round"
                strokeDasharray="2.5 1.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            {/* Stop markers (clickable) */}
            {route.stops.map((stop, idx) => {
              const pos = markerPos[idx];
              const pickup = isPickup(stop);
              const dropoff = isDropoff(stop);
              const isBus = idx === busIdx;
              const isSelected = stop === selectedStop;

              const dotColor = isBus
                ? highContrast ? '#FFE033' : '#212529'
                : pickup && dropoff
                  ? '#F4C430'
                  : pickup
                    ? '#74B816'
                    : dropoff
                      ? '#E03131'
                      : highContrast ? '#FFE033' : '#FFFFFF';
              const ringColor =
                pickup ? '#74B816' : dropoff ? '#E03131' : highContrast ? '#FFE033' : '#212529';

              return (
                <button
                  key={stop}
                  type="button"
                  onClick={() => setSelectedStop(stop)}
                  data-testid={`map-stop-${idx}`}
                  aria-label={`${idx + 1}. ${stop}${pickup ? ` (${t.schematicLegendPickup})` : ''}${dropoff ? ` (${t.schematicLegendDropoff})` : ''}`}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group"
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                >
                  {/* Marker dot */}
                  <span
                    className="block rounded-full shadow-md"
                    style={{
                      width: isBus ? 18 : pickup || dropoff ? 15 : 11,
                      height: isBus ? 18 : pickup || dropoff ? 15 : 11,
                      backgroundColor: dotColor,
                      border: `${isBus || pickup || dropoff ? 3 : 2}px solid ${ringColor}`,
                    }}
                  />
                  {/* Marker symbol offset above/below the dot */}
                  {(pickup || dropoff) && (
                    <span
                      className={`text-[11px] font-extrabold leading-none ${
                        highContrast ? 'text-[#FFE033]' : 'text-[#212529]'
                      } ${pos.y < 50 ? 'order-first mb-0.5' : 'mt-0.5'}`}
                      aria-hidden="true"
                    >
                      {sharedStop && pickup && dropoff ? '▲■' : pickup ? '▲' : '■'}
                    </span>
                  )}
                  {/* Stop number + name tooltip on hover/focus, number always */}
                  <span
                    className={`mt-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold whitespace-nowrap shadow-sm ${
                      isBus
                        ? highContrast
                          ? 'bg-[#FFE033] text-black'
                          : 'bg-[#212529] text-white'
                        : highContrast
                          ? 'bg-black text-[#FFE033] border border-[#FFE033]/60'
                          : 'bg-white/95 text-[#212529]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                </button>
              );
            })}

            {/* Simulated "Bus Now" pill — anchored to the bus position and
                clamped so it can never clip outside the card. */}
            <div
              data-testid="map-bus-now-pill"
              className="absolute z-10 -translate-x-1/2 flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold whitespace-nowrap shadow-lg"
              style={{
                left: `${Math.min(Math.max(busPos.x, 14), 86)}%`,
                top: `${busPos.y < 50 ? Math.min(busPos.y + 7, 88) : Math.max(busPos.y - 13, 6)}%`,
                backgroundColor: highContrast ? '#FFE033' : '#212529',
                color: highContrast ? '#000' : '#FFFFFF',
              }}
              role="status"
              aria-label={`${t.schematicBusNowLabel}: ${route.stops[busIdx]} · ${t.schematicNextStopLabel}: ${nextStop}`}
            >
              <BusIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                {t.schematicBusNowLabel}: {route.stops[busIdx]}
              </span>
            </div>

            {/* Overlay honesty note pinned bottom-left, above the map */}
            <p
              data-testid="map-overlay-note"
              className={`absolute bottom-2 left-2 z-10 px-2 py-0.5 rounded-md text-[9px] font-bold max-w-[75%] ${
                highContrast
                  ? 'bg-black/85 text-[#FFE033]'
                  : 'bg-white/90 text-[#495057]'
              }`}
            >
              ⏱ {t.schematicOverlayNote}
            </p>
          </div>
        </div>
      ) : (
        /* Schematic View: the clean SVG transit diagram (original design) */
        <div
          role="img"
          aria-label={`${t.campusMapTitle}: ${route.name[language]}, ${stopCount} ${t.stepperTitle}`}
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

            {diagram.nodes.map((node, idx) => {
              const stop = route.stops[idx];
              const isBus = idx === busIdx;
              const pickup = isPickup(stop);
              const dropoff = isDropoff(stop);
              const isSelected = stop === selectedStop;

              const fill = isBus
                ? highContrast ? '#FFE033' : '#212529'
                : pickup && dropoff
                  ? '#F4C430'
                  : pickup
                    ? '#74B816'
                    : dropoff
                      ? '#E03131'
                      : highContrast ? '#121212' : '#FFFFFF';
              const ring =
                pickup || dropoff || isBus
                  ? highContrast ? '#FFE033' : pickup ? '#74B816' : dropoff ? '#E03131' : '#212529'
                  : highContrast ? '#FFE033' : '#495057';

              const shortLabel = stop
                .replace('Perhentian bas ', '')
                .replace('Perhentian Bas ', '')
                .replace('Perhentian ', '')
                .replace('Kolej ', '');
              const above = node.labelSide === 'top';
              // Labels sit fully inside the viewBox: PAD leaves 42px of head
              // room so long names (Water Tower, Pusat Info Terminal) never
              // clip the card border.
              const labelY = above ? Math.max(node.y - 20, 12) : Math.min(node.y + 22, diagram.H - 8);

              return (
                <g
                  key={stop}
                  onClick={() => setSelectedStop(stop)}
                  style={{ cursor: 'pointer' }}
                  data-testid={`schematic-stop-${idx}`}
                >
                  <rect
                    x={node.x - 28}
                    y={node.y - 28}
                    width={56}
                    height={56}
                    fill="transparent"
                    aria-hidden="true"
                  />
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={pickup || dropoff || isBus ? 11 : 8}
                    fill={fill}
                    stroke={ring}
                    strokeWidth={pickup || dropoff || isBus ? 4 : 2.5}
                  />
                  <text
                    x={node.x}
                    y={node.y + 3.5}
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="800"
                    fill={isBus && !highContrast ? '#FFFFFF' : highContrast ? '#000' : '#212529'}
                  >
                    {idx + 1}
                  </text>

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
                    <text
                      x={px + pillW / 2}
                      y={py}
                      dominantBaseline="central"
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="800"
                      fill={highContrast ? '#000' : '#FFFFFF'}
                    >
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
      <div
        className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] font-bold"
        data-testid="schematic-legend"
      >
        <span className={highContrast ? 'text-[#FFE033]' : 'text-[#74B816]'}>
          ▲ {t.schematicLegendPickup}
        </span>
        <span className={highContrast ? 'text-[#FFE033]' : 'text-[#E03131]'}>
          ■ {t.schematicLegendDropoff}
        </span>
        <span className={highContrast ? 'text-[#FFE033]' : 'text-[#212529]'}>
          <BusIcon className="inline w-3.5 h-3.5 -mt-0.5" aria-hidden="true" />{' '}
          {t.schematicLegendBus}
        </span>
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
