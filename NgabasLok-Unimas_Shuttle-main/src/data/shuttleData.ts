import type { CampusPlace, RouteDefinition, RouteId, StopManifestEntry } from '../types/shuttle';

export const ROUTES: Record<RouteId, RouteDefinition> = {
  route1: {
    id: 'route1',
    code: 'L1',
    accentHex: '#F4C430',
    name: {
      EN: 'Route 1 — Dalam Kampus Loop',
      BM: 'Laluan 1 — Pusingan Dalam Kampus',
      Sarawak: 'Laluan 1 — Pusing Dalam Kampus',
      AR: 'المسار 1 — حلقة داخل الحرم الجامعي',
      ZH: '1号线 — 校内环线',
    },
    subtitle: {
      EN: 'Pusat Info · FAB · Allamanda · Dahlia · FSTS · BHEPA · Cempaka · BRC',
      BM: 'Pusat Info · FAB · Allamanda · Dahlia · FSTS · BHEPA · Cempaka · BRC',
      Sarawak: 'Pusat Info · FAB · Allamanda · Dahlia · FSTS · BHEPA · Cempaka · BRC',
      AR: 'مركز المعلومات · FAB · ألاماندا · داليا · FSTS · BHEPA · تشيمباكا · BRC',
      ZH: '信息中心 · FAB · Allamanda · Dahlia · FSTS · BHEPA · Cempaka · BRC',
    },
    stops: [
      'Pusat Info',
      'FAB',
      'Perhentian bas (Allamanda)',
      'Perhentian bas (Dahlia)',
      'FSTS',
      'BHEPA',
      'Perhentian Lake View',
      'Perhentian Bas (Cempaka)',
      'Perhentian Water Tower (BRC)',
      'FAB (Return)',
      'Pusat Info (Terminal)',
    ],
    timetables: {
      monThu: ['07:00 am', '07:30 am', '09:00 am', '11:30 am', '01:00 pm', '04:30 pm', '05:30 pm', '07:00 pm', '10:00 pm'],
      fri: ['07:00 am', '07:30 am', '09:00 am', '11:30 am', '02:00 pm', '04:30 pm', '05:30 pm', '07:00 pm', '10:00 pm'],
      satSun: ['08:00 am', '10:00 am', '01:00 pm', '04:30 pm', '07:00 pm', '09:30 pm'],
    },
    footnote: {
      EN: 'Friday midday trip shifts from 01:00 pm to 02:00 pm for Friday prayers.',
      BM: 'Trip tengah hari Jumaat berlepas jam 02:00 pm menggantikan 01:00 pm.',
      Sarawak: 'Ari Jumaat bas tengah ari jalan pukul 02:00 pm ganti 01:00 pm.',
      AR: 'تتحول رحلة الجمعة من 01:00 مساءً إلى 02:00 مساءً لصلاة الجمعة.',
      ZH: '周五午间班次由下午 01:00 调整为 02:00。',
    },
  },
  route2: {
    id: 'route2',
    code: 'L2',
    accentHex: '#3B5BDB',
    name: {
      EN: 'Route 2 — Kolej Rafflesia & Desa Ilmu Loop',
      BM: 'Laluan 2 — Kolej Rafflesia & Desa Ilmu',
      Sarawak: 'Laluan 2 — Kolej Rafflesia & Desa Ilmu',
      AR: 'المسار 2 — كلية رافليسيا وديسا علمو',
      ZH: '2号线 — Rafflesia宿舍与Desa Ilmu环线',
    },
    subtitle: {
      EN: 'Rafflesia · Asma Cake House · Lorong 8 Desa Ilmu · BHEPA · Cempaka · BRC · FAB',
      BM: 'Rafflesia · Asma Cake House · Lorong 8 Desa Ilmu · BHEPA · Cempaka · BRC · FAB',
      Sarawak: 'Rafflesia · Asma Cake House · Lorong 8 Desa Ilmu · BHEPA · Cempaka · BRC · FAB',
      AR: 'رافليسيا · أسما كيك هاوس · لورونغ 8 · BHEPA · تشيمباكا · BRC · FAB',
      ZH: 'Rafflesia · Asma Cake House · Lorong 8 Desa Ilmu · BHEPA · Cempaka · BRC · FAB',
    },
    stops: [
      'Kolej Rafflesia',
      'Hadapan Asma Cake House',
      'Lorong 8 Desa Ilmu',
      'BHEPA',
      'Perhentian Lake View',
      'Perhentian Bas (Cempaka)',
      'Perhentian Water Tower (BRC)',
      'FAB',
      'Kolej Rafflesia (Return)',
    ],
    timetables: {
      monThu: ['06:40 am*', '07:30 am', '09:00 am', '11:30 am', '01:00 pm', '04:30 pm*', '06:00 pm*', '08:00 pm', '10:00 pm'],
      fri: ['06:40 am*', '07:30 am', '09:00 am', '11:30 am', '02:00 pm', '04:30 pm*', '06:00 pm*', '08:00 pm', '10:00 pm'],
      satSun: ['08:00 am', '11:00 am', '02:00 pm', '05:00 pm', '08:00 pm', '10:00 pm'],
    },
    footnote: {
      EN: '* Peak commuter express loop connecting Kolej Rafflesia and Desa Ilmu.',
      BM: '* Laluan ekspres waktu puncak menghubungkan Kolej Rafflesia & Desa Ilmu.',
      Sarawak: '* Trip puncak dari Kolej Rafflesia ngan Desa Ilmu.',
      AR: '* رحلات الذروة التي تربط كلية رافليسيا وديسا علمو.',
      ZH: '* 标星班次为连接 Rafflesia 宿舍与 Desa Ilmu 的高峰快线。',
    },
  },
};

export const CAMPUS_PLACES: CampusPlace[] = [
  // Colleges
  {
    id: 'rafflesia',
    name: 'Kolej Rafflesia',
    category: 'college',
    bays: ['Main Foyer Bay', 'Block A Bus Stop', 'East Gate'],
    mappedStops: { route1: 'Pusat Info', route2: 'Kolej Rafflesia' },
  },
  {
    id: 'cempaka',
    name: 'Kolej Cempaka',
    category: 'college',
    bays: ['Main Foyer Bay', 'Cempaka Shelter', 'Lake Link Bay'],
    mappedStops: { route1: 'Perhentian Bas (Cempaka)', route2: 'Perhentian Bas (Cempaka)' },
  },
  {
    id: 'bungaraya',
    name: 'Kolej Bunga Raya (BRC)',
    category: 'college',
    bays: ['Water Tower Bay', 'Main Foyer Bay', 'East Gate'],
    mappedStops: { route1: 'Perhentian Water Tower (BRC)', route2: 'Perhentian Water Tower (BRC)' },
  },
  {
    id: 'kenanga',
    name: 'Kolej Kenanga',
    category: 'college',
    bays: ['Block A Bus Stop', 'Lake View Bay'],
    mappedStops: { route1: 'Perhentian Lake View', route2: 'Perhentian Lake View' },
  },
  {
    id: 'kasturi',
    name: 'Kolej Kasturi',
    category: 'college',
    bays: ['Main Foyer Bay', 'East Gate'],
    mappedStops: { route1: 'Perhentian Bas (Cempaka)', route2: 'Perhentian Bas (Cempaka)' },
  },
  {
    id: 'taz',
    name: 'Kolej Tun Ahmad Zaidi (TAZ)',
    category: 'college',
    bays: ['Main Foyer Bay', 'Water Tower Link'],
    mappedStops: { route1: 'Perhentian Water Tower (BRC)', route2: 'Perhentian Water Tower (BRC)' },
  },
  {
    id: 'allamanda',
    name: 'Kolej Allamanda',
    category: 'college',
    bays: ['Allamanda Bus Bay', 'Block A Bus Stop'],
    mappedStops: { route1: 'Perhentian bas (Allamanda)', route2: 'FAB' },
  },
  {
    id: 'sakura',
    name: 'Kolej Sakura',
    category: 'college',
    bays: ['Dahlia / Sakura Bay', 'East Gate'],
    mappedStops: { route1: 'Perhentian bas (Dahlia)', route2: 'Hadapan Asma Cake House' },
  },
  // Faculties
  {
    id: 'fcsit',
    name: 'FCSIT (Computer Science)',
    category: 'faculty',
    bays: ['Main Foyer Bay', 'Block A Bus Stop', 'FAB Link Shelter'],
    mappedStops: { route1: 'FAB', route2: 'FAB' },
  },
  {
    id: 'feng',
    name: 'FENG (Engineering)',
    category: 'faculty',
    bays: ['East Gate', 'FAB Engineering Bay'],
    mappedStops: { route1: 'FAB', route2: 'FAB' },
  },
  {
    id: 'feb',
    name: 'FEB (Economics & Business)',
    category: 'faculty',
    bays: ['Main Foyer Bay', 'Pusat Info Bay'],
    mappedStops: { route1: 'Pusat Info', route2: 'BHEPA' },
  },
  {
    id: 'fmhs',
    name: 'FMHS (Medicine & Health)',
    category: 'faculty',
    bays: ['East Gate', 'Dahlia Medical Bay'],
    mappedStops: { route1: 'Perhentian bas (Dahlia)', route2: 'Lorong 8 Desa Ilmu' },
  },
  {
    id: 'fssk',
    name: 'FSSK (Social Sciences)',
    category: 'faculty',
    bays: ['Main Foyer Bay', 'Lake View Bay'],
    mappedStops: { route1: 'Perhentian Lake View', route2: 'Perhentian Lake View' },
  },
  {
    id: 'faca',
    name: 'FACA / FAB (Applied & Creative Arts)',
    category: 'faculty',
    bays: ['FAB Main Bus Bay', 'Studio Gate'],
    mappedStops: { route1: 'FAB', route2: 'FAB' },
  },
  {
    id: 'fsts',
    name: 'FSTS (Resource Science)',
    category: 'faculty',
    bays: ['FSTS Bus Shelter', 'Block A Bus Stop'],
    mappedStops: { route1: 'FSTS', route2: 'BHEPA' },
  },
  {
    id: 'flc',
    name: 'FLC / PPK (Language & Comm)',
    category: 'faculty',
    bays: ['Main Foyer Bay', 'Pusat Info Shelter'],
    mappedStops: { route1: 'Pusat Info', route2: 'BHEPA' },
  },
  // Other
  {
    id: 'pavi',
    name: 'Pavi (Student Pavilion)',
    category: 'other',
    bays: ['Pavilion Front Bay', 'Lake View Bay'],
    mappedStops: { route1: 'Perhentian Lake View', route2: 'Perhentian Lake View' },
  },
  {
    id: 'pitas',
    name: 'PITAS (Islamic Centre)',
    category: 'other',
    bays: ['Main Foyer Bay', 'BHEPA Link Bay'],
    mappedStops: { route1: 'BHEPA', route2: 'BHEPA' },
  },
  {
    id: 'hepa',
    name: 'HEPA / BHEPA',
    category: 'other',
    bays: ['BHEPA Main Bay', 'East Gate'],
    mappedStops: { route1: 'BHEPA', route2: 'BHEPA' },
  },
  {
    id: 'cais',
    name: 'CAIS (Library)',
    category: 'other',
    bays: ['CAIS / Pusat Info Bay', 'Main Foyer Bay'],
    mappedStops: { route1: 'Pusat Info', route2: 'FAB' },
  },
  {
    id: 'detar',
    name: 'DeTAR PUTRA',
    category: 'other',
    bays: ['DeTAR VIP Bay', 'Pusat Info Bay'],
    mappedStops: { route1: 'Pusat Info', route2: 'BHEPA' },
  },
];

export const VALID_PROMO_CODES = ['DEVFEST26', 'CONVO26', 'UNIMASGUEST'] as const;

export function createInitialManifest(routeId: RouteId): Record<string, StopManifestEntry> {
  const stops = ROUTES[routeId].stops;
  const manifest: Record<string, StopManifestEntry> = {};
  stops.forEach((stop, index) => {
    manifest[stop] = {
      boarding: index === 0 ? 4 : index === 2 ? 2 : index === 5 ? 3 : 0,
      dropOff: index === 4 ? 2 : index === 7 ? 3 : 0,
      rampNeeded: index === 2,
      visualAlert: false,
      acIssue: false,
    };
  });
  return manifest;
}
