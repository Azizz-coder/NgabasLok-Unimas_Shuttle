import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMPUS_PLACES,
  ROUTES,
  createInitialManifest,
  getRouteStops,
  getStopInfo,
} from '../data/shuttleData';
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




test('FCSIT and FENG map to their own distinct stops, not FAB', () => {
  const fcsit = CAMPUS_PLACES.find((p) => p.id === 'fcsit');
  const feng = CAMPUS_PLACES.find((p) => p.id === 'feng');
  assert.ok(fcsit && feng);
  assert.equal(fcsit.mappedStops.route1, 'FCSIT');
  assert.equal(fcsit.mappedStops.route2, 'FCSIT');
  assert.equal(feng.mappedStops.route1, 'FENG');
  assert.equal(feng.mappedStops.route2, 'FENG');
  assert.notEqual(fcsit.mappedStops.route1, feng.mappedStops.route1);
  assert.ok(ROUTES.route1.stops.includes('FCSIT'));
  assert.ok(ROUTES.route1.stops.includes('FENG'));
  assert.ok(ROUTES.route2.stops.includes('FCSIT'));
  assert.ok(ROUTES.route2.stops.includes('FENG'));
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
