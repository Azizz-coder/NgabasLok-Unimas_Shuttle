import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMPUS_PLACES,
  ROAD_WAYPOINTS,
  ROUTES,
  createInitialManifest,
  distanceMetres,
  findLandmark,
  getRoadPath,
  getRouteStops,
  getStopCoords,
  getStopInfo,
  snapToNearestStop,
} from '../data/shuttleData';
import {
  computePixelBearingDeg,
  computeStopPathIndices,
  getLegPhase,
  getReturnPhaseStartPathIndex,
  resolveStopMarkerPosition,
  roadSegmentBetween,
} from '../components/leafletMap';
import { ROUTE_CACHE_STORAGE_KEY, loadCachedRoutes } from './offlineCache';
import {
  advanceBusStop,
  buildActiveOkuAlerts,
  buildSmartFallbackReply,
  buildSpokenShuttleSummary,
  calculateEtaMinutes,
  createDefaultSharedShuttleState,
  createVisitorPass,
  getCrowdMetrics,
  getNextDepartureSlot,
  isGibberishQuestion,
  loadSharedShuttleState,
  shouldAutoEnableVoice,
  shouldTriggerDropOffAlarm,
  validatePromoCode,
  verifyVisitorPass,
} from './shuttleLogic';

test('advanceBusStop wraps around route loop correctly', () => {
  assert.equal(advanceBusStop(0, 11), 1);
  assert.equal(advanceBusStop(10, 11), 0);
});

test('calculateEtaMinutes adds +6 mins during Sarawak heavy rain', () => {
  assert.equal(calculateEtaMinutes(1, 3, 11, 'clear'), 6);
  assert.equal(calculateEtaMinutes(1, 3, 11, 'rain'), 12);
  assert.equal(calculateEtaMinutes(3, 3, 11, 'clear'), 1);
});

test('getCrowdMetrics returns accurate count out of 30', () => {
  assert.deepEqual(getCrowdMetrics('low'), { count: 9, capacity: 30, percent: 30 });
  assert.deepEqual(getCrowdMetrics('moderate'), { count: 16, capacity: 30, percent: 53 });
  assert.deepEqual(getCrowdMetrics('full'), { count: 29, capacity: 30, percent: 97 });
});

test('shouldTriggerDropOffAlarm fires only when armed and matching stop', () => {
  assert.equal(shouldTriggerDropOffAlarm(false, 'FAB', 'FAB'), false);
  assert.equal(shouldTriggerDropOffAlarm(true, 'BHEPA', 'FAB'), false);
  assert.equal(shouldTriggerDropOffAlarm(true, 'FAB', 'FAB'), true);
});

test('promo code validation and visitor pass verification lifecycle', () => {
  assert.equal(validatePromoCode(' devfest26 '), 'DEVFEST26');
  assert.equal(validatePromoCode('convo26'), 'CONVO26');
  assert.equal(validatePromoCode('unimasguest'), 'UNIMASGUEST');
  assert.equal(validatePromoCode('INVALID123'), null);

  const now = 1_700_000_000_000;
  const pass = createVisitorPass('DEVFEST26', 'route1', 'promo', now);
  assert.equal(verifyVisitorPass(pass.id, [pass], now + 1000).valid, true);
  assert.equal(verifyVisitorPass(pass.id, [pass], now + 5 * 60 * 60 * 1000).valid, false);
  assert.equal(verifyVisitorPass('NL-0000', [pass], now + 1000).valid, false);
});

test('getNextDepartureSlot finds upcoming scheduled time', () => {
  const schedule = ['07:00 am', '09:00 am', '01:00 pm', '05:30 pm'];
  assert.equal(getNextDepartureSlot(schedule, 8 * 60 + 15), '09:00 am');
  assert.equal(getNextDepartureSlot(schedule, 14 * 60), '05:30 pm');
  assert.equal(getNextDepartureSlot(schedule, 23 * 60), '07:00 am');
});

test('buildSmartFallbackReply respects selected language', () => {
  const replyBm = buildSmartFallbackReply(
    'Should I board now?',
    {
      routeLabel: 'Laluan 1',
      currentStop: 'FAB',
      pickupPlace: 'Kolej Rafflesia',
      dropoffPlace: 'FCSIT',
      etaMinutes: 9,
      crowdCount: 16,
      weather: 'rain',
      nextDeparture: '01:00 pm',
    },
    'BM',
  );
  assert.ok(replyBm.includes('Ya, naik sekarang!'));
  assert.ok(replyBm.includes('+6 minit'));
});

test('shouldAutoEnableVoice detects ?voice=1 query parameter accurately', () => {
  assert.equal(shouldAutoEnableVoice('?voice=1'), true);
  assert.equal(shouldAutoEnableVoice('?route=1&voice=1'), true);
  assert.equal(shouldAutoEnableVoice('?voice=0'), false);
  assert.equal(shouldAutoEnableVoice(''), false);
});

test('buildSpokenShuttleSummary includes route, ETA, and crowd count', () => {
  const summary = buildSpokenShuttleSummary(
    {
      routeLabel: 'Route 1 Bus (Laluan 1)',
      currentStop: 'Perhentian Water Tower (BRC)',
      pickupLabel: 'Kolej Rafflesia (Main Foyer Bay)',
      etaMinutes: 9,
      nextDeparture: '01:00 pm',
      crowdCount: 16,
      crowdCapacity: 30,
      crowdStatusLabel: 'Seats Available',
      weather: 'clear',
    },
    'EN',
  );
  assert.ok(summary.includes('Route 1 Bus'));
  assert.ok(summary.includes('9 minutes'));
  assert.ok(summary.includes('16 of 30 riders'));
  assert.ok(summary.includes('Seats Available'));
});

test('buildActiveOkuAlerts defaults to empty and formats active bay-synced alerts', () => {
  const empty = buildActiveOkuAlerts({
    okuFlags: { ramp: false, visual: false, ac_issue: false },
    routeId: 'route1',
    pickupBayContext: 'Kolej Rafflesia (Main Foyer Bay)',
    dropoffBayContext: 'FCSIT (Block A Bus Stop)',
    messages: {
      rampPrefix: 'Wheelchair ramp & priority seat requested at',
      visualPrefix: 'Visual stop alert requested at',
      acPrefix: 'AC not cold / bus issue reported at',
    },
  });
  assert.equal(empty.length, 0);

  const active = buildActiveOkuAlerts({
    okuFlags: { ramp: true, visual: false, ac_issue: true },
    acknowledgedOkuFlags: { ramp: true, visual: false, ac_issue: false },
    routeId: 'route1',
    pickupBayContext: 'Kolej Rafflesia (Main Foyer Bay)',
    dropoffBayContext: 'FCSIT (Block A Bus Stop)',
    messages: {
      rampPrefix: 'Wheelchair ramp & priority seat requested at',
      visualPrefix: 'Visual stop alert requested at',
      acPrefix: 'AC not cold / bus issue reported at',
    },
  });
  assert.equal(active.length, 2);
  assert.equal(active[0].id, 'ramp');
  assert.equal(active[0].acknowledged, true);
  assert.ok(active[0].detailMessage.includes('Kolej Rafflesia (Main Foyer Bay)'));
  assert.equal(active[1].id, 'ac_issue');
  assert.equal(active[1].acknowledged, false);
});

test('loadSharedShuttleState restores persisted Rider and Driver actions safely', () => {
  const base = createDefaultSharedShuttleState(1_700_000_000_000);
  base.weather = 'rain';
  base.waitingArmed = true;
  base.waitingBayByRoute.route1 = { stopName: 'Pusat Info', bayLabel: 'Kolej Rafflesia — Main Foyer Bay' };
  base.stopRequestedByRoute.route1 = { stopName: 'FAB', bayLabel: 'FCSIT (Computer Science) — Block A Bus Stop' };
  base.acknowledgedOkuFlags.ramp = true;

  const restored = loadSharedShuttleState(JSON.stringify(base), 1_700_000_000_000);
  assert.equal(restored.weather, 'rain');
  assert.equal(restored.waitingArmed, true);
  assert.equal(restored.waitingBayByRoute.route1?.bayLabel, 'Kolej Rafflesia — Main Foyer Bay');
  assert.equal(restored.stopRequestedByRoute.route1?.stopName, 'FAB');
  assert.equal(restored.acknowledgedOkuFlags.ramp, true);

  const fallback = loadSharedShuttleState('{invalid-json', 1_700_000_000_000);
  assert.equal(fallback.weather, 'clear');
  assert.equal(fallback.waitingArmed, false);
});




test('FCSIT and FENG snap to their distinct nearest stops, not FAB', () => {
  const fcsit = CAMPUS_PLACES.find((p) => p.id === 'fcsit');
  const feng = CAMPUS_PLACES.find((p) => p.id === 'feng');
  assert.ok(fcsit && feng);
  // Landmark-based snapping: FCSIT's coordinate sits nearest FSTS (~195m)
  // and FENG nearest BHEPA (~127m) on the Route 1 loop — never FAB.
  const fcsitLandmark = findLandmark('fcsit');
  const fengLandmark = findLandmark('feng');
  assert.ok(fcsitLandmark && fengLandmark);
  const fcsitSnap = snapToNearestStop(fcsitLandmark, 'route1');
  const fengSnap = snapToNearestStop(fengLandmark, 'route1');
  assert.ok(fcsitSnap && fengSnap);
  assert.notEqual(fcsitSnap.stopName, 'FAB');
  assert.notEqual(fengSnap.stopName, 'FAB');
  assert.equal(fcsitSnap.stopName, 'FSTS');
  assert.equal(fengSnap.stopName, 'BHEPA');
  assert.ok(fcsitSnap.distanceMetres < 300);
  assert.ok(fengSnap.distanceMetres < 200);
  // Place mappedStops follow their snapped stops.
  assert.equal(fcsit.mappedStops.route1, fcsitSnap.stopName);
  assert.equal(feng.mappedStops.route1, fengSnap.stopName);
  // Place mappedStops remain valid stop names on both routes.
  for (const place of CAMPUS_PLACES) {
    for (const routeId of ['route1', 'route2'] as const) {
      assert.ok(
        ROUTES[routeId].stops.includes(place.mappedStops[routeId]),
        `${place.id} -> ${place.mappedStops[routeId]} missing on ${routeId}`,
      );
    }
  }
});

test('exact stop coordinates and route sequences match the specification', () => {
  assert.equal(ROUTES.route1.stops.length, 11);
  assert.equal(ROUTES.route2.stops.length, 10);
  assert.deepEqual(ROUTES.route1.stops, [
    'Pusat Info',
    'FAB',
    'Perhentian Bas Allamanda',
    'Perhentian Bas Dahlia',
    'FSTS',
    'BHEPA',
    'Perhentian Lake View',
    'Perhentian Bas Cempaka',
    'BRC Bus Stop',
    'FAB (Return)',
    'Pusat Info (Terminal)',
  ]);
  assert.deepEqual(ROUTES.route2.stops, [
    'Rafflesia Bus Stop',
    'Asma Cake House',
    'Desa Ilmu 12',
    'Pusat Info',
    'Perhentian Bas Dahlia',
    'FSTS',
    'BHEPA',
    'Perhentian Lake View',
    'Perhentian Bas Cempaka',
    'Rafflesia Bus Stop (Return)',
  ]);
  // Every stop on both routes has exact coordinates registered.
  for (const routeId of ['route1', 'route2'] as const) {
    for (const stop of ROUTES[routeId].stops) {
      assert.ok(getStopCoords(stop), `missing coordinates for ${stop}`);
    }
  }
  // Terminal/return stops share their origin coordinates exactly.
  assert.deepEqual(
    getStopCoords('FAB (Return)'),
    getStopCoords('FAB'),
  );
  assert.deepEqual(
    getStopCoords('Pusat Info (Terminal)'),
    getStopCoords('Pusat Info'),
  );
  assert.deepEqual(
    getStopCoords('Rafflesia Bus Stop (Return)'),
    getStopCoords('Rafflesia Bus Stop'),
  );
  // Route 2 stops 5–9 (Dahlia..Cempaka) share Route 1 stops 4–8 coordinates.
  for (let i = 3; i <= 7; i++) {
    assert.deepEqual(getStopCoords(ROUTES.route2.stops[i + 1]), getStopCoords(ROUTES.route1.stops[i]));
  }
  // Lock exact verified WGS84 stop coordinates.
  const exactStops: Record<string, { lat: number; lng: number }> = {
    'Pusat Info': { lat: 1.4603123855574085, lng: 110.4539731433391 },
    FAB: { lat: 1.4682878344322023, lng: 110.44775021204065 },
    'Perhentian Bas Allamanda': { lat: 1.4724151778606047, lng: 110.43145451487423 },
    'Perhentian Bas Dahlia': { lat: 1.4738190329496654, lng: 110.42937799973338 },
    FSTS: { lat: 1.469800297616087, lng: 110.4281882856359 },
    BHEPA: { lat: 1.4667485543072112, lng: 110.42784994523495 },
    'Perhentian Lake View': { lat: 1.464744266740924, lng: 110.43059277656258 },
    'Perhentian Bas Cempaka': { lat: 1.4665351932634907, lng: 110.43182188817026 },
    'BRC Bus Stop': { lat: 1.4677700945552412, lng: 110.43639119276297 },
    'Rafflesia Bus Stop': { lat: 1.4466659446474421, lng: 110.45540594071244 },
    'Asma Cake House': { lat: 1.4517765760936772, lng: 110.45413986588449 },
    'Desa Ilmu 12': { lat: 1.4547371008575536, lng: 110.4554464407281 },
  };
  for (const [stop, coords] of Object.entries(exactStops)) {
    assert.deepEqual(getStopCoords(stop), coords, `stop coords mismatch for ${stop}`);
  }
});

test('nearest-stop snapping matches landmark geography', () => {
  // Cempaka college snaps to the Cempaka stop (a few metres away).
  const cempaka = snapToNearestStop(findLandmark('cempaka')!, 'route1');
  assert.ok(cempaka);
  assert.equal(cempaka.stopName, 'Perhentian Bas Cempaka');
  assert.ok(cempaka.distanceMetres < 100, `expected <100m, got ${cempaka.distanceMetres}`);

  // FEB snaps to Lake View (~86m — closest on the loop).
  const feb = snapToNearestStop(findLandmark('feb')!, 'route1');
  assert.ok(feb);
  assert.equal(feb.stopName, 'Perhentian Lake View');
  assert.ok(feb.distanceMetres < 150);

  // TAZ snaps to the BRC Bus Stop (~246m).
  const taz = snapToNearestStop(findLandmark('taz')!, 'route1');
  assert.ok(taz);
  assert.equal(taz.stopName, 'BRC Bus Stop');

  // Seroja College coordinate corrected: on-campus, near Pusat Info (~550m),
  // no outlier note.
  const seroja = findLandmark('seroja');
  assert.ok(seroja);
  assert.equal(seroja.note, undefined);
  const serojaSnap = snapToNearestStop(seroja, 'route1', seroja.note);
  assert.ok(serojaSnap);
  assert.equal(serojaSnap.stopName, 'Pusat Info');
  assert.ok(serojaSnap.distanceMetres < 700);

  // distanceMetres is a sane haversine: known pair FAB<->Pusat Info ~1.1km.
  const fab = getStopCoords('FAB')!;
  const pusat = getStopCoords('Pusat Info')!;
  const d = distanceMetres(fab, pusat);
  assert.ok(d > 1000 && d < 1300, `FAB<->Pusat Info distance unexpected: ${d}m`);

  // Zero distance for identical points.
  assert.equal(distanceMetres(fab, fab), 0);
});

test('shared stops list keeps rider and driver views in sync with the schematic', () => {
  // getRouteStops is the one shared source for rider, driver, and schematic.
  for (const routeId of ['route1', 'route2'] as const) {
    const shared = getRouteStops(routeId);
    assert.equal(shared.length, ROUTES[routeId].stops.length);
    assert.deepEqual(shared, ROUTES[routeId].stops);
    // Manifest keys cover exactly the shared stops — what the driver console
    // renders per stop equals what the rider stepper and schematic render.
    const manifestKeys = Object.keys(createInitialManifest(routeId)).sort();
    assert.deepEqual(manifestKeys, [...shared].sort());
  }
});

test('every stop on both routes has bay card details', () => {
  for (const routeId of ['route1', 'route2'] as const) {
    for (const stop of ROUTES[routeId].stops) {
      const info = getStopInfo(stop);
      assert.ok(info.landmark.EN.length > 0, `missing landmark for ${stop}`);
      assert.ok(info.shelter.EN.length > 0, `missing shelter note for ${stop}`);
    }
  }
});

test('isGibberishQuestion flags noise and passes real shuttle questions', () => {
  // Keyboard mash and noise.
  assert.equal(isGibberishQuestion('asdfjklqwezxcvbnm'), true);
  assert.equal(isGibberishQuestion('hghghg'), true);
  assert.equal(isGibberishQuestion('aaaa'), true);
  assert.equal(isGibberishQuestion('???'), true);
  assert.equal(isGibberishQuestion('x'), true);
  assert.equal(isGibberishQuestion(''), true);
  assert.equal(isGibberishQuestion('qwrty sdfgh zxcvb'), true);

  // Real questions in every supported language.
  assert.equal(isGibberishQuestion('Should I board now?'), false);
  assert.equal(isGibberishQuestion('Bila bas sampai Cempaka?'), false);
  assert.equal(isGibberishQuestion('下一班到我这站？'), false);
  assert.equal(isGibberishQuestion('متى تصل الحافلة التالية؟'), false);
  assert.equal(isGibberishQuestion('kuik bas kinek tok dok mana?'), false);
  assert.equal(
    isGibberishQuestion('Please plan the best step-by-step route for an OKU rider needing the ramp'),
    false,
  );
  // Plain conversational text stays unguarded (model handles it).
  assert.equal(isGibberishQuestion('hello there friend'), false);
  assert.equal(isGibberishQuestion('how does this app work'), false);
});

test('road path follows waypoints instead of straight chords', () => {
  for (const routeId of ['route1', 'route2'] as const) {
    const path = getRoadPath(routeId);
    const stops = ROUTES[routeId].stops;
    // The path must be longer than the stop count: intermediate waypoints
    // mean routes hug the campus roads instead of cutting across the lake.
    assert.ok(
      path.length > stops.length,
      `${routeId}: expected waypoints, got ${path.length} points for ${stops.length} stops`,
    );
    // Every stop coordinate appears on the path, in stop order.
    let cursor = 0;
    for (const stop of stops) {
      const c = getStopCoords(stop);
      assert.ok(c, `missing coords for ${stop}`);
      const found = path.findIndex(
        (p, i) => i >= cursor && p.lat === c.lat && p.lng === c.lng,
      );
      assert.ok(found !== -1, `${stop} missing from road path`);
      cursor = found + 1;
    }
    // No consecutive duplicate points.
    for (let i = 1; i < path.length; i++) {
      assert.ok(
        path[i].lat !== path[i - 1].lat || path[i].lng !== path[i - 1].lng,
        `duplicate point at ${i}`,
      );
      // Dense road-following geometry: no long straight-line chords cutting across campus.
      const gap = distanceMetres(path[i - 1], path[i]);
      assert.ok(
        gap <= 150,
        `${routeId}: segment ${i - 1}->${i} gap ${Math.round(gap)}m exceeds 150m chord limit`,
      );
    }

    // Every consecutive stop pair has explicit intermediate road waypoints.
    for (let i = 0; i < stops.length - 1; i++) {
      const key = `${stops[i]}->${stops[i + 1]}`;
      const mids = ROAD_WAYPOINTS[routeId][key];
      assert.ok(Array.isArray(mids) && mids.length >= 3, `${routeId}: missing dense waypoints for ${key}`);
    }
  }

  // Route 2 express return leg must follow full campus/expressway/Desa Ilmu road geometry
  // along the eastern corridor without cul-de-sac U-turns.
  const r2Return = ROAD_WAYPOINTS.route2['Perhentian Bas Cempaka->Rafflesia Bus Stop (Return)'];
  assert.ok(r2Return && r2Return.length >= 20);
  for (let i = 2; i < r2Return.length; i++) {
    assert.ok(
      r2Return[i].lat !== r2Return[i - 2].lat || r2Return[i].lng !== r2Return[i - 2].lng,
      `Route 2 return leg backtracks at index ${i}`,
    );
  }
});

test('all UNIMAS campus landmark coordinates match verified WGS84 values and snap accurately', () => {
  const expectedLandmarks: Record<string, { lat: number; lng: number }> = {
    feng: { lat: 1.467883, lng: 110.427952 },
    fcsit: { lat: 1.4682630773796381, lng: 110.42903870278089 },
    sakura: { lat: 1.4694411861869876, lng: 110.42990014963577 },
    cempaka: { lat: 1.4673098147326107, lng: 110.43218271210844 },
    'brc-water-bay': { lat: 1.4687991445118675, lng: 110.43415548273067 },
    brc: { lat: 1.466837163979664, lng: 110.43534112227921 },
    taz: { lat: 1.4657945785372428, lng: 110.43540404261411 },
    pitas: { lat: 1.47068532152891, lng: 110.43547914444306 },
    feb: { lat: 1.4640356245081445, lng: 110.4302756588151 },
    kenanga: { lat: 1.4655829022819107, lng: 110.45350696615348 },
    seroja: { lat: 1.459399, lng: 110.449112 },
    pavi: { lat: 1.468231403549109, lng: 110.43043735501573 },
    faca: { lat: 1.4641783412025955, lng: 110.4282931479952 },
    fsgk: { lat: 1.4641783412025955, lng: 110.4282931479952 },
    fssk: { lat: 1.4641783412025955, lng: 110.4282931479952 },
    flc: { lat: 1.4641783412025955, lng: 110.4282931479952 },
    detar: { lat: 1.4666919744937161, lng: 110.42606863895362 },
    'desa-ilmu-12': { lat: 1.4547371008575536, lng: 110.4554464407281 },
  };
  for (const [id, coords] of Object.entries(expectedLandmarks)) {
    const lm = findLandmark(id);
    assert.ok(lm, `missing landmark ${id}`);
    assert.equal(lm.lat, coords.lat, `${id} lat mismatch`);
    assert.equal(lm.lng, coords.lng, `${id} lng mismatch`);
  }

  // Nearest-stop snapping for newly added landmarks on both routes.
  const paviSnap = snapToNearestStop(findLandmark('pavi')!, 'route1');
  assert.equal(paviSnap?.stopName, 'Perhentian Bas Cempaka');
  assert.ok(paviSnap && paviSnap.distanceMetres < 300);

  for (const id of ['faca', 'fsgk', 'fssk', 'flc'] as const) {
    const snap = snapToNearestStop(findLandmark(id)!, 'route1');
    assert.equal(snap?.stopName, 'Perhentian Lake View');
    assert.ok(snap && snap.distanceMetres < 350);
  }

  const detarSnap = snapToNearestStop(findLandmark('detar')!, 'route1');
  assert.equal(detarSnap?.stopName, 'BHEPA');
  assert.ok(detarSnap && detarSnap.distanceMetres < 250);

  const di12Snap = snapToNearestStop(findLandmark('desa-ilmu-12')!, 'route2');
  assert.equal(di12Snap?.stopName, 'Desa Ilmu 12');
  assert.equal(di12Snap?.distanceMetres, 0);
});

test('computePixelBearingDeg points East/South/West/North along screen travel vector', () => {
  assert.equal(computePixelBearingDeg({ x: 0, y: 0 }, { x: 10, y: 0 }), 0);
  assert.equal(computePixelBearingDeg({ x: 0, y: 0 }, { x: 0, y: 10 }), 90);
  assert.equal(computePixelBearingDeg({ x: 0, y: 0 }, { x: -10, y: 0 }), 180);
  assert.equal(computePixelBearingDeg({ x: 0, y: 0 }, { x: 0, y: -10 }), -90);
});

test('getLegPhase and getReturnPhaseStartPathIndex split outbound vs return legs', () => {
  assert.equal(getLegPhase(ROUTES.route1.stops, 0), 'outbound');
  assert.equal(getLegPhase(ROUTES.route1.stops, 7), 'outbound');
  assert.equal(getLegPhase(ROUTES.route1.stops, 8), 'return');
  assert.equal(getLegPhase(ROUTES.route1.stops, 9), 'return');

  assert.equal(getLegPhase(ROUTES.route2.stops, 0), 'outbound');
  assert.equal(getLegPhase(ROUTES.route2.stops, 7), 'outbound');
  assert.equal(getLegPhase(ROUTES.route2.stops, 8), 'return');

  for (const routeId of ['route1', 'route2'] as const) {
    const path = getRoadPath(routeId);
    const stopIndices = computeStopPathIndices(ROUTES[routeId].stops, path);
    const retIdx = getReturnPhaseStartPathIndex(ROUTES[routeId].stops, stopIndices);
    assert.ok(retIdx > 0 && retIdx < path.length - 1, `${routeId}: invalid return split ${retIdx}`);
  }
});

test('resolveStopMarkerPosition anchors ALL stops on exact coordinates (no lat/lng drift)', () => {
  const base = getStopCoords('FAB')!;
  const primary = resolveStopMarkerPosition(base, 0);
  assert.deepEqual(primary, base);

  // Duplicate return/terminal stops (FAB Return, Pusat Info Terminal,
  // Rafflesia Return) must stay on the SAME exact coordinates — visual
  // separation is a CSS pixel offset (.nl-marker-dup), never a geography
  // shift that would drop pins into the forest/river (Sungai Rengit drift).
  const dup1 = resolveStopMarkerPosition(base, 1);
  const dup2 = resolveStopMarkerPosition(base, 2);
  assert.deepEqual(dup1, base);
  assert.deepEqual(dup2, base);
});

test('roadSegmentBetween resolves return and terminal stops by index without wrapping', () => {
  for (const routeId of ['route1', 'route2'] as const) {
    const route = ROUTES[routeId];
    const path = getRoadPath(routeId);
    const stopIndices = computeStopPathIndices(route.stops, path);
    assert.equal(stopIndices.length, route.stops.length);

    // Every consecutive forward leg including final (Return/Terminal) legs stays strictly monotonic.
    for (let i = 0; i < route.stops.length - 1; i++) {
      assert.ok(
        stopIndices[i + 1] > stopIndices[i],
        `${routeId}: stop index ${i + 1} (${stopIndices[i + 1]}) not after ${i} (${stopIndices[i]})`,
      );
      const leg = roadSegmentBetween(route, i, i + 1, stopIndices, path);
      assert.ok(leg.length >= 2, `${routeId}: empty leg ${i}->${i + 1}`);
      assert.equal(leg.length, stopIndices[i + 1] - stopIndices[i] + 1);
    }
  }
});

test('loadCachedRoutes rejects stale legacy stop names and bumps storage key', () => {
  assert.equal(ROUTE_CACHE_STORAGE_KEY, 'ngabas_lok_route_cache_v2');

  const staleLegacy = {
    routes: {
      route1: {
        ...ROUTES.route1,
        stops: [
          'Pusat Info',
          'FAB',
          'Perhentian bas (Allamanda)',
          'Perhentian Bas (Cempaka)',
          'Perhentian Water Tower (BRC)',
        ],
      },
      route2: {
        ...ROUTES.route2,
        stops: [
          'Kolej Rafflesia',
          'Hadapan Asma Cake House',
          'Lorong 8 Desa Ilmu',
          'BHEPA',
          'Perhentian Lake View',
          'FAB',
        ],
      },
    },
    places: CAMPUS_PLACES,
    cachedAt: 1_700_000_000_000,
  };
  assert.equal(loadCachedRoutes(JSON.stringify(staleLegacy)), null);

  const valid = {
    routes: ROUTES,
    places: CAMPUS_PLACES,
    cachedAt: 1_700_000_000_000,
  };
  const loaded = loadCachedRoutes(JSON.stringify(valid));
  assert.ok(loaded);
  assert.deepEqual(loaded.routes.route2.stops, ROUTES.route2.stops);
});
