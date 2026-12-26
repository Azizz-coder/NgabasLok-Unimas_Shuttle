import { createInitialManifest, VALID_PROMO_CODES } from '../data/shuttleData';
import type {
  CrowdLevel,
  DriverOkuAlert,
  Language,
  OkuIssueType,
  RouteId,
  SharedShuttleState,
  VisitorPass,
  WeatherStatus,
} from '../types/shuttle';

export function advanceBusStop(currentIndex: number, totalStops: number): number {
  if (totalStops <= 0) return 0;
  return (currentIndex + 1) % totalStops;
}

export function getStopsRemaining(
  currentIndex: number,
  targetIndex: number,
  totalStops: number,
): number {
  if (totalStops <= 0 || currentIndex < 0 || targetIndex < 0) return 0;
  if (targetIndex >= currentIndex) {
    return targetIndex - currentIndex;
  }
  return totalStops - currentIndex + targetIndex;
}

export function calculateEtaMinutes(
  currentIndex: number,
  targetIndex: number,
  totalStops: number,
  weather: WeatherStatus,
): number {
  const stopsAway = getStopsRemaining(currentIndex, targetIndex, totalStops);
  const baseMinutes = stopsAway === 0 ? 1 : stopsAway * 3;
  const rainDelay = weather === 'rain' ? 6 : 0;
  return baseMinutes + rainDelay;
}

export function getCrowdMetrics(crowd: CrowdLevel): {
  count: number;
  capacity: number;
  percent: number;
} {
  const capacity = 30;
  if (crowd === 'low') return { count: 9, capacity, percent: 30 };
  if (crowd === 'moderate') return { count: 16, capacity, percent: 53 };
  return { count: 29, capacity, percent: 97 };
}

export function shouldTriggerDropOffAlarm(
  alarmArmed: boolean,
  currentStopName: string,
  targetMappedStopName: string,
): boolean {
  if (!alarmArmed) return false;
  return currentStopName.trim().toLowerCase() === targetMappedStopName.trim().toLowerCase();
}

export function validatePromoCode(rawCode: string): string | null {
  const normalized = rawCode.trim().toUpperCase();
  if ((VALID_PROMO_CODES as readonly string[]).includes(normalized)) {
    return normalized;
  }
  return null;
}

export function createVisitorPass(
  code: string,
  routeId: RouteId,
  source: 'promo' | 'qr_scan',
  nowMs: number,
): VisitorPass {
  const suffix = Math.floor(1000 + (nowMs % 9000));
  return {
    id: `NL-${suffix}`,
    code,
    routeId,
    issuedAt: nowMs,
    expiresAt: nowMs + 4 * 60 * 60 * 1000,
    source,
  };
}

export function verifyVisitorPass(
  passIdInput: string,
  passes: VisitorPass[],
  nowMs: number,
): { valid: boolean; pass?: VisitorPass } {
  const normalized = passIdInput.trim().toUpperCase();
  if (!normalized) return { valid: false };
  const match = passes.find((p) => p.id.toUpperCase() === normalized);
  if (!match) return { valid: false };
  if (match.expiresAt <= nowMs) return { valid: false, pass: match };
  return { valid: true, pass: match };
}

export function parseTimetableTimeToMinutes(slot: string): number | null {
  const clean = slot.replace('*', '').trim().toLowerCase();
  const match = clean.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3];
  if (period === 'pm' && hours !== 12) hours += 12;
  if (period === 'am' && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

export function getNextDepartureSlot(schedule: string[], currentMinutesOfDay: number): string {
  if (schedule.length === 0) return '—';
  for (const slot of schedule) {
    const mins = parseTimetableTimeToMinutes(slot);
    if (mins !== null && mins >= currentMinutesOfDay) {
      return slot;
    }
  }
  return schedule[0];
}

export function buildSmartFallbackReply(
  prompt: string,
  context: {
    routeLabel: string;
    currentStop: string;
    pickupPlace: string;
    dropoffPlace: string;
    etaMinutes: number;
    crowdCount: number;
    weather: WeatherStatus;
    nextDeparture: string;
  },
  lang: Language,
): string {
  const lower = prompt.toLowerCase();
  const isRain = context.weather === 'rain';
  const seatsLeft = Math.max(0, 30 - context.crowdCount);

  const replies: Record<Language, { board: string; translate: string; next: string }> = {
    EN: {
      board: `${seatsLeft > 2 ? 'Yes, board now!' : 'Bus is nearly full.'} ${context.routeLabel} is at ${context.currentStop} (${context.crowdCount}/30 riders, ETA ${context.etaMinutes} mins${isRain ? ', +6 min Sarawak rain delay' : ''}).`,
      translate: `Alert (${context.routeLabel}): Bus at ${context.currentStop}, arriving at ${context.pickupPlace} in ${context.etaMinutes} mins. ${isRain ? 'Heavy rain delay active (+6 mins).' : 'Clear weather.'}`,
      next: `Next scheduled departure is ${context.nextDeparture}. Live bus reaches ${context.pickupPlace} in ~${context.etaMinutes} mins for ${context.dropoffPlace}.`,
    },
    BM: {
      board: `${seatsLeft > 2 ? 'Ya, naik sekarang!' : 'Bas hampir penuh.'} ${context.routeLabel} berada di ${context.currentStop} (${context.crowdCount}/30 penumpang, anggaran ${context.etaMinutes} minit${isRain ? ', kelewatan hujan +6 minit' : ''}).`,
      translate: `Amaran (${context.routeLabel}): Bas di ${context.currentStop}, tiba di ${context.pickupPlace} dalam ${context.etaMinutes} minit. ${isRain ? 'Hujan lebat (+6 minit).' : 'Cuaca cerah.'}`,
      next: `Peberangkatan berjadual seterusnya ialah ${context.nextDeparture}. Bas tiba di ${context.pickupPlace} dalam ~${context.etaMinutes} minit ke ${context.dropoffPlace}.`,
    },
    Sarawak: {
      board: `${seatsLeft > 2 ? 'Au, naik jak kinek!' : 'Bas dah hampir penuh.'} ${context.routeLabel} kinek di ${context.currentStop} (${context.crowdCount}/30 orang, anggaran ${context.etaMinutes} minit${isRain ? ', lambat ujan +6 minit' : ''}).`,
      translate: `Info Bas (${context.routeLabel}): Bas di ${context.currentStop}, sampai ${context.pickupPlace} dalam ${context.etaMinutes} minit. ${isRain ? 'Ujan lebat (+6 minit).' : 'Ari cerah.'}`,
      next: `Bas seterusnya jalan pukul ${context.nextDeparture}. Bas kinek tok sampai ${context.pickupPlace} dalam ~${context.etaMinutes} minit mok ke ${context.dropoffPlace}.`,
    },
    AR: {
      board: `${seatsLeft > 2 ? 'نعم، اركب الآن!' : 'الحافلة شبه ممتلئة.'} ${context.routeLabel} في ${context.currentStop} (${context.crowdCount}/30 راكباً، الوصول خلال ${context.etaMinutes} دقائق${isRain ? '، تأخير أمطار +6 دقائق' : ''}).`,
      translate: `تنبيه (${context.routeLabel}): الحافلة في ${context.currentStop}، وتصل إلى ${context.pickupPlace} خلال ${context.etaMinutes} دقائق. ${isRain ? 'أمطار غزيرة (+6 دقائق).' : 'الطقس صافٍ.'}`,
      next: `المغادرة المجدولة التالية في ${context.nextDeparture}. تصل الحافلة إلى ${context.pickupPlace} خلال ~${context.etaMinutes} دقائق نحو ${context.dropoffPlace}.`,
    },
    ZH: {
      board: `${seatsLeft > 2 ? '可以，建议现在乘车！' : '车厢接近满员。'}${context.routeLabel} 目前位于 ${context.currentStop}（${context.crowdCount}/30 人，预计 ${context.etaMinutes} 分钟${isRain ? '，含砂拉越暴雨延误 +6 分钟' : ''}）。`,
      translate: `实时提醒（${context.routeLabel}）：校巴在 ${context.currentStop}，约 ${context.etaMinutes} 分钟到达 ${context.pickupPlace}。${isRain ? '暴雨延误 +6 分钟。' : '天气晴朗。'}`,
      next: `下一班发车时间为 ${context.nextDeparture}。实时校巴约 ${context.etaMinutes} 分钟后抵达 ${context.pickupPlace}，前往 ${context.dropoffPlace}。`,
    },
  };

  if (lower.includes('translate') || lower.includes('terjemah') || lower.includes('alih') || lower.includes('ترجم') || lower.includes('翻译')) {
    return replies[lang].translate;
  }
  if (lower.includes('next') || lower.includes('when') || lower.includes('bila') || lower.includes('seterus') || lower.includes('التال') || lower.includes('下一班')) {
    return replies[lang].next;
  }
  return replies[lang].board;
}

export function shouldAutoEnableVoice(search: string): boolean {
  try {
    const params = new URLSearchParams(search);
    return params.get('voice') === '1';
  } catch {
    return false;
  }
}

/**
 * Lightweight gibberish/off-topic guard for the shuttle AI helper. Flags
 * random keyboard mash, very short noise, and messages that carry no
 * recognizable word or shuttle-related keyword, so nonsense inputs get an
 * honest redirect with quick prompt chips instead of a canned template.
 */
const SHUTTLE_KEYWORDS = [
  'bus', 'bas', 'shuttle', 'naik', 'turun', 'stop', 'hentian', 'perhentian',
  'route', 'laluan', 'eta', 'tiba', 'sampai', 'bila', 'when', 'next',
  'board', 'seats', 'kerusi', 'full', 'penuh', 'crowd', 'rain', 'hujan',
  'weather', 'cuaca', 'oku', 'ramp', 'wheelchair', 'priority', 'female',
  'muslimah', 'walk', 'jalan', 'kampus', 'campus', 'unimas', 'fab', 'fcsit',
  'feng', 'bhepa', 'fsts', 'cempaka', 'dahlia', 'allamanda', 'rafflesia',
  'pusat info', 'terminal', 'translate', 'terjemah', 'alih', 'jadual',
  'schedule', 'timetable', 'alight', 'drop', 'pick', 'pusing', 'loop',
  'kolej', 'college', 'fakulti', 'faculty', 'bas', '慢', '车', '路线',
  '站', '几', '点', '下', '上', 'حافلة', 'موعد', 'محطة', 'التالي',
] as const;

// Latin letters / words with vowels — real words almost always have one.
const HAS_WORD_PATTERN = /[a-zA-Z\u00C0-\u024F]{2,}|[ае-яАЕ-Я]/;
const HAS_VOWEL = /[aeiouAEIOU\u00E0-\u024F]/;

export function isGibberishQuestion(input: string): boolean {
  const text = input.trim();
  if (text.length < 3) return true;

  const lower = text.toLowerCase();

  // Any shuttle/campus keyword means it is on-topic, however short.
  if (SHUTTLE_KEYWORDS.some((k) => lower.includes(k))) return false;

  const lettersOnly = text.replace(/[^\p{L}\p{N}\s]/gu, '');
  const words = lettersOnly.split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;

  // Repeated single character runs ("aaaa", "h h h h").
  if (/^(.)\1+$/.test(lettersOnly.replace(/\s/g, ''))) return true;

  // Single "word": keyboard mash has a very low vowel ratio and no
  // recognisable word shape ("asdfjklqwezxcvbnm" ~1/16 vowels).
  if (words.length === 1) {
    const w = words[0];
    const vowels = (w.match(/[aeiouAEIOU\u00E0-\u024F]/g) ?? []).length;
    if (w.length >= 12 && vowels / w.length < 0.2) return true;
    // Short single tokens with no vowel and no keyword: likely noise ("hghj").
    if (w.length <= 6 && vowels === 0) return true;
  }

  // Ratio of recognizable multi-char words: mostly non-words = gibberish.
  const wordish = words.filter((w) => w.length >= 2 && HAS_VOWEL.test(w)).length;
  if (words.length >= 3 && wordish / words.length < 0.34) return true;

  return false;
}

export function buildSpokenShuttleSummary(
  context: {
    routeLabel: string;
    currentStop: string;
    pickupLabel: string;
    etaMinutes: number;
    nextDeparture: string;
    crowdCount: number;
    crowdCapacity: number;
    crowdStatusLabel: string;
    weather: WeatherStatus;
  },
  lang: Language,
): string {
  const isRain = context.weather === 'rain';
  const templates: Record<Language, string> = {
    EN: `${context.routeLabel}. Bus is currently at ${context.currentStop}. Next bus ETA to ${context.pickupLabel} is ${context.etaMinutes} minutes, next departure ${context.nextDeparture}. Live crowd status: ${context.crowdCount} of ${context.crowdCapacity} riders, ${context.crowdStatusLabel}.${isRain ? ' Heavy rain delay of 6 minutes active.' : ''}`,
    BM: `${context.routeLabel}. Bas kini di ${context.currentStop}. Anggaran masa tiba ke ${context.pickupLabel} ialah ${context.etaMinutes} minit, peberangkatan seterusnya ${context.nextDeparture}. Status kepadatan: ${context.crowdCount} daripada ${context.crowdCapacity} penumpang, ${context.crowdStatusLabel}.${isRain ? ' Kelewatan hujan lebat 6 minit aktif.' : ''}`,
    Sarawak: `${context.routeLabel}. Bas kinek di ${context.currentStop}. Anggaran sampai ke ${context.pickupLabel} ialah ${context.etaMinutes} minit, bas seterusnya jalan pukul ${context.nextDeparture}. Penuh ka sik: ${context.crowdCount} dari ${context.crowdCapacity} orang, ${context.crowdStatusLabel}.${isRain ? ' Ada lambat ujan 6 minit.' : ''}`,
    AR: `${context.routeLabel}. الحافلة الآن في ${context.currentStop}. الوقت المتوقع للوصول إلى ${context.pickupLabel} هو ${context.etaMinutes} دقائق، والمغادرة التالية ${context.nextDeparture}. حالة الازدحام: ${context.crowdCount} من أصل ${context.crowdCapacity} راكباً، ${context.crowdStatusLabel}.${isRain ? ' يوجد تأخير أمطار 6 دقائق.' : ''}`,
    ZH: `${context.routeLabel}。校巴当前位于 ${context.currentStop}。预计 ${context.etaMinutes} 分钟后抵达 ${context.pickupLabel}，下一班发车 ${context.nextDeparture}。车厢拥挤度：${context.crowdCount} / ${context.crowdCapacity} 位乘客，${context.crowdStatusLabel}。${isRain ? '暴雨延误 6 分钟生效中。' : ''}`,
  };
  return templates[lang];
}

export function buildActiveOkuAlerts(params: {
  okuFlags: Record<OkuIssueType, boolean>;
  acknowledgedOkuFlags?: Record<OkuIssueType, boolean>;
  routeId: RouteId;
  pickupBayContext: string;
  dropoffBayContext: string;
  titles?: {
    ramp: string;
    visual: string;
    ac_issue: string;
  };
  messages: {
    rampPrefix: string;
    visualPrefix: string;
    acPrefix: string;
  };
}): DriverOkuAlert[] {
  const alerts: DriverOkuAlert[] = [];
  const ack = params.acknowledgedOkuFlags ?? { ramp: false, visual: false, ac_issue: false };
  const titles = params.titles ?? {
    ramp: 'Priority Seat / Ramp Needed',
    visual: 'Visual Stop Alert',
    ac_issue: 'AC Not Cold / Bus Issue',
  };

  if (params.okuFlags.ramp) {
    alerts.push({
      id: 'ramp',
      issueTitle: titles.ramp,
      routeId: params.routeId,
      bayContext: params.pickupBayContext,
      detailMessage: `${params.messages.rampPrefix} ${params.pickupBayContext}`,
      acknowledged: ack.ramp,
    });
  }
  if (params.okuFlags.visual) {
    alerts.push({
      id: 'visual',
      issueTitle: titles.visual,
      routeId: params.routeId,
      bayContext: params.dropoffBayContext,
      detailMessage: `${params.messages.visualPrefix} ${params.dropoffBayContext}`,
      acknowledged: ack.visual,
    });
  }
  if (params.okuFlags.ac_issue) {
    alerts.push({
      id: 'ac_issue',
      issueTitle: titles.ac_issue,
      routeId: params.routeId,
      bayContext: params.pickupBayContext,
      detailMessage: `${params.messages.acPrefix} ${params.pickupBayContext}`,
      acknowledged: ack.ac_issue,
    });
  }
  return alerts;
}

export const SHARED_STATE_STORAGE_KEY = 'ngabas_lok_shared_state_v1';

export function createDefaultSharedShuttleState(nowMs = Date.now()): SharedShuttleState {
  return {
    activeRouteId: 'route1',
    dayType: 'monThu',
    weather: 'clear',
    busStates: {
      route1: { currentStopIndex: 8, crowd: 'moderate', condition: 'ac_optimal' },
      route2: { currentStopIndex: 0, crowd: 'low', condition: 'ac_optimal' },
    },
    pickupPlaceId: 'rafflesia',
    pickupBay: 'Main Foyer Bay',
    dropoffPlaceId: 'fcsit',
    dropoffBay: 'Block A Bus Stop',
    waitingArmed: false,
    waitingBayByRoute: { route1: null, route2: null },
    dropoffAlarmArmed: false,
    stopRequestedByRoute: { route1: null, route2: null },
    manifests: {
      route1: createInitialManifest('route1'),
      route2: createInitialManifest('route2'),
    },
    okuFlags: {
      ramp: false,
      visual: false,
      ac_issue: false,
    },
    acknowledgedOkuFlags: {
      ramp: false,
      visual: false,
      ac_issue: false,
    },
    issuedPasses: [createVisitorPass('DEVFEST26', 'route1', 'promo', nowMs)],
  };
}

export function loadSharedShuttleState(rawJson: string | null, nowMs = Date.now()): SharedShuttleState {
  const defaults = createDefaultSharedShuttleState(nowMs);
  if (!rawJson) return defaults;
  try {
    const parsed = JSON.parse(rawJson) as Partial<SharedShuttleState>;
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      ...defaults,
      ...parsed,
      busStates: {
        route1: parsed.busStates?.route1 ?? defaults.busStates.route1,
        route2: parsed.busStates?.route2 ?? defaults.busStates.route2,
      },
      waitingBayByRoute: {
        route1: parsed.waitingBayByRoute?.route1 ?? null,
        route2: parsed.waitingBayByRoute?.route2 ?? null,
      },
      stopRequestedByRoute: {
        route1: parsed.stopRequestedByRoute?.route1 ?? null,
        route2: parsed.stopRequestedByRoute?.route2 ?? null,
      },
      manifests: {
        route1: parsed.manifests?.route1 ?? defaults.manifests.route1,
        route2: parsed.manifests?.route2 ?? defaults.manifests.route2,
      },
      okuFlags: {
        ...defaults.okuFlags,
        ...(parsed.okuFlags ?? {}),
      },
      acknowledgedOkuFlags: {
        ...defaults.acknowledgedOkuFlags,
        ...(parsed.acknowledgedOkuFlags ?? {}),
      },
      issuedPasses: Array.isArray(parsed.issuedPasses) && parsed.issuedPasses.length > 0
        ? parsed.issuedPasses
        : defaults.issuedPasses,
    };
  } catch {
    return defaults;
  }
}



