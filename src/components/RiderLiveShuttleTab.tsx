import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudRain,
  MapPin,
  Send,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import { TRANSLATIONS } from '../data/translations';
import type {
  BusState,
  CampusPlace,
  DayType,
  DriverOkuAlert,
  Language,
  OkuIssueType,
  RiderRole,
  RouteDefinition,
  RouteId,
  StopCategory,
  WeatherStatus,
} from '../types/shuttle';
import {
  buildSmartFallbackReply,
  calculateEtaMinutes,
  getCrowdMetrics,
  getNextDepartureSlot,
  isGibberishQuestion,
} from '../utils/shuttleLogic';
import { findLandmark, snapToNearestStop } from '../data/shuttleData';
import {
  CalendarTileIcon,
  GaugeTileIcon,
  NgabasLokPinTile,
  TimetableTileIcon,
} from './UnimasIcons';
import { CampusRouteSchematic } from './CampusRouteSchematic';
import type { LeafletFocusRequest } from './leafletMap';

interface RiderLiveShuttleTabProps {
  language: Language;
  highContrast: boolean;
  riderRole: RiderRole;
  onRiderRoleChange: (role: RiderRole) => void;
  activeRouteId: RouteId;
  onSelectRoute: (routeId: RouteId) => void;
  dayType: DayType;
  onDayTypeChange: (day: DayType) => void;
  busStates: Record<RouteId, BusState>;
  weather: WeatherStatus;
  pickupPlaceId: string;
  pickupBay: string;
  onPickupChange: (placeId: string, bay: string) => void;
  dropoffPlaceId: string;
  dropoffBay: string;
  onDropoffChange: (placeId: string, bay: string) => void;
  waitingArmed: boolean;
  onToggleWaiting: () => void;
  dropoffAlarmArmed: boolean;
  onToggleDropoffAlarm: () => void;
  onTestAlarmNow: () => void;
  okuFlags: Record<OkuIssueType, boolean>;
  activeOkuAlerts: DriverOkuAlert[];
  onToggleOkuFlag: (flag: OkuIssueType) => void;
  onSpeakStatus: (text: string) => void;
  routes: Record<RouteId, RouteDefinition>;
  places: CampusPlace[];
}

export const RiderLiveShuttleTab: React.FC<RiderLiveShuttleTabProps> = ({
  language,
  highContrast,
  riderRole,
  onRiderRoleChange,
  activeRouteId,
  onSelectRoute,
  dayType,
  onDayTypeChange,
  busStates,
  weather,
  pickupPlaceId,
  pickupBay,
  onPickupChange,
  dropoffPlaceId,
  dropoffBay,
  onDropoffChange,
  waitingArmed,
  onToggleWaiting,
  dropoffAlarmArmed,
  onToggleDropoffAlarm,
  onTestAlarmNow,
  okuFlags,
  activeOkuAlerts,
  onToggleOkuFlag,
  onSpeakStatus,
  routes,
  places,
}) => {
  const ROUTES = routes;
  const CAMPUS_PLACES = places;
  const t = TRANSLATIONS[language];
  const activeRoute = ROUTES[activeRouteId];
  const bus = busStates[activeRouteId];
  const currentStopName = activeRoute.stops[bus.currentStopIndex];

  const pickupPlace = CAMPUS_PLACES.find((p) => p.id === pickupPlaceId) ?? CAMPUS_PLACES[0];
  const dropoffPlace = CAMPUS_PLACES.find((p) => p.id === dropoffPlaceId) ?? CAMPUS_PLACES[8];

  const pickupMappedStop = pickupPlace.mappedStops[activeRouteId];
  const dropoffMappedStop = dropoffPlace.mappedStops[activeRouteId];

  // Nearest-stop snapping: when a selected college/faculty has a known
  // landmark coordinate, snap it to the closest stop of the active route's
  // stop-to-stop progress list and surface the distance.
  const pickupSnap = useMemo(() => {
    const landmark = findLandmark(pickupPlace.id);
    return landmark ? snapToNearestStop(landmark, activeRouteId, landmark.note) : null;
  }, [pickupPlace.id, activeRouteId]);
  const dropoffSnap = useMemo(() => {
    const landmark = findLandmark(dropoffPlace.id);
    return landmark ? snapToNearestStop(landmark, activeRouteId, landmark.note) : null;
  }, [dropoffPlace.id, activeRouteId]);

  const formatSnapDistance = (metres: number) =>
    metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${Math.round(metres)} m`;

  // "Use this stop" applies the nearest snapped stop when it differs from the
  // current mapping, and focuses the stop on the Leaflet map.
  const findPlaceForStop = (stopName: string): CampusPlace | null =>
    CAMPUS_PLACES.find((p) => p.mappedStops[activeRouteId] === stopName) ?? null;

  const handleUseSnapStop = (target: 'origin' | 'dest', stopName: string) => {
    const currentMapped = target === 'origin' ? pickupMappedStop : dropoffMappedStop;
    if (stopName !== currentMapped) {
      const place = findPlaceForStop(stopName);
      if (place) {
        if (target === 'origin') {
          setOriginCat(place.category);
          onPickupChange(place.id, place.bays[0]);
        } else {
          setDestCat(place.category);
          onDropoffChange(place.id, place.bays[0]);
        }
      }
    }
    setFocusedStopRequest((prev) => ({
      stop: stopName,
      seq: (prev?.seq ?? 0) + 1,
    }));
  };

  const pickupStopIndex = Math.max(0, activeRoute.stops.indexOf(pickupMappedStop));
  const etaMinutes = calculateEtaMinutes(
    bus.currentStopIndex,
    pickupStopIndex,
    activeRoute.stops.length,
    weather,
  );
  const crowdMetrics = getCrowdMetrics(bus.crowd);
  const schedule = activeRoute.timetables[dayType];
  const now = new Date();
  const nextDeparture = getNextDepartureSlot(schedule, now.getHours() * 60 + now.getMinutes());

  const [originCat, setOriginCat] = useState<StopCategory>(pickupPlace.category);
  const [destCat, setDestCat] = useState<StopCategory>(dropoffPlace.category);
  const [focusedStopRequest, setFocusedStopRequest] = useState<LeafletFocusRequest | null>(null);

  useEffect(() => {
    setFocusedStopRequest(null);
  }, [activeRouteId]);

  // Compact Smart Shuttle AI Strip state
  const [aiExpanded, setAiExpanded] = useState(true);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiReply, setAiReply] = useState<string>('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiModel, setAiModel] = useState<'flash' | 'heavy' | 'fallback' | 'weak' | 'guard' | null>(null);

  // Client-side budget so slow mobile data degrades to a warm local reply
  // instead of leaving the helper strip stuck on "...".
  const AI_CLIENT_TIMEOUT_MS = 8_000;

  const conditionText =
    bus.condition === 'ac_optimal'
      ? t.acOptimal
      : bus.condition === 'ac_weak'
        ? t.acWeak
        : t.backupBus;

  const crowdText =
    bus.crowd === 'low'
      ? t.crowdLow
      : bus.crowd === 'moderate'
        ? t.crowdModerate
        : t.crowdFull;

  const askShuttleAi = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean) return;
    setAiLoading(true);
    setAiQuestion(clean);

    // Gibberish/off-topic guard runs BEFORE any network call or fallback
    // template: nonsense input gets the honest redirect + prompt chips
    // without a round trip or a canned shuttle answer.
    if (isGibberishQuestion(clean)) {
      setAiModel('guard');
      setAiReply(t.aiRedirectReply);
      setAiLoading(false);
      return;
    }

    const context = {
      routeLabel: activeRoute.name[language],
      currentStop: currentStopName,
      pickupPlace: `${pickupPlace.name} (${pickupBay})`,
      dropoffPlace: `${dropoffPlace.name} (${dropoffBay})`,
      etaMinutes,
      crowdCount: crowdMetrics.count,
      weather,
      condition: conditionText,
      nextDeparture,
    };

    // Timeout, offline device, or server failure falls back to the local
    // smart reply. Only a true timeout or offline device shows the weak-
    // signal badge; other errors answer quietly so normal Wi-Fi never looks
    // like offline mode. Gibberish input redirects locally as well, so the
    // guard works even against an older server without one.
    const respondWithFallback = (weakSignal: boolean) => {
      if (isGibberishQuestion(clean)) {
        setAiModel('guard');
        setAiReply(t.aiRedirectReply);
        return;
      }
      setAiModel(weakSignal ? 'weak' : 'fallback');
      setAiReply(
        weakSignal
          ? `${t.aiOfflineReply}\n\n${buildSmartFallbackReply(clean, context, language)}`
          : buildSmartFallbackReply(clean, context, language),
      );
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_CLIENT_TIMEOUT_MS);

    try {
      const res = await fetch('/api/shuttle-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          language,
          context,
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { answer?: string; model?: string; guarded?: boolean };
      if (data.answer) {
        setAiModel(data.guarded || data.model === 'guard' ? 'guard' : data.model?.includes('heavy') ? 'heavy' : 'flash');
        setAiReply(data.answer);
        onSpeakStatus(data.answer);
      } else {
        respondWithFallback(false);
      }
    } catch (err) {
      const timedOut = err instanceof Error && err.name === 'AbortError';
      const deviceOffline =
        typeof navigator !== 'undefined' && !navigator.onLine;
      respondWithFallback(timedOut || deviceOffline);
    } finally {
      clearTimeout(timer);
      setAiLoading(false);
    }
  };

  const handleCategoryChange = (
    target: 'origin' | 'dest',
    category: StopCategory,
  ) => {
    const firstPlace = CAMPUS_PLACES.find((p) => p.category === category);
    if (!firstPlace) return;
    if (target === 'origin') {
      setOriginCat(category);
      onPickupChange(firstPlace.id, firstPlace.bays[0]);
    } else {
      setDestCat(category);
      onDropoffChange(firstPlace.id, firstPlace.bays[0]);
    }
  };

  return (
    <div className="space-y-5">
      {/* Rider Role Switcher */}
      <div
        role="group"
        aria-label="Rider role"
        className={`p-1.5 rounded-2xl border grid grid-cols-1 sm:grid-cols-2 gap-1.5 ${
          highContrast
            ? 'bg-[#121212] border-[#FFE033]'
            : 'bg-white border-[#E9ECEF] shadow-xs'
        }`}
      >
        <button
          type="button"
          onClick={() => onRiderRoleChange('student')}
          aria-pressed={riderRole === 'student'}
          aria-label={`Select rider role: ${t.roleStudent}`}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            riderRole === 'student'
              ? highContrast
                ? 'bg-[#FFE033] text-black'
                : 'bg-[#212529] text-white'
              : highContrast
                ? 'text-[#FFE033]'
                : 'text-[#495057] hover:bg-[#F8F9FA]'
          }`}
        >
          <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{t.roleStudent}</span>
        </button>

        <button
          type="button"
          onClick={() => onRiderRoleChange('visitor')}
          aria-pressed={riderRole === 'visitor'}
          aria-label={`Select rider role: ${t.roleVisitor}`}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            riderRole === 'visitor'
              ? highContrast
                ? 'bg-[#FFE033] text-black'
                : 'bg-[#74B816] text-white'
              : highContrast
                ? 'text-[#FFE033]'
                : 'text-[#495057] hover:bg-[#F8F9FA]'
          }`}
        >
          <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{t.roleVisitor}</span>
        </button>
      </div>

      {/* Color-Blocked Live Route Status Hero Card */}
      <section
        aria-label={`Live route status card: ${activeRoute.name[language]}, ${t.etaLabel} ${etaMinutes} ${t.minsUnit}, ${t.currentStop} ${currentStopName}, ${crowdMetrics.count} of ${crowdMetrics.capacity} ${t.ridersLabel}`}
        className={`rounded-2xl border overflow-hidden ${
          highContrast
            ? 'bg-black border-[#FFE033] text-[#FFE033]'
            : 'bg-white border-[#E9ECEF] text-[#212529] shadow-sm'
        }`}
      >
        <div
          className={`px-5 py-4 flex flex-wrap items-center justify-between gap-4 ${
            highContrast
              ? 'bg-[#FFE033] text-black'
              : weather === 'rain'
                ? 'bg-[#E03131] text-white'
                : 'bg-[#3B5BDB] text-white'
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <GaugeTileIcon className="w-12 h-12 shrink-0 rounded-xl shadow-xs" />
            <div className="min-w-0">
              <p className="text-xs font-bold opacity-90 truncate">
                {activeRoute.name[language]}
              </p>
              <div className="flex flex-wrap items-baseline gap-2.5 mt-0.5">
                <span className="font-display text-2xl sm:text-3xl font-extrabold font-mono-tabular">
                  {etaMinutes} {t.minsUnit}
                </span>
                <span className="text-xs font-bold opacity-95">
                  {t.etaLabel} · {t.currentStop}: {currentStopName}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Clean UNIMAS Now Status Metrics Strip (Zero-pill unboxed metadata + crowd bar) */}
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
          <div>
            <p className="text-xs font-semibold opacity-70">{t.nextDeparture}</p>
            <p className="font-mono-tabular text-lg font-extrabold mt-0.5">{nextDeparture}</p>
            <p className="text-xs font-medium mt-0.5 flex items-center gap-1.5">
              {weather === 'rain' ? (
                <CloudRain className="w-3.5 h-3.5 text-[#E03131]" aria-hidden="true" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-[#F4C430]" aria-hidden="true" />
              )}
              <span className={weather === 'rain' && !highContrast ? 'text-[#E03131] font-bold' : ''}>
                {weather === 'rain' ? t.weatherRain : t.weatherClear}
              </span>
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold opacity-70">{t.conditionControlsTitle}</p>
            <p className="text-sm font-extrabold mt-0.5">{conditionText}</p>
            <p className="text-xs opacity-75 mt-0.5">
              {pickupPlace.name} → {dropoffPlace.name}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-bold mb-1.5">
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {crowdMetrics.count}/{crowdMetrics.capacity} {t.ridersLabel}
                </span>
              </span>
              <span className="font-mono-tabular">{crowdMetrics.percent}%</span>
            </div>
            <div
              className={`nl-crowd-track h-2.5 w-full rounded-full overflow-hidden ${
                highContrast ? 'bg-[#121212] border border-[#FFE033]' : 'bg-[#E9ECEF]'
              }`}
              role="progressbar"
              aria-label={`${t.crowdControlsTitle}: ${crowdMetrics.count}/${crowdMetrics.capacity}`}
              aria-valuenow={crowdMetrics.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${crowdMetrics.percent}%`,
                  backgroundColor: highContrast
                    ? '#FFE033'
                    : bus.crowd === 'full'
                      ? '#E03131'
                      : bus.crowd === 'moderate'
                        ? '#F4C430'
                        : '#74B816',
                }}
              />
            </div>
            <p className="text-xs font-semibold mt-1">{crowdText}</p>
          </div>
        </div>
      </section>

      {/* Main 2-Column Responsive Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Route Bus, Timetable, Stepper & Campus Map */}
        <div className="lg:col-span-7 space-y-5">
          {/* Route Selector & Timetable */}
          <section
            aria-label={`${t.mppLoopsTitle}: ${activeRoute.name[language]}`}
            className={`rounded-2xl border overflow-hidden ${
              highContrast
                ? 'bg-black border-[#FFE033] text-[#FFE033]'
                : 'bg-white border-[#E9ECEF] text-[#212529] shadow-sm'
            }`}
          >
            <div
              className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
                highContrast ? 'bg-[#121212] border-b border-[#FFE033]' : 'bg-[#F4C430] text-[#212529]'
              }`}
            >
              <div className="flex items-center gap-3">
                <NgabasLokPinTile className="w-10 h-10 shrink-0" />
                <div>
                  <h2 className="font-display text-base font-extrabold leading-tight">
                    {t.mppLoopsTitle}
                  </h2>
                  <p className="text-xs font-semibold opacity-90">{activeRoute.subtitle[language]}</p>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {/* Route 1 vs Route 2 Selector */}
              <div role="group" aria-label={t.mppLoopsTitle} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(['route1', 'route2'] as RouteId[]).map((rId) => {
                  const r = ROUTES[rId];
                  const active = activeRouteId === rId;
                  return (
                    <button
                      key={rId}
                      type="button"
                      onClick={() => onSelectRoute(rId)}
                      aria-pressed={active}
                      aria-label={`Select ${r.name[language]} route tab`}
                      className={`min-h-[48px] px-4 py-3 rounded-xl text-left border transition-colors cursor-pointer ${
                        active
                          ? `nl-active-ring ${
                              rId === 'route1' ? 'nl-route1' : 'nl-route2'
                            } ${highContrast ? '!bg-[#FFE033] !text-black !border-[#FFE033]' : ''}`
                          : highContrast
                            ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]/50'
                            : 'bg-[#F8F9FA] text-[#212529] border-[#DEE2E6] hover:bg-[#E9ECEF]'
                      }`}
                    >
                      <span className="block text-xs font-extrabold">{r.name[language]}</span>
                    </button>
                  );
                })}
              </div>

              {/* Day-Type Tabs (Mon-Thu | Fri | Sat-Sun) */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarTileIcon className="w-8 h-8 shrink-0" />
                  <span className="text-xs font-extrabold">{t.scheduleTitle}</span>
                </div>
                <div
                  role="group"
                  aria-label="Day type timetable"
                  className={`flex items-center p-1 rounded-xl border ${
                    highContrast
                      ? 'bg-[#121212] border-[#FFE033]'
                      : 'bg-[#F8F9FA] border-[#DEE2E6]'
                  }`}
                >
                  {(
                    [
                      { id: 'monThu', label: t.monThu },
                      { id: 'fri', label: t.fri },
                      { id: 'satSun', label: t.satSun },
                    ] as { id: DayType; label: string }[]
                  ).map((day) => {
                    const active = dayType === day.id;
                    return (
                      <button
                        key={day.id}
                        type="button"
                        onClick={() => onDayTypeChange(day.id)}
                        aria-pressed={active}
                        aria-label={`Select ${day.label} shuttle timetable`}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? highContrast
                              ? 'bg-[#FFE033] text-black'
                              : 'bg-[#6BC5D2] text-[#212529]'
                            : highContrast
                              ? 'text-[#FFE033]'
                              : 'text-[#495057] hover:text-[#212529]'
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Departure Times Grid */}
              <div className="flex flex-wrap gap-2">
                {schedule.map((time) => {
                  const isNext = time === nextDeparture;
                  return (
                    <span
                      key={time}
                      className={`px-3 py-1.5 rounded-lg font-mono-tabular text-xs font-bold border ${
                        isNext
                          ? `nl-active-ring ${
                              highContrast
                                ? 'bg-[#FFE033] text-black border-[#FFE033]'
                                : 'bg-[#F4C430] text-[#212529] border-[#E0B020]'
                            }`
                          : highContrast
                            ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]/40'
                            : 'bg-[#F8F9FA] text-[#495057] border-[#E9ECEF]'
                      }`}
                    >
                      {time}
                    </span>
                  );
                })}
              </div>

              {activeRoute.footnote && (
                <p className="text-xs opacity-75">{activeRoute.footnote[language]}</p>
              )}

              {/* Visual Stop-to-Stop Progress Stepper */}
              <div className="pt-3 border-t border-[#E9ECEF]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="font-display text-sm font-extrabold">
                    {t.stepperTitle}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                    <span className={highContrast ? 'text-[#FFE033]' : 'text-[#3B5BDB]'}>
                      ● {t.currentStop}
                    </span>
                    <span className={highContrast ? 'text-[#FFE033]' : 'text-[#74B816]'}>
                      ▲ {t.pickupStop}
                    </span>
                    <span className={highContrast ? 'text-[#FFE033]' : 'text-[#E03131]'}>
                      ■ {t.dropoffStop}
                    </span>
                  </div>
                </div>

                <ol
                  className="space-y-1.5"
                  data-testid="route-stepper"
                  aria-label={`${t.stepperTitle} for ${activeRoute.name[language]}`}
                >
                  {activeRoute.stops.map((stop, idx) => {
                    const isBusHere = idx === bus.currentStopIndex;
                    const isPickup = stop === pickupMappedStop;
                    const isDropoff = stop === dropoffMappedStop;

                    return (
                      <li
                        key={stop}
                        className={`rounded-xl border text-xs transition-colors ${
                          isBusHere
                            ? highContrast
                              ? 'bg-[#FFE033] text-black border-[#FFE033] font-extrabold'
                              : 'bg-[#EDF2FF] border-[#3B5BDB] text-[#1C3FAA] font-extrabold'
                            : isDropoff
                              ? highContrast
                                ? 'bg-[#121212] border-[#FFE033] font-bold'
                                : 'bg-[#FFF5F5] border-[#FFA8A8] font-bold'
                              : isPickup
                                ? highContrast
                                  ? 'bg-[#121212] border-[#FFE033] font-bold'
                                  : 'bg-[#F4FCE3] border-[#C0EB75] font-bold'
                                : highContrast
                                  ? 'bg-black border-[#FFE033]/30'
                                  : 'bg-[#F8F9FA] border-[#E9ECEF]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setFocusedStopRequest((prev) => ({
                              stop,
                              seq: (prev?.seq ?? 0) + 1,
                            }))
                          }
                          aria-pressed={focusedStopRequest?.stop === stop}
                          aria-label={`${idx + 1}. ${stop}`}
                          data-testid={`stepper-stop-${idx}`}
                          className="w-full px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer rounded-xl"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono-tabular w-5 text-center font-extrabold">
                              {idx + 1}
                            </span>
                            <span className="truncate">{stop}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] font-extrabold shrink-0">
                            {isBusHere && <span>● {t.currentStop}</span>}
                            {isPickup && <span>▲ {t.pickupStop}</span>}
                            {isDropoff && <span>■ {t.dropoffStop}</span>}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Nearest-stop snapping notice for the selected places.
                  When pick-up and drop-off snap to the SAME stop, one merged
                  line answers both — no repeated identical boxes. */}
              {(() => {
                const sameStop =
                  pickupSnap !== null &&
                  dropoffSnap !== null &&
                  pickupSnap.stopName === dropoffSnap.stopName;
                const snap = pickupSnap ?? dropoffSnap;
                if (!snap) return null;
                const note = pickupSnap?.note ?? dropoffSnap?.note;
                const noticeClass = `p-2.5 rounded-xl border flex flex-wrap items-center gap-x-2 gap-y-1.5 ${
                  highContrast
                    ? 'bg-[#121212] border-[#FFE033] text-[#FFE033]'
                    : 'bg-[#EDF2FF] border-[#BAC8FF] text-[#1C3FAA]'
                }`;
                const btnClass = `min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer ${
                  highContrast
                    ? 'bg-[#FFE033] text-black border-[#FFE033]'
                    : 'bg-[#3B5BDB] text-white border-[#3B5BDB] hover:bg-[#364FC7]'
                }`;

                if (sameStop) {
                  const snap2 = pickupSnap!;
                  return (
                    <div
                      data-testid="closest-stop-merged"
                      className={`pt-3 border-t border-[#E9ECEF] ${noticeClass}`}
                    >
                      <span aria-hidden="true">▲■</span>
                      <p className="text-xs font-semibold flex-1 min-w-[180px]">
                        <strong className="font-extrabold">{t.nearestBusStopLabel}:</strong>{' '}
                        {snap2.stopName} (~{formatSnapDistance(snap2.distanceMetres)}) —{' '}
                        {t.nearestStopForBoth} ({pickupPlace.name} · {dropoffPlace.name})
                        {note && (
                          <span className="block text-[10px] font-bold opacity-80">
                            ⚠ {t.closestStopOutlierNote}
                          </span>
                        )}
                      </p>
                      {findPlaceForStop(snap2.stopName) && (
                        <button
                          type="button"
                          onClick={() => handleUseSnapStop('origin', snap2.stopName)}
                          data-testid="use-stop-pickup-btn"
                          className={btnClass}
                        >
                          {t.useThisStopBtn}
                        </button>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    className="pt-3 border-t border-[#E9ECEF] space-y-2"
                    data-testid="closest-stop-notices"
                  >
                    {pickupSnap && (
                      <div data-testid="closest-stop-pickup" className={noticeClass}>
                        <span aria-hidden="true">▲</span>
                        <p className="text-xs font-semibold flex-1 min-w-[180px]">
                          <strong className="font-extrabold">{t.nearestBusStopLabel}:</strong>{' '}
                          {pickupSnap.stopName} (~{formatSnapDistance(pickupSnap.distanceMetres)})
                          {pickupSnap.note && (
                            <span className="block text-[10px] font-bold opacity-80">
                              ⚠ {t.closestStopOutlierNote}
                            </span>
                          )}
                        </p>
                        {findPlaceForStop(pickupSnap.stopName) && (
                          <button
                            type="button"
                            onClick={() => handleUseSnapStop('origin', pickupSnap.stopName)}
                            data-testid="use-stop-pickup-btn"
                            className={btnClass}
                          >
                            {t.useThisStopBtn}
                          </button>
                        )}
                      </div>
                    )}
                    {dropoffSnap && (
                      <div data-testid="closest-stop-dropoff" className={noticeClass}>
                        <span aria-hidden="true">■</span>
                        <p className="text-xs font-semibold flex-1 min-w-[180px]">
                          <strong className="font-extrabold">{t.nearestBusStopLabel}:</strong>{' '}
                          {dropoffSnap.stopName} (~{formatSnapDistance(dropoffSnap.distanceMetres)})
                          {dropoffSnap.note && (
                            <span className="block text-[10px] font-bold opacity-80">
                              ⚠ {t.closestStopOutlierNote}
                            </span>
                          )}
                        </p>
                        {findPlaceForStop(dropoffSnap.stopName) && (
                          <button
                            type="button"
                            onClick={() => handleUseSnapStop('dest', dropoffSnap.stopName)}
                            data-testid="use-stop-dropoff-btn"
                            className={btnClass}
                          >
                            {t.useThisStopBtn}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </section>

          {/* Campus Route & Stop Schematic (SVG transit-style, no satellite) */}
          <section
            aria-label={t.campusMapTitle}
            className={`rounded-2xl border overflow-hidden ${
              highContrast
                ? 'bg-black border-[#FFE033] text-[#FFE033]'
                : 'bg-white border-[#E9ECEF] text-[#212529] shadow-sm'
            }`}
          >
            <div
              className={`px-5 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
                highContrast ? 'bg-[#121212] border-[#FFE033]' : 'bg-[#6BC5D2] text-[#212529]'
              }`}
            >
              <h2 className="font-display text-sm font-extrabold">{t.campusMapTitle}</h2>
              <span className="text-xs font-bold">UNIMAS Kota Samarahan</span>
            </div>
            <CampusRouteSchematic
              language={language}
              highContrast={highContrast}
              activeRouteId={activeRouteId}
              route={activeRoute}
              currentStopIndex={bus.currentStopIndex}
              pickupStop={pickupMappedStop}
              dropoffStop={dropoffMappedStop}
              places={CAMPUS_PLACES}
              focusRequest={focusedStopRequest}
            />
          </section>
        </div>

        {/* Right Column: Pick-Up/Drop-Off Stop Request, OKU Chips & Smart Shuttle AI */}
        <div className="lg:col-span-5 space-y-5">
          {/* Pick-Up & Drop-Off Stop Request */}
          <section
            aria-label={t.stopRequestTitle}
            className={`rounded-2xl border overflow-hidden ${
              highContrast
                ? 'bg-black border-[#FFE033] text-[#FFE033]'
                : 'bg-white border-[#E9ECEF] text-[#212529] shadow-sm'
            }`}
          >
            <div
              className={`px-5 py-3.5 flex items-center gap-3 ${
                highContrast ? 'bg-[#FFE033] text-black' : 'bg-[#212529] text-white'
              }`}
            >
              <TimetableTileIcon className="w-10 h-10 shrink-0" />
              <h2 className="font-display text-base font-extrabold">{t.stopRequestTitle}</h2>
            </div>

            <div className="p-4 sm:p-5 space-y-5">
              {/* Origin (Pick-Up) Selector */}
              <div className="space-y-2.5">
                <label className="block text-xs font-extrabold">{t.originLabel}</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'college', label: t.catCollege },
                      { id: 'faculty', label: t.catFaculty },
                      { id: 'other', label: t.catOther },
                    ] as { id: StopCategory; label: string }[]
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategoryChange('origin', cat.id)}
                      aria-pressed={originCat === cat.id}
                      aria-label={`${t.originLabel} category: ${cat.label}`}
                      className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        originCat === cat.id
                          ? highContrast
                            ? 'bg-[#FFE033] text-black border-[#FFE033]'
                            : 'bg-[#3B5BDB] text-white border-[#3B5BDB]'
                          : highContrast
                            ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]/50'
                            : 'bg-[#F8F9FA] text-[#495057] border-[#DEE2E6]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    aria-label={`${t.originLabel} stop location selector`}
                    value={pickupPlace.id}
                    onChange={(e) => {
                      const next = CAMPUS_PLACES.find((p) => p.id === e.target.value);
                      if (next) onPickupChange(next.id, next.bays[0]);
                    }}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold ${
                      highContrast
                        ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                        : 'bg-white text-[#212529] border-[#CED4DA]'
                    }`}
                  >
                    {CAMPUS_PLACES.filter((p) => p.category === originCat).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`${t.originLabel} ${t.bayLabel} selector`}
                    value={pickupBay}
                    onChange={(e) => onPickupChange(pickupPlace.id, e.target.value)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold ${
                      highContrast
                        ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                        : 'bg-white text-[#212529] border-[#CED4DA]'
                    }`}
                  >
                    {pickupPlace.bays.map((bay) => (
                      <option key={bay} value={bay}>
                        {bay}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Destination (Drop-Off) Selector */}
              <div className="space-y-2.5 pt-3 border-t border-[#E9ECEF]">
                <label className="block text-xs font-extrabold">{t.destinationLabel}</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'college', label: t.catCollege },
                      { id: 'faculty', label: t.catFaculty },
                      { id: 'other', label: t.catOther },
                    ] as { id: StopCategory; label: string }[]
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategoryChange('dest', cat.id)}
                      aria-pressed={destCat === cat.id}
                      aria-label={`${t.destinationLabel} category: ${cat.label}`}
                      className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        destCat === cat.id
                          ? highContrast
                            ? 'bg-[#FFE033] text-black border-[#FFE033]'
                            : 'bg-[#74B816] text-white border-[#74B816]'
                          : highContrast
                            ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]/50'
                            : 'bg-[#F8F9FA] text-[#495057] border-[#DEE2E6]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    aria-label={`${t.destinationLabel} stop location selector`}
                    value={dropoffPlace.id}
                    onChange={(e) => {
                      const next = CAMPUS_PLACES.find((p) => p.id === e.target.value);
                      if (next) onDropoffChange(next.id, next.bays[0]);
                    }}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold ${
                      highContrast
                        ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                        : 'bg-white text-[#212529] border-[#CED4DA]'
                    }`}
                  >
                    {CAMPUS_PLACES.filter((p) => p.category === destCat).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`${t.destinationLabel} ${t.bayLabel} selector`}
                    value={dropoffBay}
                    onChange={(e) => onDropoffChange(dropoffPlace.id, e.target.value)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold ${
                      highContrast
                        ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                        : 'bg-white text-[#212529] border-[#CED4DA]'
                    }`}
                  >
                    {dropoffPlace.bays.map((bay) => (
                      <option key={bay} value={bay}>
                        {bay}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Primary Action Buttons */}
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={onToggleWaiting}
                  aria-pressed={waitingArmed}
                  aria-label={`${waitingArmed ? t.btnWaitingDone : t.btnWaiting} at ${pickupPlace.name}, ${pickupBay}`}
                  className={`w-full min-h-[48px] px-4 py-3 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    waitingArmed
                      ? highContrast
                        ? 'bg-[#FFE033] text-black'
                        : 'bg-[#74B816] text-white'
                      : highContrast
                        ? 'bg-[#121212] text-[#FFE033] border border-[#FFE033]'
                        : 'bg-[#F4C430] text-[#212529] hover:bg-[#FCC419]'
                  }`}
                >
                  <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{waitingArmed ? t.btnWaitingDone : t.btnWaiting}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleDropoffAlarm}
                  aria-pressed={dropoffAlarmArmed}
                  aria-label={`${dropoffAlarmArmed ? t.btnAlarmArmed : t.btnArmAlarm} for ${dropoffPlace.name}, ${dropoffBay}`}
                  className={`w-full min-h-[48px] px-4 py-3 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    dropoffAlarmArmed
                      ? highContrast
                        ? 'bg-[#FFE033] text-black'
                        : 'bg-[#3B5BDB] text-white'
                      : highContrast
                        ? 'bg-[#121212] text-[#FFE033] border border-[#FFE033]'
                        : 'bg-[#212529] text-white hover:bg-[#343A40]'
                  }`}
                >
                  <BellRing className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{dropoffAlarmArmed ? t.btnAlarmArmed : t.btnArmAlarm}</span>
                </button>

                <button
                  type="button"
                  onClick={onTestAlarmNow}
                  aria-label={`${t.btnTestAlarm} for ${dropoffPlace.name}, ${dropoffBay}`}
                  className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 border transition-colors cursor-pointer ${
                    highContrast
                      ? 'bg-black text-[#FFE033] border-[#FFE033]'
                      : 'bg-[#FFF5F5] text-[#E03131] border-[#FFA8A8] hover:bg-[#FFE3E3]'
                  }`}
                >
                  <BellRing className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.btnTestAlarm}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Non-Verbal / Issue Quick Chips */}
          <section
            aria-label={t.nonVerbalTitle}
            className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${
              highContrast
                ? 'bg-black border-[#FFE033] text-[#FFE033]'
                : 'bg-white border-[#E9ECEF] text-[#212529] shadow-sm'
            }`}
          >
            <h3 className="font-display text-sm font-extrabold">{t.nonVerbalTitle}</h3>
            <div className="flex flex-col gap-2">
              {(
                [
                  { id: 'ramp', label: t.chipRamp },
                  { id: 'visual', label: t.chipVisual },
                  { id: 'ac_issue', label: t.chipAcIssue },
                ] as { id: OkuIssueType; label: string }[]
              ).map((chip) => {
                const active = okuFlags[chip.id];
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => onToggleOkuFlag(chip.id)}
                    aria-pressed={active}
                    aria-label={`${chip.label} (${active ? 'Active' : 'Inactive'})`}
                    className={`min-h-[44px] px-3.5 py-2.5 rounded-full text-left text-xs font-bold border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      active
                        ? highContrast
                          ? 'bg-[#FFE033] text-black border-[#FFE033]'
                          : 'bg-[#3B5BDB] text-white border-[#3B5BDB] shadow-xs'
                        : highContrast
                          ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]/50'
                          : 'bg-white text-[#212529] border-[#CED4DA] hover:bg-[#F8F9FA]'
                    }`}
                  >
                    <span>{chip.label}</span>
                    {active && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            {activeOkuAlerts.length > 0 && (
              <div
                role="status"
                aria-live="polite"
                data-testid="oku-confirmation-toast"
                className="space-y-2"
              >
                {activeOkuAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`p-3 rounded-xl border text-xs font-bold flex items-start gap-2 leading-snug ${
                      alert.acknowledged
                        ? highContrast
                          ? 'bg-[#FFE033] text-black border-[#FFE033]'
                          : 'bg-[#EBFBEE] border-[#74B816] text-[#2B8A3E]'
                        : highContrast
                          ? 'bg-[#121212] border-[#FFE033] text-[#FFE033]'
                          : 'bg-[#EDF2FF] border-[#BAC8FF] text-[#1C3FAA]'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p>
                        {t.sentToDriverPrefix} {alert.detailMessage}
                      </p>
                      {alert.acknowledged && (
                        <p
                          data-testid={`rider-ack-msg-${alert.id}`}
                          className="mt-1 font-extrabold underline decoration-2 underline-offset-2"
                        >
                          {t.driverAcknowledgedMsg}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Compact Smart Shuttle AI Strip (Collapsible/Inline) */}
          <section
            aria-label={t.aiTitle}
            className={`rounded-2xl border overflow-hidden ${
              highContrast
                ? 'bg-black border-[#FFE033] text-[#FFE033]'
                : 'bg-white border-[#E9ECEF] text-[#212529] shadow-sm'
            }`}
          >
            <button
              type="button"
              onClick={() => setAiExpanded((prev) => !prev)}
              aria-expanded={aiExpanded}
              aria-label={`Toggle ${t.aiTitle} panel`}
              className={`w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer ${
                highContrast ? 'bg-[#121212] border-b border-[#FFE033]' : 'bg-[#F8F9FA] border-b border-[#E9ECEF]'
              }`}
            >
              <span className="font-display text-sm font-extrabold flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
                <span>{t.aiTitle}</span>
              </span>
              {aiExpanded ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {aiExpanded && (
              <div className="p-4 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {[t.aiChipBoard, t.aiChipTranslate, t.aiChipNextBus, t.aiChipDeepPlan].map(
                    (chipText) => (
                      <button
                        key={chipText}
                        type="button"
                        disabled={aiLoading}
                        onClick={() =>
                          askShuttleAi(
                            chipText === t.aiChipDeepPlan ? t.aiDeepPlanQuestion : chipText,
                          )
                        }
                        aria-label={`Ask ${t.aiTitle}: ${chipText}`}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                          chipText === t.aiChipDeepPlan
                            ? highContrast
                              ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                              : 'bg-[#FFF9DB] text-[#5C3C00] border-[#F4C430] hover:bg-[#F4C430]/40'
                            : highContrast
                              ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                              : 'bg-[#EDF2FF] text-[#3B5BDB] border-[#BAC8FF] hover:bg-[#DBE4FF]'
                        }`}
                      >
                        {chipText}
                      </button>
                    ),
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    askShuttleAi(aiQuestion);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    aria-label={`${t.aiTitle} question input`}
                    value={aiQuestion}
                    onChange={(e) => setAiQuestion(e.target.value)}
                    placeholder={t.aiPlaceholder}
                    className={`flex-1 min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium ${
                      highContrast
                        ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                        : 'bg-white text-[#212529] border-[#CED4DA]'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={aiLoading}
                    aria-label={`Send question to ${t.aiTitle}`}
                    className={`min-h-[44px] px-4 py-2 rounded-xl font-extrabold text-xs flex items-center gap-1.5 cursor-pointer ${
                      highContrast
                        ? 'bg-[#FFE033] text-black'
                        : 'bg-[#3B5BDB] text-white hover:bg-[#364FC7]'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.aiAskBtn}</span>
                  </button>
                </form>

                {(aiLoading || aiReply) && (
                  <div
                    role="status"
                    data-testid="ai-reply-box"
                    className={`p-3 rounded-xl text-xs font-semibold leading-relaxed border ${
                      highContrast
                        ? 'bg-[#121212] border-[#FFE033] text-[#FFE033]'
                        : 'bg-[#F8F9FA] border-[#E9ECEF] text-[#212529]'
                    }`}
                  >
                    {aiLoading ? (
                      '...'
                    ) : (
                      <div className="space-y-1.5">
                        {aiModel && aiModel !== 'fallback' && aiModel !== 'guard' && (
                          <span
                            data-testid="ai-model-badge"
                            className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                              highContrast
                                ? 'bg-black text-[#FFE033] border border-[#FFE033]'
                                : aiModel === 'heavy'
                                  ? 'bg-[#FFF9DB] text-[#5C3C00] border border-[#F4C430]'
                                  : 'bg-[#EDF2FF] text-[#1C3FAA] border border-[#BAC8FF]'
                            }`}
                          >
                            {aiModel === 'heavy' ? t.aiModelBadgeHeavy : t.aiModelBadgeFlash}
                          </span>
                        )}
                        {aiModel === 'weak' && (
                          <span
                            data-testid="ai-offline-badge"
                            className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                              highContrast
                                ? 'bg-black text-[#FFE033] border border-[#FFE033]'
                                : 'bg-[#FFF5F5] text-[#E03131] border border-[#FFA8A8]'
                            }`}
                          >
                            ⚠ {t.aiOfflineReply.split('—')[0]?.trim()}
                          </span>
                        )}
                        {aiModel === 'weak' ? (
                          <p className="whitespace-pre-line">{aiReply}</p>
                        ) : (
                          <p>{aiReply}</p>
                        )}
                        {/* Gibberish guard: quick prompt chips with the redirect */}
                        {aiModel === 'guard' && (
                          <div className="flex flex-wrap gap-1.5 pt-1" data-testid="ai-guard-chips">
                            {[t.aiChipBoard, t.aiChipNextBus, t.aiChipDeepPlan].map((chipText) => (
                              <button
                                key={chipText}
                                type="button"
                                onClick={() =>
                                  askShuttleAi(
                                    chipText === t.aiChipDeepPlan ? t.aiDeepPlanQuestion : chipText,
                                  )
                                }
                                className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                                  highContrast
                                    ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                                    : 'bg-[#EDF2FF] text-[#3B5BDB] border-[#BAC8FF] hover:bg-[#DBE4FF]'
                                }`}
                              >
                                {chipText}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
