import React, { useMemo, useState } from 'react';
import { ExternalLink, Bus as BusIcon } from 'lucide-react';
import { getStopInfo } from '../data/shuttleData';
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

/**
 * Clean SVG transit-style schematic of the active campus loop. No satellite
 * imagery: a stylised double-line route with numbered, clickable stop nodes.
 * Positions are computed once per route so the diagram is stable and cheap.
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
  const [selectedStop, setSelectedStop] = useState<string | null>(null);

  const stopCount = route.stops.length;

  // Layout: stops spaced evenly around a rounded rectangle loop. Stops are
  // positioned on the perimeter in order so the loop reads like a transit map.
  const positions = useMemo(() => {
    const W = 560;
    const H = 320;
    const PAD = 42;
    const nodes: { x: number; y: number; labelSide: 'top' | 'bottom' | 'left' | 'right' }[] = [];
    const cols = Math.ceil((W - PAD * 2) / 88) || 1; // top/bottom row capacity
    const perRow = Math.min(cols, Math.max(4, Math.ceil(stopCount / 4) * 2));
    const topCount = Math.ceil(stopCount / 2);
    const bottomCount = stopCount - topCount;

    for (let i = 0; i < stopCount; i++) {
      const isTop = i < topCount;
      const rowIdx = isTop ? i : i - topCount;
      const rowLen = isTop ? topCount : bottomCount;
      const step = (W - PAD * 2) / Math.max(1, rowLen - 1 || 1);
      const x = rowLen === 1 ? W / 2 : PAD + rowIdx * step;
      const y = isTop ? PAD : H - PAD;
      nodes.push({ x, y, labelSide: isTop ? 'top' : 'bottom' });
    }
    return { W, H, nodes };
  }, [stopCount]);

  const routePoints = positions.nodes.map((n) => `${n.x},${n.y}`).join(' ');
  const accent = route.accentHex;

  const isPickup = (stop: string) => stop === pickupStop;
  const isDropoff = (stop: string) => stop === dropoffStop;
  const sharedStop = pickupStop !== null && pickupStop === dropoffStop;

  const busNode = positions.nodes[Math.min(currentStopIndex, stopCount - 1)] ?? positions.nodes[0];

  const selectedInfo = selectedStop ? getStopInfo(selectedStop) : null;
  const selectedPlaces = selectedInfo
    ? places.filter((p) => selectedInfo.placeIds.includes(p.id))
    : [];

  const lastUpdated = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const labelClass = highContrast ? 'fill-[#FFE033]' : 'fill-[#495057]';

  return (
    <div className="p-3 space-y-3" data-testid="campus-route-schematic">
      {/* Honesty badge + timestamp header */}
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
        <a
          href="https://www.google.com/maps/d/viewer?mid=1qS9FrZz4ivsGwYjYpn_AstRGxR4&ehbc=2E312F"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="schematic-open-mymaps-link"
          className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold border underline-offset-2 transition-colors ${
            highContrast
              ? 'bg-[#121212] text-[#FFE033] border-[#FFE033] hover:bg-[#1F1F1F]'
              : 'bg-white text-[#3B5BDB] border-[#BAC8FF] hover:bg-[#EDF2FF]'
          }`}
        >
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.schematicOpenMyMaps}</span>
        </a>
      </div>

      {/* SVG schematic */}
      <div
        role="img"
        aria-label={`${t.campusMapTitle}: ${route.name[language]}, ${stopCount} ${t.stepperTitle}`}
        className={`rounded-xl border overflow-hidden ${
          highContrast ? 'bg-black border-[#FFE033]' : 'bg-white border-[#E9ECEF]'
        }`}
      >
        <svg viewBox={`0 0 ${positions.W} ${positions.H}`} className="w-full h-auto block">
          {/* Transit-style route ribbon: outline + accent fill */}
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
            stroke={highContrast ? '#FFE033' : accent}
            strokeWidth="6"
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={activeRouteId === 'route2' ? '16 10' : undefined}
          />

          {positions.nodes.map((node, idx) => {
            const stop = route.stops[idx];
            const isBus = idx === currentStopIndex;
            const pickup = isPickup(stop);
            const dropoff = isDropoff(stop);
            const isSelected = stop === selectedStop;

            // Node fill priority: bus > shared pickup/dropoff > pickup > dropoff.
            const fill = isBus
              ? highContrast
                ? '#FFE033'
                : '#212529'
              : pickup && dropoff
                ? '#F4C430'
                : pickup
                  ? '#74B816'
                  : dropoff
                    ? '#E03131'
                    : highContrast
                      ? '#121212'
                      : '#FFFFFF';
            const ring = pickup || dropoff || isBus
              ? highContrast
                ? '#FFE033'
                : pickup
                  ? '#74B816'
                  : dropoff
                    ? '#E03131'
                    : '#212529'
              : highContrast
                ? '#FFE033'
                : '#495057';

            const shortLabel = stop
              .replace('Perhentian bas ', '')
              .replace('Perhentian Bas ', '')
              .replace('Perhentian ', '')
              .replace('Kolej ', '');
            const above = node.labelSide === 'top';
            const labelY = above ? node.y - 34 : node.y + 20;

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
                {/* Stop number token */}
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

                {/* Markers: ▲ pickup, ■ dropoff, offset when both share a stop */}
                {pickup && dropoff && (
                  <text x={node.x - 20} y={node.y - 8} fontSize="13" fontWeight="800" aria-hidden="true">
                    ▲
                  </text>
                )}
                {pickup && dropoff && (
                  <text x={node.x + 12} y={node.y - 8} fontSize="13" fontWeight="800" aria-hidden="true">
                    ■
                  </text>
                )}
                {pickup && !dropoff && (
                  <text
                    x={node.x - 6.5}
                    y={above ? node.y - 16 : node.y + 26}
                    fontSize="13"
                    fontWeight="800"
                    aria-hidden="true"
                  >
                    ▲
                  </text>
                )}
                {dropoff && !pickup && (
                  <text
                    x={node.x - 6.5}
                    y={above ? node.y - 16 : node.y + 26}
                    fontSize="13"
                    fontWeight="800"
                    aria-hidden="true"
                  >
                    ■
                  </text>
                )}

                {/* Stop label */}
                <text
                  x={node.x}
                  y={labelY}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  className={labelClass}
                >
                  {shortLabel.length > 16 ? `${shortLabel.slice(0, 15)}…` : shortLabel}
                </text>

                {isSelected && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r="16"
                    fill="none"
                    stroke={highContrast ? '#FFE033' : '#3B5BDB'}
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                )}
              </g>
            );
          })}

          {/* Simulated "Bus Now" marker with badge label */}
          <g data-testid="schematic-bus-marker">
            <rect
              x={Math.min(Math.max(busNode.x - 26, 4), positions.W - 56)}
              y={busNode.y + 30 > positions.H - 6 ? busNode.y - 52 : busNode.y + 30}
              width="52"
              height="18"
              rx="9"
              fill={highContrast ? '#FFE033' : '#212529'}
            />
            <text
              x={Math.min(Math.max(busNode.x - 26, 4), positions.W - 56) + 26}
              y={
                busNode.y + 30 > positions.H - 6 ? busNode.y - 52 : busNode.y + 30
              }
              dominantBaseline="central"
              textAnchor="middle"
              fontSize="9"
              fontWeight="800"
              fill={highContrast ? '#000' : '#FFFFFF'}
            >
              🚌 {t.schematicBusNowLabel}
            </text>
          </g>
        </svg>
      </div>

      {/* Legend */}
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

      {/* Compact bay card for the selected stop */}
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
