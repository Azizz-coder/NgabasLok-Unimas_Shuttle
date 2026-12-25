import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { CloudOff, Nfc, Volume2, Wifi } from 'lucide-react';
import { HeaderAndOkuBar } from './components/HeaderAndOkuBar';
import { RiderLiveShuttleTab } from './components/RiderLiveShuttleTab';
import { LANGUAGE_META, TRANSLATIONS } from './data/translations';
import type {
  AlarmState,
  BusCondition,
  CrowdLevel,
  DayType,
  Language,
  OkuIssueType,
  RiderRole,
  RiderTab,
  RouteId,
  SharedShuttleState,
  ViewMode,
  WeatherStatus,
} from './types/shuttle';
import { playArrivalChime, speakText, stopSpeaking, unlockAudio } from './utils/audioAndSpeech';
import { readRouteCache, refreshRouteCache } from './utils/offlineCache';
import { applyTheme, getInitialTheme, type ThemeId } from './utils/themeStore';
import {
  advanceBusStop,
  buildActiveOkuAlerts,
  buildSpokenShuttleSummary,
  calculateEtaMinutes,
  getCrowdMetrics,
  getNextDepartureSlot,
  loadSharedShuttleState,
  SHARED_STATE_STORAGE_KEY,
  shouldAutoEnableVoice,
  shouldTriggerDropOffAlarm,
} from './utils/shuttleLogic';

// Secondary views load on demand so the rider live tab paints first.
const DriverView = lazy(() =>
  import('./components/DriverView').then((m) => ({ default: m.DriverView })),
);
const VisitorQrPassTab = lazy(() =>
  import('./components/VisitorQrPassTab').then((m) => ({ default: m.VisitorQrPassTab })),
);
const ArrivalAlarmOverlay = lazy(() =>
  import('./components/ArrivalAlarmOverlay').then((m) => ({ default: m.ArrivalAlarmOverlay })),
);
const FeedbackWidget = lazy(() =>
  import('./components/FeedbackWidget').then((m) => ({ default: m.FeedbackWidget })),
);

export default function App() {
  const [language, setLanguage] = useState<Language>('EN');
  const [viewMode, setViewMode] = useState<ViewMode>('rider');
  const [riderTab, setRiderTab] = useState<RiderTab>('live');
  const [riderRole, setRiderRole] = useState<RiderRole>('student');

  // Persistent theme: [data-theme] on <html>, stored in localStorage.
  // Light is the default and fallback; OKU high-contrast keeps its own
  // override layer independent of the selected theme.
  const [theme, setTheme] = useState<ThemeId>(() => getInitialTheme());

  const handleThemeChange = (next: ThemeId) => {
    setTheme(next);
    applyTheme(next);
  };

  // OKU Accessibility Controls (auto-activates when ?voice=1 is present)
  const [highContrast, setHighContrast] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(() =>
    typeof window !== 'undefined' ? shouldAutoEnableVoice(window.location.search) : false,
  );
  const [deafVisualAlert, setDeafVisualAlert] = useState(false);
  const [lastSpokenText, setLastSpokenText] = useState('');
  const autoVoiceTriggeredRef = useRef(false);

  // Shared Top-Level Rider & Driver State (synced to localStorage + across tabs)
  const [shared, setShared] = useState<SharedShuttleState>(() => {
    if (typeof window === 'undefined') {
      return loadSharedShuttleState(null);
    }
    return loadSharedShuttleState(window.localStorage.getItem(SHARED_STATE_STORAGE_KEY));
  });

  // Offline-First Route Cache: routes, stops, and fallback schedule info stay
  // readable from localStorage even on weak or dropped mobile data.
  // offlineMode is only true when the browser is actually offline
  // (navigator.onLine === false) or a live network fetch genuinely failed.
  // A 404 from a missing /api/shuttle-routes falls back to the bundled
  // shuttleData quietly and never looks offline.
  const [routeData, setRouteData] = useState(() => readRouteCache());
  const [offlineMode, setOfflineMode] = useState(false);
  const [dataFresh, setDataFresh] = useState(false);

  useEffect(() => {
    let cancelled = false;
    refreshRouteCache().then((result) => {
      if (cancelled) return;
      if (result.status === 'fresh' && result.data) {
        setRouteData(result.data);
        setOfflineMode(false);
        setDataFresh(true);
        return;
      }
      // endpoint-missing: server responded (e.g. 404) — endpoint not deployed.
      // Bundled/local shuttleData stays authoritative; a normal connection
      // must never display offline mode. offline: navigator.onLine === false
      // or a genuinely failed live fetch.
      setDataFresh(false);
      setOfflineMode(result.status === 'offline');
    });
    const onOnline = () => setOfflineMode(false);
    const onOffline = () => setOfflineMode(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const ROUTES = routeData.routes;
  const CAMPUS_PLACES = routeData.places;

  const {
    activeRouteId,
    dayType,
    weather,
    busStates,
    pickupPlaceId,
    pickupBay,
    dropoffPlaceId,
    dropoffBay,
    waitingArmed,
    waitingBayByRoute,
    dropoffAlarmArmed,
    stopRequestedByRoute,
    manifests,
    okuFlags,
    acknowledgedOkuFlags,
    issuedPasses,
  } = shared;

  useEffect(() => {
    try {
      window.localStorage.setItem(SHARED_STATE_STORAGE_KEY, JSON.stringify(shared));
    } catch {
      // Ignore storage quota / restricted iframe storage errors
    }
  }, [shared]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SHARED_STATE_STORAGE_KEY && e.newValue) {
        setShared(loadSharedShuttleState(e.newValue));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Arrival Alarm State
  const [alarm, setAlarm] = useState<AlarmState>({
    active: false,
    reason: 'dropoff',
    stopName: 'FAB',
    bayName: 'Block A Bus Stop',
    routeId: 'route1',
  });

  // Sync High Contrast & RTL direction on <html>. data-theme is applied on
  // mount and on change; oku-high-contrast remains an independent class that
  // overrides theme tokens for accessibility.
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (highContrast) {
      root.classList.add('oku-high-contrast');
    } else {
      root.classList.remove('oku-high-contrast');
    }
    root.dir = LANGUAGE_META[language].dir;
    root.lang = LANGUAGE_META[language].speechLang;
  }, [highContrast, language]);

  const buildActiveSpokenSummary = () => {
    const t = TRANSLATIONS[language];
    const route = ROUTES[activeRouteId];
    const bus = busStates[activeRouteId];
    const currentStop = route.stops[bus.currentStopIndex];
    const currentPickup = CAMPUS_PLACES.find((p) => p.id === pickupPlaceId) ?? CAMPUS_PLACES[0];
    const pickupIdx = Math.max(0, route.stops.indexOf(currentPickup.mappedStops[activeRouteId]));
    const eta = calculateEtaMinutes(bus.currentStopIndex, pickupIdx, route.stops.length, weather);
    const crowd = getCrowdMetrics(bus.crowd);
    const now = new Date();
    const nextDeparture = getNextDepartureSlot(
      route.timetables[dayType],
      now.getHours() * 60 + now.getMinutes(),
    );
    const crowdStatusLabel =
      bus.crowd === 'low' ? t.crowdLow : bus.crowd === 'moderate' ? t.crowdModerate : t.crowdFull;

    return buildSpokenShuttleSummary(
      {
        routeLabel: route.name[language],
        currentStop,
        pickupLabel: `${currentPickup.name} (${pickupBay})`,
        etaMinutes: eta,
        nextDeparture,
        crowdCount: crowd.count,
        crowdCapacity: crowd.capacity,
        crowdStatusLabel,
        weather,
      },
      language,
    );
  };

  const triggerSpokenShuttleUpdate = (enableTts = true) => {
    if (enableTts) {
      setTtsEnabled(true);
    }
    unlockAudio();
    const summary = buildActiveSpokenSummary();
    setLastSpokenText(summary);
    speakText(summary, language);
  };

  // Auto-speak active route, next bus ETA, and crowd status when launched with ?voice=1
  useEffect(() => {
    if (autoVoiceTriggeredRef.current) return;
    if (typeof window !== 'undefined' && shouldAutoEnableVoice(window.location.search)) {
      autoVoiceTriggeredRef.current = true;
      const summary = buildActiveSpokenSummary();
      setLastSpokenText(summary);
      speakText(summary, language);
    }
  }, []);

  const handleSimulateNfcTap = () => {
    unlockAudio();
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('voice', '1');
      window.history.replaceState(null, '', url.toString());
    }
    setViewMode('rider');
    setRiderTab('live');
    triggerSpokenShuttleUpdate(true);
  };

  const speakIfEnabled = (text: string, force = false) => {
    if (ttsEnabled || force) {
      setLastSpokenText(text);
      speakText(text, language);
    }
  };

  const handleToggleTts = () => {
    const next = !ttsEnabled;
    setTtsEnabled(next);
    if (next) {
      triggerSpokenShuttleUpdate(false);
    } else {
      stopSpeaking();
    }
  };

  const pickupPlace = CAMPUS_PLACES.find((p) => p.id === pickupPlaceId) ?? CAMPUS_PLACES[0];
  const dropoffPlace = CAMPUS_PLACES.find((p) => p.id === dropoffPlaceId) ?? CAMPUS_PLACES[8];

  const t = TRANSLATIONS[language];
  const activeOkuAlerts = buildActiveOkuAlerts({
    okuFlags,
    acknowledgedOkuFlags,
    routeId: activeRouteId,
    pickupBayContext: `${pickupPlace.name} (${pickupBay})`,
    dropoffBayContext: `${dropoffPlace.name} (${dropoffBay})`,
    titles: {
      ramp: t.chipRamp,
      visual: t.chipVisual,
      ac_issue: t.chipAcIssue,
    },
    messages: {
      rampPrefix: t.okuAlertRampMsg,
      visualPrefix: t.okuAlertVisualMsg,
      acPrefix: t.okuAlertAcMsg,
    },
  });

  const triggerAlarm = (
    reason: AlarmState['reason'],
    routeId: RouteId,
    stopName: string,
    bayName: string,
  ) => {
    unlockAudio();
    setAlarm({
      active: true,
      reason,
      routeId,
      stopName,
      bayName,
    });
    playArrivalChime();
    speakIfEnabled(TRANSLATIONS[language].alarmSubtext, true);
  };

  const handleToggleWaiting = () => {
    const mappedStop = pickupPlace.mappedStops[activeRouteId];
    const nextWaiting = !waitingArmed;

    setShared((prev) => {
      const routeMap = { ...prev.manifests[prev.activeRouteId] };
      const current = routeMap[mappedStop] ?? {
        boarding: 0,
        dropOff: 0,
        rampNeeded: false,
        visualAlert: false,
        acIssue: false,
      };
      routeMap[mappedStop] = {
        ...current,
        boarding: Math.max(0, current.boarding + (nextWaiting ? 1 : -1)),
      };
      return {
        ...prev,
        waitingArmed: nextWaiting,
        waitingBayByRoute: {
          ...prev.waitingBayByRoute,
          [prev.activeRouteId]: nextWaiting
            ? { stopName: mappedStop, bayLabel: `${pickupPlace.name} — ${pickupBay}` }
            : null,
        },
        manifests: { ...prev.manifests, [prev.activeRouteId]: routeMap },
      };
    });

    if (nextWaiting) {
      speakIfEnabled(`${TRANSLATIONS[language].btnWaitingDone}: ${pickupPlace.name}, ${pickupBay}`);
    }
  };

  const handleToggleDropoffAlarm = () => {
    const mappedStop = dropoffPlace.mappedStops[activeRouteId];
    const nextArmed = !dropoffAlarmArmed;

    setShared((prev) => {
      const routeMap = { ...prev.manifests[prev.activeRouteId] };
      const current = routeMap[mappedStop] ?? {
        boarding: 0,
        dropOff: 0,
        rampNeeded: false,
        visualAlert: false,
        acIssue: false,
      };
      routeMap[mappedStop] = {
        ...current,
        dropOff: Math.max(0, current.dropOff + (nextArmed ? 1 : -1)),
      };
      return {
        ...prev,
        dropoffAlarmArmed: nextArmed,
        stopRequestedByRoute: {
          ...prev.stopRequestedByRoute,
          [prev.activeRouteId]: nextArmed
            ? { stopName: mappedStop, bayLabel: `${dropoffPlace.name} — ${dropoffBay}` }
            : null,
        },
        manifests: { ...prev.manifests, [prev.activeRouteId]: routeMap },
      };
    });

    if (nextArmed) {
      speakIfEnabled(`${TRANSLATIONS[language].btnAlarmArmed}: ${dropoffPlace.name}, ${dropoffBay}`);
    }
  };

  const handleToggleOkuFlag = (flag: OkuIssueType) => {
    const nextVal = !okuFlags[flag];
    const targetStop =
      flag === 'ramp'
        ? pickupPlace.mappedStops[activeRouteId]
        : dropoffPlace.mappedStops[activeRouteId];

    setShared((prev) => {
      const routeMap = { ...prev.manifests[prev.activeRouteId] };
      const current = routeMap[targetStop] ?? {
        boarding: 0,
        dropOff: 0,
        rampNeeded: false,
        visualAlert: false,
        acIssue: false,
      };
      routeMap[targetStop] = {
        ...current,
        rampNeeded: flag === 'ramp' ? nextVal : current.rampNeeded,
        visualAlert: flag === 'visual' ? nextVal : current.visualAlert,
        acIssue: flag === 'ac_issue' ? nextVal : current.acIssue,
      };
      return {
        ...prev,
        okuFlags: { ...prev.okuFlags, [flag]: nextVal },
        acknowledgedOkuFlags: { ...prev.acknowledgedOkuFlags, [flag]: false },
        manifests: { ...prev.manifests, [prev.activeRouteId]: routeMap },
      };
    });

    if (flag === 'visual' && nextVal) {
      setDeafVisualAlert(true);
    }

    const spokenLabel =
      flag === 'ramp' ? t.chipRamp : flag === 'visual' ? t.chipVisual : t.chipAcIssue;
    if (nextVal) {
      speakIfEnabled(spokenLabel);
    }
  };

  const handleAcknowledgeOkuAlert = (flag: OkuIssueType) => {
    setShared((prev) => ({
      ...prev,
      acknowledgedOkuFlags: { ...prev.acknowledgedOkuFlags, [flag]: true },
    }));
    speakIfEnabled(TRANSLATIONS[language].driverAcknowledgedMsg);
  };

  const handleAdvanceBusStop = (routeId: RouteId) => {
    const route = ROUTES[routeId];
    const nextIndex = advanceBusStop(busStates[routeId].currentStopIndex, route.stops.length);
    const nextStopName = route.stops[nextIndex];

    setShared((prev) => ({
      ...prev,
      busStates: {
        ...prev.busStates,
        [routeId]: {
          ...prev.busStates[routeId],
          currentStopIndex: nextIndex,
        },
      },
    }));

    const riderDropoffMapped = dropoffPlace.mappedStops[routeId];
    if (shouldTriggerDropOffAlarm(dropoffAlarmArmed, nextStopName, riderDropoffMapped)) {
      triggerAlarm('dropoff', routeId, `${dropoffPlace.name} (${nextStopName})`, dropoffBay);
    } else {
      speakIfEnabled(`${route.name[language]}: ${nextStopName}`);
    }
  };

  const handleTriggerDriverArrivalAlert = (routeId: RouteId) => {
    const route = ROUTES[routeId];
    const stopName = route.stops[busStates[routeId].currentStopIndex];
    triggerAlarm('driver_alert', routeId, stopName, dropoffBay);
  };

  const handleRiderRoleChange = (role: RiderRole) => {
    setRiderRole(role);
    if (role === 'visitor') {
      setRiderTab('pass');
    }
  };

  return (
    <div
      className={`min-h-screen transition-colors ${
        highContrast ? 'bg-[#050505] text-[#FFE033]' : 'bg-[#F8F9FA] text-[#212529]'
      }`}
    >
      <HeaderAndOkuBar
        language={language}
        onLanguageChange={setLanguage}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        riderTab={riderTab}
        onRiderTabChange={setRiderTab}
        highContrast={highContrast}
        onToggleHighContrast={() => setHighContrast((prev) => !prev)}
        ttsEnabled={ttsEnabled}
        onToggleTts={handleToggleTts}
        deafVisualAlert={deafVisualAlert}
        onToggleDeafVisualAlert={() => setDeafVisualAlert((prev) => !prev)}
        theme={theme}
        onThemeChange={handleThemeChange}
      />

      <main className="max-w-6xl mx-auto px-3 sm:px-6 py-5">
        {/* Offline-First Cached Route & Stop Indicator */}
        <section
          role="status"
          aria-live="polite"
          data-testid="offline-cache-indicator"
          className={`mb-4 rounded-2xl border px-4 py-2.5 flex items-center gap-2.5 text-xs font-semibold ${
            offlineMode
              ? highContrast
                ? 'bg-[#121212] border-[#FFE033] text-[#FFE033]'
                : 'bg-[#FFF9DB] border-[#F4C430] text-[#5C3C00]'
              : dataFresh
                ? highContrast
                  ? 'bg-black border-[#FFE033]/40 text-[#FFE033]'
                  : 'bg-[#EBFBEE] border-[#74B816] text-[#2B8A3E]'
                : highContrast
                  ? 'bg-black border-[#FFE033]/40 text-[#FFE033]'
                  : 'bg-white border-[#E9ECEF] text-[#495057] shadow-xs'
          }`}
        >
          {offlineMode ? (
            <CloudOff
              className="w-4 h-4 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <Wifi className="w-4 h-4 shrink-0 opacity-70" aria-hidden="true" />
          )}
          <span className="min-w-0 leading-snug">
            <strong className="font-extrabold">
              {offlineMode
                ? t.offlineCachedTitle
                : dataFresh
                  ? t.liveDataTitle
                  : t.cachedDataTitle}
            </strong>
            <span className="hidden sm:inline">
              {' '}
              —{' '}
              {offlineMode
                ? t.offlineLiveSubtitle
                : dataFresh
                  ? t.liveDataSubtitle
                  : t.cachedDataSubtitle}
            </span>
          </span>
        </section>

        {viewMode === 'rider' ? (
          <div className="space-y-4">
            {/* Blind & Low-Vision Compact Horizontal Spoken Update & NFC Strip */}
            <section
              aria-label={TRANSLATIONS[language].spokenBannerTitle}
              className={`rounded-2xl border overflow-hidden ${
                highContrast
                  ? 'bg-black border-[#FFE033] text-[#FFE033]'
                  : 'bg-[#212529] border-[#343A40] text-white shadow-sm'
              }`}
            >
              <div className="flex flex-row items-stretch">
                <button
                  type="button"
                  data-testid="top-spoken-banner-btn"
                  onClick={() => triggerSpokenShuttleUpdate(true)}
                  aria-label={`${TRANSLATIONS[language].spokenBannerTitle}. ${TRANSLATIONS[language].spokenBannerSubtitle}`}
                  className={`flex-1 min-w-0 min-h-[48px] px-3 sm:px-4 py-2.5 font-extrabold text-xs sm:text-sm flex items-center gap-2.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#F4C430] ${
                    highContrast
                      ? 'bg-[#FFE033] text-black'
                      : 'bg-[#212529] text-white hover:bg-[#2B3035]'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      highContrast ? 'bg-black text-[#FFE033]' : 'bg-[#F4C430] text-[#212529]'
                    }`}
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display leading-tight sm:truncate">
                      {TRANSLATIONS[language].spokenBannerTitle}
                    </span>
                    <span className="hidden sm:block text-[11px] font-medium opacity-80 truncate">
                      {TRANSLATIONS[language].spokenBannerSubtitle}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="simulate-nfc-tap-btn"
                  onClick={handleSimulateNfcTap}
                  aria-label={TRANSLATIONS[language].nfcSimulateBtn}
                  className={`min-h-[48px] px-3 sm:px-4 py-2.5 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 border-s shrink-0 whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#3B5BDB] ${
                    highContrast
                      ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                      : 'bg-[#F4C430] text-[#212529] border-[#E0B020] hover:bg-[#FCC419]'
                  }`}
                >
                  <Nfc className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{TRANSLATIONS[language].nfcSimulateBtn}</span>
                </button>
              </div>

              {ttsEnabled && lastSpokenText && (
                <div
                  role="status"
                  aria-live="polite"
                  data-testid="spoken-shuttle-status"
                  className={`px-4 py-2 border-t text-xs font-semibold flex items-start gap-2 ${
                    highContrast
                      ? 'bg-[#121212] border-[#FFE033] text-[#FFE033]'
                      : 'bg-[#EDF2FF] border-[#DEE2E6] text-[#1C3FAA]'
                  }`}
                >
                  <Volume2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="font-extrabold">
                      {TRANSLATIONS[language].spokenActiveLabel}:{' '}
                    </strong>
                    {lastSpokenText}
                  </span>
                </div>
              )}
            </section>

            {riderTab === 'live' ? (
              <RiderLiveShuttleTab
              language={language}
              highContrast={highContrast}
              riderRole={riderRole}
              onRiderRoleChange={handleRiderRoleChange}
              activeRouteId={activeRouteId}
              onSelectRoute={(routeId) => setShared((prev) => ({ ...prev, activeRouteId: routeId }))}
              dayType={dayType}
              onDayTypeChange={(nextDay) => setShared((prev) => ({ ...prev, dayType: nextDay }))}
              busStates={busStates}
              weather={weather}
              pickupPlaceId={pickupPlaceId}
              pickupBay={pickupBay}
              onPickupChange={(placeId, bay) =>
                setShared((prev) => ({ ...prev, pickupPlaceId: placeId, pickupBay: bay }))
              }
              dropoffPlaceId={dropoffPlaceId}
              dropoffBay={dropoffBay}
              onDropoffChange={(placeId, bay) =>
                setShared((prev) => ({ ...prev, dropoffPlaceId: placeId, dropoffBay: bay }))
              }
              waitingArmed={waitingArmed}
              onToggleWaiting={handleToggleWaiting}
              dropoffAlarmArmed={dropoffAlarmArmed}
              onToggleDropoffAlarm={handleToggleDropoffAlarm}
              onTestAlarmNow={() =>
                triggerAlarm(
                  'manual_test',
                  activeRouteId,
                  `${dropoffPlace.name} (${dropoffPlace.mappedStops[activeRouteId]})`,
                  dropoffBay,
                )
              }
              okuFlags={okuFlags}
              activeOkuAlerts={activeOkuAlerts}
              onToggleOkuFlag={handleToggleOkuFlag}
              onSpeakStatus={(text) => speakIfEnabled(text, true)}
              routes={routeData.routes}
              places={routeData.places}
            />
          ) : (
            <Suspense fallback={<TabSkeleton highContrast={highContrast} />}>
              <VisitorQrPassTab
                language={language}
                highContrast={highContrast}
                selectedRouteId={activeRouteId}
                onSelectRoute={(routeId) => setShared((prev) => ({ ...prev, activeRouteId: routeId }))}
                issuedPasses={issuedPasses}
                onIssuePass={(pass) =>
                  setShared((prev) => ({ ...prev, issuedPasses: [pass, ...prev.issuedPasses] }))
                }
                onSpeak={(text) => speakIfEnabled(text, true)}
                routes={routeData.routes}
              />
            </Suspense>
          )}
          </div>
        ) : (
          <Suspense fallback={<TabSkeleton highContrast={highContrast} />}>
            <DriverView
            language={language}
            highContrast={highContrast}
            activeRouteId={activeRouteId}
            onSelectRoute={(routeId) => setShared((prev) => ({ ...prev, activeRouteId: routeId }))}
            busStates={busStates}
            manifests={manifests}
            weather={weather}
            onAdvanceStop={handleAdvanceBusStop}
            onUpdateCrowd={(routeId, crowd: CrowdLevel) =>
              setShared((prev) => ({
                ...prev,
                busStates: {
                  ...prev.busStates,
                  [routeId]: { ...prev.busStates[routeId], crowd },
                },
              }))
            }
            onUpdateCondition={(routeId, condition: BusCondition) =>
              setShared((prev) => ({
                ...prev,
                busStates: {
                  ...prev.busStates,
                  [routeId]: { ...prev.busStates[routeId], condition },
                },
              }))
            }
            onUpdateWeather={(nextWeather) => setShared((prev) => ({ ...prev, weather: nextWeather }))}
            onTriggerArrivalAlert={handleTriggerDriverArrivalAlert}
            issuedPasses={issuedPasses}
            activeOkuAlerts={activeOkuAlerts}
            onAcknowledgeOkuAlert={handleAcknowledgeOkuAlert}
            waitingBayMarker={waitingBayByRoute[activeRouteId]}
            stopRequestedMarker={stopRequestedByRoute[activeRouteId]}
            routes={routeData.routes}
          />
          </Suspense>
        )}
      </main>

      <Suspense fallback={null}>
        <ArrivalAlarmOverlay
        alarm={alarm}
        language={language}
        highContrast={highContrast}
        deafVisualAlert={deafVisualAlert}
        routes={routeData.routes}
        onDismiss={() => {
          setAlarm((prev) => ({ ...prev, active: false }));
          stopSpeaking();
        }}
        onSpeakAlarm={() => speakText(TRANSLATIONS[language].alarmSubtext, language)}
      />
      </Suspense>

      {/* Local-only rider feedback for hackathon testing (no personal data).
          Submission stays open to riders and drivers; summary/export/clear
          management controls render in driver mode only. Lazy-loaded so the
          modal code never blocks the first paint. */}
      <Suspense fallback={null}>
        <FeedbackWidget
          language={language}
          highContrast={highContrast}
          activeRouteId={activeRouteId}
          routes={routeData.routes}
          currentStopName={
            routeData.routes[activeRouteId].stops[busStates[activeRouteId].currentStopIndex]
          }
          viewMode={viewMode}
        />
      </Suspense>
    </div>
  );
}

/** Minimal skeleton shown while lazy secondary views stream in. */
function TabSkeleton({ highContrast }: { highContrast: boolean }) {
  return (
    <div
      data-testid="tab-skeleton"
      role="status"
      aria-label="Loading"
      className={`rounded-2xl border p-8 flex items-center justify-center min-h-[200px] ${
        highContrast ? 'bg-black border-[#FFE033]/40' : 'bg-white border-[#E9ECEF] shadow-sm'
      }`}
    >
      <div
        className={`w-10 h-10 rounded-full border-4 tab-loading-spin ${
          highContrast ? 'border-[#FFE033] border-t-black' : 'border-[#E9ECEF] border-t-[#3B5BDB]'
        }`}
      />
    </div>
  );
}
