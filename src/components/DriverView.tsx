import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  CloudRain,
  Pause,
  Play,
  Repeat,
  Sun,
  Users,
  ThermometerSnowflake,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { TRANSLATIONS } from '../data/translations';
import type {
  BayRequestMarker,
  BusCondition,
  BusState,
  CrowdLevel,
  DriverOkuAlert,
  Language,
  OkuIssueType,
  RouteDefinition,
  RouteId,
  StopManifestEntry,
  VisitorPass,
  WeatherStatus,
} from '../types/shuttle';
import { getCrowdMetrics, verifyVisitorPass } from '../utils/shuttleLogic';
import { GaugeTileIcon, TimetableTileIcon } from './UnimasIcons';

interface DriverViewProps {
  language: Language;
  highContrast: boolean;
  activeRouteId: RouteId;
  onSelectRoute: (routeId: RouteId) => void;
  busStates: Record<RouteId, BusState>;
  manifests: Record<RouteId, Record<string, StopManifestEntry>>;
  weather: WeatherStatus;
  onAdvanceStop: (routeId: RouteId) => void;
  onUpdateCrowd: (routeId: RouteId, crowd: CrowdLevel) => void;
  onUpdateCondition: (routeId: RouteId, condition: BusCondition) => void;
  onUpdateWeather: (weather: WeatherStatus) => void;
  onTriggerArrivalAlert: (routeId: RouteId) => void;
  issuedPasses: VisitorPass[];
  activeOkuAlerts: DriverOkuAlert[];
  onAcknowledgeOkuAlert: (flag: OkuIssueType) => void;
  waitingBayMarker: BayRequestMarker | null;
  stopRequestedMarker: BayRequestMarker | null;
  routes: Record<RouteId, RouteDefinition>;
}

export const DriverView: React.FC<DriverViewProps> = ({
  language,
  highContrast,
  activeRouteId,
  onSelectRoute,
  busStates,
  manifests,
  weather,
  onAdvanceStop,
  onUpdateCrowd,
  onUpdateCondition,
  onUpdateWeather,
  onTriggerArrivalAlert,
  issuedPasses,
  activeOkuAlerts,
  onAcknowledgeOkuAlert,
  waitingBayMarker,
  stopRequestedMarker,
  routes,
}) => {
  const ROUTES = routes;
  const t = TRANSLATIONS[language];
  const activeRoute = ROUTES[activeRouteId];
  const bus = busStates[activeRouteId];
  const currentStopName = activeRoute.stops[bus.currentStopIndex];
  const routeManifest = manifests[activeRouteId];
  const crowdStats = getCrowdMetrics(bus.crowd);

  const [verifyInput, setVerifyInput] = useState(issuedPasses[0]?.id ?? '');
  const [verifyResult, setVerifyResult] = useState<{ checked: boolean; valid: boolean; id: string } | null>(
    null,
  );
  const [simulating, setSimulating] = useState(false);

  // Simulate Loop: auto-advance the bus one stop every 4 seconds around the
  // active route. Stops when the route changes or the view unmounts.
  useEffect(() => {
    if (!simulating) return;
    const interval = window.setInterval(() => onAdvanceStop(activeRouteId), 4000);
    return () => window.clearInterval(interval);
  }, [simulating, activeRouteId, onAdvanceStop]);

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const res = verifyVisitorPass(verifyInput, issuedPasses, Date.now());
    setVerifyResult({ checked: true, valid: res.valid, id: verifyInput.trim().toUpperCase() });
  };

  return (
    <div className="space-y-5">
      {/* Driver Top Control Strip */}
      <section
        aria-label={`${t.driverTitle}: ${activeRoute.name[language]}, ${t.currentStop} ${currentStopName}`}
        className={`rounded-2xl border overflow-hidden ${
          highContrast
            ? 'bg-black border-[#FFE033] text-[#FFE033]'
            : 'bg-white border-[#E9ECEF] text-[#212529] shadow-sm'
        }`}
      >
        <div
          className={`px-5 py-4 flex flex-wrap items-center justify-between gap-3 ${
            highContrast ? 'bg-[#FFE033] text-black' : 'bg-[#212529] text-white'
          }`}
        >
          <div className="flex items-center gap-3">
            <TimetableTileIcon className="w-11 h-11 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-extrabold leading-tight">{t.driverTitle}</h2>
              <p className="text-xs opacity-85">
                {activeRoute.name[language]} · {t.currentStop}:{' '}
                <strong className="font-bold">{currentStopName}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['route1', 'route2'] as RouteId[]).map((rId) => {
              const selected = activeRouteId === rId;
              return (
                <button
                  key={rId}
                  type="button"
                  onClick={() => onSelectRoute(rId)}
                  aria-pressed={selected}
                  aria-label={`Switch driver console to ${rId === 'route1' ? t.route1BusLabel : t.route2BusLabel}`}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold border cursor-pointer transition-colors ${
                    selected
                      ? `nl-active-ring ${
                          highContrast
                            ? 'bg-black text-[#FFE033] border border-[#FFE033]'
                            : rId === 'route1'
                              ? 'bg-[#F4C430] text-[#212529] border border-[#E0B020]'
                              : 'bg-[#3B5BDB] text-white border border-[#3B5BDB]'
                        }`
                      : highContrast
                        ? 'bg-black text-[#FFE033] border border-[#FFE033]/50'
                        : 'bg-[#343A40] text-white border border-[#495057] hover:bg-[#495057]'
                  }`}
                >
                  {rId === 'route1' ? t.route1BusLabel : t.route2BusLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onAdvanceStop(activeRouteId)}
            aria-label={`${t.driverAdvanceBtn} from ${currentStopName}`}
            className={`flex-1 min-w-[220px] min-h-[48px] px-5 py-3 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              highContrast
                ? 'bg-[#FFE033] text-black'
                : 'bg-[#3B5BDB] text-white hover:bg-[#364FC7]'
            }`}
          >
            <span>{t.driverAdvanceBtn}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setSimulating((prev) => !prev)}
            aria-pressed={simulating}
            aria-label={`${simulating ? t.driverSimulatePlaying : t.driverSimulateLoop}: ${activeRoute.name[language]}`}
            data-testid="simulate-loop-btn"
            className={`min-h-[48px] px-5 py-3 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              simulating
                ? highContrast
                  ? 'bg-[#FFE033] text-black'
                  : 'bg-[#74B816] text-white'
                : highContrast
                  ? 'bg-[#121212] text-[#FFE033] border border-[#FFE033]'
                  : 'bg-[#212529] text-white hover:bg-[#343A40]'
            }`}
          >
            {simulating ? (
              <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{simulating ? t.driverSimulatePlaying : t.driverSimulateLoop}</span>
            <Repeat className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onTriggerArrivalAlert(activeRouteId)}
            aria-label={`${t.driverTriggerAlertBtn} at ${currentStopName}`}
            className={`min-h-[48px] px-5 py-3 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              highContrast
                ? 'bg-[#121212] text-[#FFE033] border border-[#FFE033]'
                : 'bg-[#E03131] text-white hover:bg-[#C92A2A]'
            }`}
          >
            <BellRing className="w-4 h-4" aria-hidden="true" />
            <span>{t.driverTriggerAlertBtn}</span>
          </button>
        </div>

        {simulating && (
          <p
            role="status"
            data-testid="simulate-loop-hint"
            className="px-5 pb-4 text-xs font-semibold opacity-80 flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {t.driverSimulateHint} ({bus.currentStopIndex + 1}/{activeRoute.stops.length})
          </p>
        )}
      </section>

      {activeOkuAlerts.length > 0 && (
        <section
          role="status"
          aria-live="polite"
          data-testid="driver-live-oku-banner"
          aria-label={t.driverLiveAlertsTitle}
          className="space-y-3"
        >
          {activeOkuAlerts.map((alert) => {
            const colorTheme = highContrast
              ? 'bg-[#FFE033] text-black border-[#FFE033]'
              : alert.id === 'ramp'
                ? 'bg-[#EDF2FF] text-[#1C3FAA] border-[#3B5BDB]'
                : alert.id === 'visual'
                  ? 'bg-[#FFF9DB] text-[#5C3C00] border-[#F4C430]'
                  : 'bg-[#FFF5F5] text-[#A61E1E] border-[#E03131]';

            const badgeBg = highContrast
              ? 'bg-black text-[#FFE033]'
              : alert.id === 'ramp'
                ? 'bg-[#3B5BDB] text-white'
                : alert.id === 'visual'
                  ? 'bg-[#F4C430] text-[#212529]'
                  : 'bg-[#E03131] text-white';

            return (
              <div
                key={alert.id}
                className={`rounded-2xl border-2 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm ${colorTheme}`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold shrink-0 ${badgeBg}`}>
                    {alert.issueTitle}
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-extrabold leading-tight">
                      {t.driverLiveAlertsTitle}
                    </p>
                    <p className="text-xs font-bold mt-0.5">{alert.detailMessage}</p>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid={`ack-oku-${alert.id}`}
                  disabled={alert.acknowledged}
                  onClick={() => onAcknowledgeOkuAlert(alert.id)}
                  aria-label={`${alert.acknowledged ? t.acknowledgedLabel : t.acknowledgeBtn}: ${alert.issueTitle}`}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                    alert.acknowledged
                      ? highContrast
                        ? 'bg-black text-[#FFE033] opacity-85 cursor-default'
                        : 'bg-[#74B816] text-white cursor-default'
                      : highContrast
                        ? 'bg-black text-[#FFE033] hover:opacity-90'
                        : 'bg-[#212529] text-white hover:bg-[#343A40]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{alert.acknowledged ? t.acknowledgedLabel : t.acknowledgeBtn}</span>
                </button>
              </div>
            );
          })}
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Live Stop Manifest */}
        <section
          aria-label={`${t.driverManifestTitle} for ${activeRoute.name[language]}`}
          className={`lg:col-span-7 rounded-2xl border overflow-hidden ${
            highContrast
              ? 'bg-black border-[#FFE033] text-[#FFE033]'
              : 'bg-white border-[#E9ECEF] text-[#212529] shadow-sm'
          }`}
        >
          <div
            className={`px-5 py-3.5 border-b flex items-center justify-between ${
              highContrast ? 'bg-[#121212] border-[#FFE033]' : 'bg-[#F8F9FA] border-[#E9ECEF]'
            }`}
          >
            <h3 className="font-display text-base font-extrabold">{t.driverManifestTitle}</h3>
            <span className="font-mono-tabular text-xs font-bold opacity-80">
              {bus.currentStopIndex + 1}/{activeRoute.stops.length}
            </span>
          </div>

          <ul className="divide-y divide-[#E9ECEF]">
            {activeRoute.stops.map((stop, idx) => {
              const entry = routeManifest[stop] ?? {
                boarding: 0,
                dropOff: 0,
                rampNeeded: false,
                visualAlert: false,
                acIssue: false,
              };
              const isCurrent = idx === bus.currentStopIndex;
              const isWaitingMatch = waitingBayMarker?.stopName === stop;
              const isStopRequested = stopRequestedMarker?.stopName === stop;

              return (
                <li
                  key={stop}
                  className={`px-4 py-3 flex flex-wrap items-center justify-between gap-2 ${
                    isStopRequested
                      ? highContrast
                        ? 'bg-[#FFE033] text-black'
                        : 'bg-[#FFF5F5]'
                      : isCurrent
                        ? highContrast
                          ? 'bg-[#FFE033] text-black'
                          : 'bg-[#FFF9DB]'
                        : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg font-mono-tabular text-xs font-extrabold flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? highContrast
                            ? 'bg-black text-[#FFE033]'
                            : 'bg-[#F4C430] text-[#212529]'
                          : highContrast
                            ? 'bg-[#121212] text-[#FFE033] border border-[#FFE033]/50'
                            : 'bg-[#E9ECEF] text-[#495057]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-bold truncate">{stop}</p>
                      {(isWaitingMatch || isStopRequested) && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isWaitingMatch && waitingBayMarker && (
                            <span
                              data-testid="driver-waiting-bay-badge"
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                                highContrast
                                  ? 'bg-black text-[#FFE033]'
                                  : 'bg-[#3B5BDB] text-white'
                              }`}
                            >
                              {t.newRiderWaitingPrefix} {waitingBayMarker.bayLabel}
                            </span>
                          )}
                          {isStopRequested && stopRequestedMarker && (
                            <span
                              data-testid="driver-stop-requested-badge"
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                                highContrast
                                  ? 'bg-black text-[#FFE033]'
                                  : 'bg-[#E03131] text-white'
                              }`}
                            >
                              {t.stopRequestedBadge} · {stopRequestedMarker.bayLabel}
                            </span>
                          )}
                        </div>
                      )}
                      {(entry.rampNeeded || entry.visualAlert || entry.acIssue) && (
                        <p className="text-xs font-semibold opacity-90">
                          {[
                            entry.rampNeeded ? t.rampNeededBadge : '',
                            entry.visualAlert ? t.chipVisual : '',
                            entry.acIssue ? t.chipAcIssue : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 font-mono-tabular text-xs font-bold shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-lg ${
                        (isCurrent || isStopRequested) && highContrast
                          ? 'bg-black text-[#FFE033]'
                          : highContrast
                            ? 'bg-[#121212] border border-[#FFE033]'
                            : 'bg-[#E7F5FF] text-[#1864AB]'
                      }`}
                    >
                      {t.boardingLabel}: {entry.boarding}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-lg ${
                        (isCurrent || isStopRequested) && highContrast
                          ? 'bg-black text-[#FFE033]'
                          : highContrast
                            ? 'bg-[#121212] border border-[#FFE033]'
                            : 'bg-[#F4FCE3] text-[#5C940D]'
                      }`}
                    >
                      {t.dropOffLabel}: {entry.dropOff}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Right Column: Crowd, Condition, Weather & Pass Verifier */}
        <div className="lg:col-span-5 space-y-5">
          {/* Operations Controls */}
          <section
            aria-label={`${t.crowdControlsTitle}, ${t.conditionControlsTitle}, and ${t.weatherControlsTitle} status card`}
            className={`rounded-2xl border overflow-hidden ${
              highContrast
                ? 'bg-black border-[#FFE033] text-[#FFE033]'
                : 'bg-white border-[#E9ECEF] text-[#212529] shadow-sm'
            }`}
          >
            <div
              className={`px-5 py-3.5 flex items-center gap-3 ${
                highContrast ? 'bg-[#FFE033] text-black' : 'bg-[#3B5BDB] text-white'
              }`}
            >
              <GaugeTileIcon className="w-10 h-10 shrink-0" />
              <div>
                <h3 className="font-display text-base font-extrabold">{t.crowdControlsTitle}</h3>
                <p className="text-xs opacity-90 font-mono-tabular">
                  {crowdStats.count}/{crowdStats.capacity} {t.ridersLabel}
                </p>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {/* Crowd Level */}
              <div>
                <p className="text-xs font-bold mb-2 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.crowdControlsTitle}</span>
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'moderate', 'full'] as CrowdLevel[]).map((lvl) => {
                    const active = bus.crowd === lvl;
                    const label = lvl === 'low' ? t.lowLabel : lvl === 'moderate' ? t.moderateLabel : t.fullLabel;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => onUpdateCrowd(activeRouteId, lvl)}
                        aria-pressed={active}
                        aria-label={`Set ${t.crowdControlsTitle} to ${label}`}
                        className={`min-h-[42px] px-2 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                          active
                            ? highContrast
                              ? 'bg-[#FFE033] text-black border-[#FFE033]'
                              : 'bg-[#212529] text-white border-[#212529]'
                            : highContrast
                              ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]/50'
                              : 'bg-[#F8F9FA] text-[#212529] border-[#DEE2E6] hover:bg-[#E9ECEF]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bus Condition */}
              <div>
                <p className="text-xs font-bold mb-2 flex items-center gap-1.5">
                  <ThermometerSnowflake className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.conditionControlsTitle}</span>
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      { id: 'ac_optimal', label: t.acOptimal },
                      { id: 'ac_weak', label: t.acWeak },
                      { id: 'backup_bus', label: t.backupBus },
                    ] as { id: BusCondition; label: string }[]
                  ).map((item) => {
                    const active = bus.condition === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onUpdateCondition(activeRouteId, item.id)}
                        aria-pressed={active}
                        aria-label={`Set ${t.conditionControlsTitle} to ${item.label}`}
                        className={`min-h-[42px] px-3 py-2 rounded-xl text-left text-xs font-bold border cursor-pointer ${
                          active
                            ? highContrast
                              ? 'bg-[#FFE033] text-black border-[#FFE033]'
                              : 'bg-[#6BC5D2] text-[#212529] border-[#3BC9DB]'
                            : highContrast
                              ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]/50'
                              : 'bg-[#F8F9FA] text-[#212529] border-[#DEE2E6] hover:bg-[#E9ECEF]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weather Sync */}
              <div>
                <p className="text-xs font-bold mb-2">{t.weatherControlsTitle}</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateWeather('clear')}
                    aria-pressed={weather === 'clear'}
                    aria-label={`Set ${t.weatherControlsTitle} to ${t.clearShort}`}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                      weather === 'clear'
                        ? highContrast
                          ? 'bg-[#FFE033] text-black border-[#FFE033]'
                          : 'bg-[#74B816] text-white border-[#74B816]'
                        : highContrast
                          ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]/50'
                          : 'bg-[#F8F9FA] text-[#212529] border-[#DEE2E6]'
                    }`}
                  >
                    <Sun className="w-4 h-4" aria-hidden="true" />
                    <span>{t.clearShort}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateWeather('rain')}
                    aria-pressed={weather === 'rain'}
                    aria-label={`Set ${t.weatherControlsTitle} to ${t.rainShort}`}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer ${
                      weather === 'rain'
                        ? highContrast
                          ? 'bg-[#FFE033] text-black border-[#FFE033]'
                          : 'bg-[#E03131] text-white border-[#E03131]'
                        : highContrast
                          ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]/50'
                          : 'bg-[#F8F9FA] text-[#212529] border-[#DEE2E6]'
                    }`}
                  >
                    <CloudRain className="w-4 h-4" aria-hidden="true" />
                    <span>{t.rainShort}</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Visitor Pass Verifier */}
          <section
            aria-label={t.verifierTitle}
            className={`rounded-2xl border p-5 space-y-3 ${
              highContrast
                ? 'bg-black border-[#FFE033] text-[#FFE033]'
                : 'bg-white border-[#E9ECEF] text-[#212529] shadow-sm'
            }`}
          >
            <h3 className="font-display text-base font-extrabold flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#74B816]" aria-hidden="true" />
              <span>{t.verifierTitle}</span>
            </h3>

            <form onSubmit={handleVerify} className="flex gap-2">
              <input
                type="text"
                aria-label={t.verifierTitle}
                value={verifyInput}
                onChange={(e) => setVerifyInput(e.target.value)}
                placeholder={t.verifierPlaceholder}
                className={`flex-1 min-h-[44px] px-3 py-2 rounded-xl border text-sm font-mono-tabular font-bold uppercase ${
                  highContrast
                    ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                    : 'bg-white text-[#212529] border-[#CED4DA]'
                }`}
              />
              <button
                type="submit"
                aria-label={t.verifierCheckBtn}
                className={`min-h-[44px] px-4 py-2 rounded-xl font-extrabold text-xs cursor-pointer ${
                  highContrast
                    ? 'bg-[#FFE033] text-black'
                    : 'bg-[#212529] text-white hover:bg-[#343A40]'
                }`}
              >
                {t.verifierCheckBtn}
              </button>
            </form>

            {issuedPasses.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {issuedPasses.slice(0, 3).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setVerifyInput(p.id)}
                    aria-label={`Select pass ID ${p.id} to verify`}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-mono-tabular font-bold border cursor-pointer ${
                      highContrast
                        ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                        : 'bg-[#F8F9FA] text-[#212529] border-[#DEE2E6] hover:bg-[#E9ECEF]'
                    }`}
                  >
                    {p.id}
                  </button>
                ))}
              </div>
            )}

            {verifyResult?.checked && (
              <div
                role="status"
                className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                  verifyResult.valid
                    ? highContrast
                      ? 'bg-[#FFE033] text-black'
                      : 'bg-[#EBFBEE] text-[#2B8A3E]'
                    : highContrast
                      ? 'bg-[#E03131] text-white'
                      : 'bg-[#FFF5F5] text-[#C92A2A]'
                }`}
              >
                {verifyResult.valid ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {verifyResult.id || '—'}: {verifyResult.valid ? t.verifierValid : t.verifierInvalid}
                </span>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
