export type Language = 'EN' | 'BM' | 'Sarawak' | 'AR' | 'ZH';

export type ViewMode = 'rider' | 'driver';

export type RiderTab = 'live' | 'pass';

export type RiderRole = 'student' | 'visitor';

export type DayType = 'monThu' | 'fri' | 'satSun';

export type RouteId = 'route1' | 'route2';

export type StopCategory = 'college' | 'faculty' | 'other';

export type WeatherStatus = 'clear' | 'rain';

export type BusCondition = 'ac_optimal' | 'ac_weak' | 'backup_bus';

export type CrowdLevel = 'low' | 'moderate' | 'full';

export type OkuIssueType = 'ramp' | 'visual' | 'ac_issue';

export interface RouteDefinition {
  id: RouteId;
  code: string;
  name: Record<Language, string>;
  subtitle: Record<Language, string>;
  accentHex: string;
  stops: string[];
  timetables: Record<DayType, string[]>;
  footnote?: Record<Language, string>;
}

export interface CampusPlace {
  id: string;
  name: string;
  category: StopCategory;
  bays: string[];
  mappedStops: Record<RouteId, string>;
}

/** WGS84 latitude/longitude in decimal degrees. */
export interface LatLng {
  lat: number;
  lng: number;
}

/** A named campus landmark used for nearest-stop snapping. */
export interface CampusLandmark extends LatLng {
  id: string;
  name: string;
  /** Optional free-text note; used to flag outliers like Seroja. */
  note?: string;
}

export interface StopManifestEntry {
  boarding: number;
  dropOff: number;
  rampNeeded: boolean;
  visualAlert: boolean;
  acIssue: boolean;
}

export interface VisitorPass {
  id: string;
  code: string;
  routeId: RouteId;
  issuedAt: number;
  expiresAt: number;
  source: 'promo' | 'qr_scan';
}

export interface BusState {
  currentStopIndex: number;
  crowd: CrowdLevel;
  condition: BusCondition;
}

export interface AlarmState {
  active: boolean;
  reason: 'dropoff' | 'manual_test' | 'driver_alert';
  stopName: string;
  bayName: string;
  routeId: RouteId;
}

export interface DriverOkuAlert {
  id: OkuIssueType;
  issueTitle: string;
  routeId: RouteId;
  bayContext: string;
  detailMessage: string;
  acknowledged: boolean;
}

export interface BayRequestMarker {
  stopName: string;
  bayLabel: string;
}

export interface SharedShuttleState {
  activeRouteId: RouteId;
  dayType: DayType;
  weather: WeatherStatus;
  busStates: Record<RouteId, BusState>;
  pickupPlaceId: string;
  pickupBay: string;
  dropoffPlaceId: string;
  dropoffBay: string;
  waitingArmed: boolean;
  waitingBayByRoute: Record<RouteId, BayRequestMarker | null>;
  dropoffAlarmArmed: boolean;
  stopRequestedByRoute: Record<RouteId, BayRequestMarker | null>;
  manifests: Record<RouteId, Record<string, StopManifestEntry>>;
  okuFlags: Record<OkuIssueType, boolean>;
  acknowledgedOkuFlags: Record<OkuIssueType, boolean>;
  issuedPasses: VisitorPass[];
}


