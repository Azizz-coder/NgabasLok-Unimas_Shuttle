import type { CampusLandmark, CampusPlace, Language, RouteDefinition, RouteId, StopManifestEntry } from '../types/shuttle';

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
      EN: 'Pusat Info · FAB · Allamanda · Dahlia · FSTS · BHEPA · Lake View · Cempaka · BRC',
      BM: 'Pusat Info · FAB · Allamanda · Dahlia · FSTS · BHEPA · Lake View · Cempaka · BRC',
      Sarawak: 'Pusat Info · FAB · Allamanda · Dahlia · FSTS · BHEPA · Lake View · Cempaka · BRC',
      AR: 'مركز المعلومات · FAB · ألاماندا · داليا · FSTS · BHEPA · Lake View · تشيمباكا · BRC',
      ZH: '信息中心 · FAB · Allamanda · Dahlia · FSTS · BHEPA · Lake View · Cempaka · BRC',
    },
    stops: [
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
      EN: 'Rafflesia · Asma Cake House · Desa Ilmu 12 · Pusat Info · Dahlia · FSTS · BHEPA · Lake View · Cempaka',
      BM: 'Rafflesia · Asma Cake House · Desa Ilmu 12 · Pusat Info · Dahlia · FSTS · BHEPA · Lake View · Cempaka',
      Sarawak: 'Rafflesia · Asma Cake House · Desa Ilmu 12 · Pusat Info · Dahlia · FSTS · BHEPA · Lake View · Cempaka',
      AR: 'رافليسيا · أسما كيك هاوس · ديسا علمو 12 · مركز المعلومات · داليا · FSTS · BHEPA · Lake View · تشيمباكا',
      ZH: 'Rafflesia · Asma Cake House · Desa Ilmu 12 · 信息中心 · Dahlia · FSTS · BHEPA · Lake View · Cempaka',
    },
    stops: [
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

/**
 * Exact WGS84 stop coordinates. Terminal/return stops share the coordinates
 * of their origin stop. Used by the map overlay (projection + polyline).
 */
export const STOP_COORDS: Record<string, { lat: number; lng: number }> = {
  'Pusat Info': { lat: 1.4603123855574085, lng: 110.4539731433391 },
  'FAB': { lat: 1.4682878344322023, lng: 110.44775021204065 },
  'Perhentian Bas Allamanda': { lat: 1.4724151778606047, lng: 110.43145451487423 },
  'Perhentian Bas Dahlia': { lat: 1.4738190329496654, lng: 110.42937799973338 },
  'FSTS': { lat: 1.469800297616087, lng: 110.4281882856359 },
  'BHEPA': { lat: 1.4667485543072112, lng: 110.42784994523495 },
  'Perhentian Lake View': { lat: 1.464744266740924, lng: 110.43059277656258 },
  'Perhentian Bas Cempaka': { lat: 1.4665351932634907, lng: 110.43182188817026 },
  'BRC Bus Stop': { lat: 1.4677700945552412, lng: 110.43639119276297 },
  'FAB (Return)': { lat: 1.4682878344322023, lng: 110.44775021204065 },
  'Pusat Info (Terminal)': { lat: 1.4603123855574085, lng: 110.4539731433391 },
  'Rafflesia Bus Stop': { lat: 1.4466659446474421, lng: 110.45540594071244 },
  'Asma Cake House': { lat: 1.4517765760936772, lng: 110.45413986588449 },
  'Desa Ilmu 12': { lat: 1.4547371008575536, lng: 110.4554464407281 },
  'Rafflesia Bus Stop (Return)': { lat: 1.4466659446474421, lng: 110.45540594071244 },
};

/** Returns the coordinate for a stop, or null for unlisted stops. */
export function getStopCoords(stopName: string): { lat: number; lng: number } | null {
  return STOP_COORDS[stopName] ?? null;
}

/**
 * Road-following geometry: intermediate waypoints between consecutive stops
 * so route polylines follow campus roads instead of cutting straight across
 * the lake and green areas. Each entry is [fromStop, toStop] -> ordered
 * intermediate lat/lng points along the connecting road. Pairs not listed
 * here fall back to the direct chord.
 */
export const ROAD_WAYPOINTS: Record<RouteId, Record<string, { lat: number; lng: number }[]>> = {
  route1: {
    // Pusat Info -> FAB: along Jalan Belian campus entrance boulevard.
    'Pusat Info->FAB': [
      { lat: 1.459833, lng: 110.453799 },
      { lat: 1.459921, lng: 110.453693 },
      { lat: 1.460892, lng: 110.453691 },
      { lat: 1.461862, lng: 110.453689 },
      { lat: 1.462832, lng: 110.453687 },
      { lat: 1.463803, lng: 110.453685 },
      { lat: 1.464109, lng: 110.453602 },
      { lat: 1.464238, lng: 110.45336 },
      { lat: 1.464244, lng: 110.452293 },
      { lat: 1.464342, lng: 110.451925 },
      { lat: 1.464447, lng: 110.451724 },
      { lat: 1.464744, lng: 110.451388 },
      { lat: 1.465605, lng: 110.45089 },
      { lat: 1.465918, lng: 110.450463 },
      { lat: 1.466033, lng: 110.450101 },
      { lat: 1.46606, lng: 110.449534 },
      { lat: 1.466088, lng: 110.448966 },
      { lat: 1.466226, lng: 110.448687 },
      { lat: 1.466875, lng: 110.447998 },
      { lat: 1.466996, lng: 110.447527 },
      { lat: 1.466996, lng: 110.446875 },
      { lat: 1.46785, lng: 110.446917 },
    ],
    // FAB -> Allamanda: Jalan Belian -> Jalan Merbau northern ring road.
    'FAB->Perhentian Bas Allamanda': [
      { lat: 1.46774, lng: 110.447723 },
      { lat: 1.46698, lng: 110.44767 },
      { lat: 1.466984, lng: 110.447055 },
      { lat: 1.467082, lng: 110.446534 },
      { lat: 1.467517, lng: 110.445769 },
      { lat: 1.467952, lng: 110.445005 },
      { lat: 1.467967, lng: 110.444331 },
      { lat: 1.467982, lng: 110.443656 },
      { lat: 1.467818, lng: 110.443291 },
      { lat: 1.467883, lng: 110.443172 },
      { lat: 1.468173, lng: 110.443019 },
      { lat: 1.46844, lng: 110.442504 },
      { lat: 1.468486, lng: 110.442109 },
      { lat: 1.468405, lng: 110.441382 },
      { lat: 1.468415, lng: 110.440896 },
      { lat: 1.468641, lng: 110.440123 },
      { lat: 1.468868, lng: 110.439351 },
      { lat: 1.468928, lng: 110.43854 },
      { lat: 1.468886, lng: 110.437906 },
      { lat: 1.468845, lng: 110.437273 },
      { lat: 1.46874, lng: 110.436665 },
      { lat: 1.468635, lng: 110.436057 },
      { lat: 1.468446, lng: 110.435818 },
      { lat: 1.468423, lng: 110.435686 },
      { lat: 1.468568, lng: 110.435576 },
      { lat: 1.46882, lng: 110.435692 },
      { lat: 1.469026, lng: 110.435679 },
      { lat: 1.46929, lng: 110.435552 },
      { lat: 1.469526, lng: 110.435327 },
      { lat: 1.469977, lng: 110.434672 },
      { lat: 1.470427, lng: 110.434016 },
      { lat: 1.470828, lng: 110.433092 },
      { lat: 1.471229, lng: 110.432168 },
      { lat: 1.471593, lng: 110.431636 },
    ],
    // Allamanda -> Dahlia: residential loop along Jalan Merbau.
    'Perhentian Bas Allamanda->Perhentian Bas Dahlia': [
      { lat: 1.472712, lng: 110.430931 },
      { lat: 1.473008, lng: 110.430408 },
      { lat: 1.473488, lng: 110.429941 },
      { lat: 1.473625, lng: 110.429709 },
    ],
    // Dahlia -> FSTS: Jalan Merbau -> Jalan Fakulti Sains dan Teknologi Sumber.
    'Perhentian Bas Dahlia->FSTS': [
      { lat: 1.473652, lng: 110.428936 },
      { lat: 1.473435, lng: 110.428584 },
      { lat: 1.473076, lng: 110.428319 },
      { lat: 1.472324, lng: 110.42802 },
      { lat: 1.472243, lng: 110.428122 },
      { lat: 1.472113, lng: 110.428112 },
      { lat: 1.471745, lng: 110.428614 },
      { lat: 1.471445, lng: 110.428331 },
      { lat: 1.471216, lng: 110.42822 },
      { lat: 1.470508, lng: 110.428204 },
    ],
    // FSTS -> BHEPA: perimeter ring via Jalan Merbau -> Jalan Ensurai.
    'FSTS->BHEPA': [
      { lat: 1.470508, lng: 110.428204 },
      { lat: 1.471216, lng: 110.42822 },
      { lat: 1.471445, lng: 110.428331 },
      { lat: 1.471745, lng: 110.428614 },
      { lat: 1.472113, lng: 110.428112 },
      { lat: 1.472051, lng: 110.428013 },
      { lat: 1.472086, lng: 110.427902 },
      { lat: 1.471911, lng: 110.427819 },
      { lat: 1.471657, lng: 110.427586 },
      { lat: 1.471364, lng: 110.427114 },
      { lat: 1.471199, lng: 110.42647 },
      { lat: 1.471034, lng: 110.425826 },
      { lat: 1.470771, lng: 110.425263 },
      { lat: 1.4705, lng: 110.424999 },
      { lat: 1.470105, lng: 110.42486 },
      { lat: 1.469681, lng: 110.424875 },
      { lat: 1.468822, lng: 110.425221 },
      { lat: 1.468003, lng: 110.425368 },
      { lat: 1.467795, lng: 110.425932 },
      { lat: 1.467588, lng: 110.426495 },
      { lat: 1.46715, lng: 110.427085 },
      { lat: 1.467365, lng: 110.427304 },
      { lat: 1.467352, lng: 110.427749 },
    ],
    // BHEPA -> Lake View: Jalan Ensurai lakeside curve.
    'BHEPA->Perhentian Lake View': [
      { lat: 1.467352, lng: 110.427749 },
      { lat: 1.467365, lng: 110.427304 },
      { lat: 1.46715, lng: 110.427085 },
      { lat: 1.466544, lng: 110.427672 },
      { lat: 1.465938, lng: 110.42826 },
      { lat: 1.465332, lng: 110.428847 },
      { lat: 1.464635, lng: 110.429593 },
      { lat: 1.464504, lng: 110.429841 },
      { lat: 1.464465, lng: 110.43017 },
      { lat: 1.464506, lng: 110.430388 },
    ],
    // Lake View -> Cempaka: Jalan Ensurai east along the lake.
    'Perhentian Lake View->Perhentian Bas Cempaka': [
      { lat: 1.464875, lng: 110.430875 },
      { lat: 1.465139, lng: 110.431035 },
      { lat: 1.465972, lng: 110.431358 },
    ],
    // Cempaka -> BRC: Jalan Ensurai -> Jalan Belian -> Jalan Jati.
    'Perhentian Bas Cempaka->BRC Bus Stop': [
      { lat: 1.466808, lng: 110.432223 },
      { lat: 1.467459, lng: 110.432496 },
      { lat: 1.467694, lng: 110.432675 },
      { lat: 1.467946, lng: 110.432999 },
      { lat: 1.468102, lng: 110.433404 },
      { lat: 1.468122, lng: 110.434229 },
      { lat: 1.468184, lng: 110.434508 },
      { lat: 1.468575, lng: 110.435498 },
      { lat: 1.468717, lng: 110.435689 },
      { lat: 1.468638, lng: 110.435988 },
      { lat: 1.468682, lng: 110.436331 },
    ],
    // BRC -> FAB (Return): Jalan Jati -> Jalan Belian eastbound.
    'BRC Bus Stop->FAB (Return)': [
      { lat: 1.468682, lng: 110.436331 },
      { lat: 1.468845, lng: 110.437273 },
      { lat: 1.468886, lng: 110.437906 },
      { lat: 1.468928, lng: 110.43854 },
      { lat: 1.468832, lng: 110.439526 },
      { lat: 1.46852, lng: 110.440415 },
      { lat: 1.468415, lng: 110.440896 },
      { lat: 1.468438, lng: 110.441645 },
      { lat: 1.468462, lng: 110.442394 },
      { lat: 1.46838, lng: 110.442664 },
      { lat: 1.468147, lng: 110.443086 },
      { lat: 1.467982, lng: 110.443656 },
      { lat: 1.467967, lng: 110.444331 },
      { lat: 1.467952, lng: 110.445005 },
      { lat: 1.467553, lng: 110.445696 },
      { lat: 1.467153, lng: 110.446388 },
      { lat: 1.466996, lng: 110.446875 },
      { lat: 1.46785, lng: 110.446917 },
    ],
    // FAB (Return) -> Pusat Info (Terminal): Jalan Belian back to main gate.
    'FAB (Return)->Pusat Info (Terminal)': [
      { lat: 1.46774, lng: 110.447723 },
      { lat: 1.46698, lng: 110.44767 },
      { lat: 1.466786, lng: 110.448135 },
      { lat: 1.466335, lng: 110.448558 },
      { lat: 1.466101, lng: 110.448931 },
      { lat: 1.466042, lng: 110.449256 },
      { lat: 1.466033, lng: 110.450101 },
      { lat: 1.465816, lng: 110.450641 },
      { lat: 1.465425, lng: 110.451017 },
      { lat: 1.464744, lng: 110.451388 },
      { lat: 1.464447, lng: 110.451724 },
      { lat: 1.464244, lng: 110.452293 },
      { lat: 1.464238, lng: 110.45336 },
      { lat: 1.464377, lng: 110.453647 },
      { lat: 1.464328, lng: 110.453798 },
      { lat: 1.464202, lng: 110.453828 },
      { lat: 1.463863, lng: 110.453683 },
      { lat: 1.463495, lng: 110.453669 },
      { lat: 1.462601, lng: 110.453675 },
      { lat: 1.461708, lng: 110.453681 },
      { lat: 1.460815, lng: 110.453687 },
      { lat: 1.459921, lng: 110.453693 },
      { lat: 1.459833, lng: 110.453799 },
    ],
  },
  route2: {
    // Rafflesia -> Asma Cake House: Lorong Desa Ilmu 22H -> 22 -> Jalan Desa Ilmu.
    'Rafflesia Bus Stop->Asma Cake House': [
      { lat: 1.447393, lng: 110.454779 },
      { lat: 1.447925, lng: 110.454176 },
      { lat: 1.448456, lng: 110.453573 },
      { lat: 1.448988, lng: 110.45297 },
      { lat: 1.449611, lng: 110.453389 },
      { lat: 1.450242, lng: 110.453609 },
      { lat: 1.450873, lng: 110.45383 },
      { lat: 1.450595, lng: 110.454498 },
      { lat: 1.45126, lng: 110.455081 },
    ],
    // Asma Cake House -> Desa Ilmu 12: Jalan Desa Ilmu -> Lorong Desa Ilmu 12.
    'Asma Cake House->Desa Ilmu 12': [
      { lat: 1.45126, lng: 110.455081 },
      { lat: 1.451933, lng: 110.455635 },
      { lat: 1.452606, lng: 110.45619 },
      { lat: 1.453279, lng: 110.456744 },
      { lat: 1.453889, lng: 110.456013 },
      { lat: 1.454498, lng: 110.455283 },
    ],
    // Desa Ilmu 12 -> Pusat Info: Lorong Desa Ilmu 12B -> Jalan Datuk Mohd. Musa -> Jambatan Ilmu -> Jalan Belian.
    'Desa Ilmu 12->Pusat Info': [
      { lat: 1.455197, lng: 110.455852 },
      { lat: 1.455657, lng: 110.456257 },
      { lat: 1.455917, lng: 110.456397 },
      { lat: 1.456276, lng: 110.455973 },
      { lat: 1.456635, lng: 110.45555 },
      { lat: 1.457001, lng: 110.454731 },
      { lat: 1.456829, lng: 110.454587 },
      { lat: 1.456755, lng: 110.453983 },
      { lat: 1.457155, lng: 110.453947 },
      { lat: 1.457257, lng: 110.454515 },
      { lat: 1.457182, lng: 110.453714 },
      { lat: 1.457907, lng: 110.453706 },
      { lat: 1.458631, lng: 110.453699 },
      { lat: 1.459356, lng: 110.453691 },
      { lat: 1.459449, lng: 110.453815 },
    ],
    // Pusat Info -> Dahlia: Jalan Belian -> Jalan Merbau across campus.
    'Pusat Info->Perhentian Bas Dahlia': [
      { lat: 1.459833, lng: 110.453799 },
      { lat: 1.459921, lng: 110.453693 },
      { lat: 1.460892, lng: 110.453691 },
      { lat: 1.461862, lng: 110.453689 },
      { lat: 1.462832, lng: 110.453687 },
      { lat: 1.463803, lng: 110.453685 },
      { lat: 1.464109, lng: 110.453602 },
      { lat: 1.464238, lng: 110.45336 },
      { lat: 1.464244, lng: 110.452293 },
      { lat: 1.464447, lng: 110.451724 },
      { lat: 1.464854, lng: 110.451306 },
      { lat: 1.465605, lng: 110.45089 },
      { lat: 1.465918, lng: 110.450463 },
      { lat: 1.466033, lng: 110.450101 },
      { lat: 1.466042, lng: 110.449256 },
      { lat: 1.466101, lng: 110.448931 },
      { lat: 1.466226, lng: 110.448687 },
      { lat: 1.466875, lng: 110.447998 },
      { lat: 1.46698, lng: 110.44767 },
      { lat: 1.466996, lng: 110.446875 },
      { lat: 1.467056, lng: 110.446603 },
      { lat: 1.467504, lng: 110.445804 },
      { lat: 1.467952, lng: 110.445005 },
      { lat: 1.467967, lng: 110.444331 },
      { lat: 1.467982, lng: 110.443656 },
      { lat: 1.467827, lng: 110.443245 },
      { lat: 1.468231, lng: 110.442943 },
      { lat: 1.468462, lng: 110.442394 },
      { lat: 1.468438, lng: 110.441645 },
      { lat: 1.468415, lng: 110.440896 },
      { lat: 1.46852, lng: 110.440415 },
      { lat: 1.468832, lng: 110.439526 },
      { lat: 1.468928, lng: 110.43854 },
      { lat: 1.468893, lng: 110.437707 },
      { lat: 1.468771, lng: 110.436805 },
      { lat: 1.468635, lng: 110.436057 },
      { lat: 1.468446, lng: 110.435818 },
      { lat: 1.468423, lng: 110.435686 },
      { lat: 1.468568, lng: 110.435576 },
      { lat: 1.46882, lng: 110.435692 },
      { lat: 1.469026, lng: 110.435679 },
      { lat: 1.46929, lng: 110.435552 },
      { lat: 1.469526, lng: 110.435327 },
      { lat: 1.469977, lng: 110.434672 },
      { lat: 1.470427, lng: 110.434016 },
      { lat: 1.470803, lng: 110.433138 },
      { lat: 1.47118, lng: 110.432259 },
      { lat: 1.471477, lng: 110.431793 },
      { lat: 1.47201, lng: 110.4312 },
      { lat: 1.472509, lng: 110.430804 },
      { lat: 1.473008, lng: 110.430408 },
      { lat: 1.473488, lng: 110.429941 },
      { lat: 1.473625, lng: 110.429709 },
    ],
    // Dahlia -> FSTS: Jalan Merbau -> Jalan Fakulti Sains dan Teknologi Sumber.
    'Perhentian Bas Dahlia->FSTS': [
      { lat: 1.473652, lng: 110.428936 },
      { lat: 1.473435, lng: 110.428584 },
      { lat: 1.473076, lng: 110.428319 },
      { lat: 1.472324, lng: 110.42802 },
      { lat: 1.472243, lng: 110.428122 },
      { lat: 1.472113, lng: 110.428112 },
      { lat: 1.471745, lng: 110.428614 },
      { lat: 1.471445, lng: 110.428331 },
      { lat: 1.471216, lng: 110.42822 },
      { lat: 1.470508, lng: 110.428204 },
    ],
    // FSTS -> BHEPA: perimeter ring via Jalan Merbau -> Jalan Ensurai.
    'FSTS->BHEPA': [
      { lat: 1.470508, lng: 110.428204 },
      { lat: 1.471216, lng: 110.42822 },
      { lat: 1.471445, lng: 110.428331 },
      { lat: 1.471745, lng: 110.428614 },
      { lat: 1.472113, lng: 110.428112 },
      { lat: 1.472051, lng: 110.428013 },
      { lat: 1.472086, lng: 110.427902 },
      { lat: 1.471911, lng: 110.427819 },
      { lat: 1.471657, lng: 110.427586 },
      { lat: 1.471364, lng: 110.427114 },
      { lat: 1.471199, lng: 110.42647 },
      { lat: 1.471034, lng: 110.425826 },
      { lat: 1.470771, lng: 110.425263 },
      { lat: 1.4705, lng: 110.424999 },
      { lat: 1.470105, lng: 110.42486 },
      { lat: 1.469681, lng: 110.424875 },
      { lat: 1.468822, lng: 110.425221 },
      { lat: 1.468003, lng: 110.425368 },
      { lat: 1.467795, lng: 110.425932 },
      { lat: 1.467588, lng: 110.426495 },
      { lat: 1.46715, lng: 110.427085 },
      { lat: 1.467365, lng: 110.427304 },
      { lat: 1.467352, lng: 110.427749 },
    ],
    // BHEPA -> Lake View: Jalan Ensurai lakeside curve.
    'BHEPA->Perhentian Lake View': [
      { lat: 1.467352, lng: 110.427749 },
      { lat: 1.467365, lng: 110.427304 },
      { lat: 1.46715, lng: 110.427085 },
      { lat: 1.466544, lng: 110.427672 },
      { lat: 1.465938, lng: 110.42826 },
      { lat: 1.465332, lng: 110.428847 },
      { lat: 1.464635, lng: 110.429593 },
      { lat: 1.464504, lng: 110.429841 },
      { lat: 1.464465, lng: 110.43017 },
      { lat: 1.464506, lng: 110.430388 },
    ],
    // Lake View -> Cempaka: Jalan Ensurai east along the lake.
    'Perhentian Lake View->Perhentian Bas Cempaka': [
      { lat: 1.464875, lng: 110.430875 },
      { lat: 1.465139, lng: 110.431035 },
      { lat: 1.465972, lng: 110.431358 },
    ],
    // Cempaka -> Rafflesia (Return): Jalan Ensurai -> Jalan Belian -> Jambatan Ilmu -> Expressway -> Jalan Datuk Mohd. Musa -> Desa Ilmu.
    'Perhentian Bas Cempaka->Rafflesia Bus Stop (Return)': [
      { lat: 1.466808, lng: 110.432223 },
      { lat: 1.467575, lng: 110.432573 },
      { lat: 1.467832, lng: 110.432816 },
      { lat: 1.468035, lng: 110.433192 },
      { lat: 1.468102, lng: 110.433404 },
      { lat: 1.468122, lng: 110.434229 },
      { lat: 1.468184, lng: 110.434508 },
      { lat: 1.468575, lng: 110.435498 },
      { lat: 1.468717, lng: 110.435689 },
      { lat: 1.468635, lng: 110.436057 },
      { lat: 1.468764, lng: 110.436882 },
      { lat: 1.468893, lng: 110.437707 },
      { lat: 1.468928, lng: 110.43854 },
      { lat: 1.468891, lng: 110.439146 },
      { lat: 1.46879, lng: 110.439684 },
      { lat: 1.46861, lng: 110.440239 },
      { lat: 1.46843, lng: 110.440795 },
      { lat: 1.468398, lng: 110.441217 },
      { lat: 1.468478, lng: 110.442283 },
      { lat: 1.468414, lng: 110.442583 },
      { lat: 1.468173, lng: 110.443019 },
      { lat: 1.467982, lng: 110.443656 },
      { lat: 1.467967, lng: 110.444331 },
      { lat: 1.467952, lng: 110.445005 },
      { lat: 1.467504, lng: 110.445804 },
      { lat: 1.467056, lng: 110.446603 },
      { lat: 1.466996, lng: 110.446875 },
      { lat: 1.46698, lng: 110.44767 },
      { lat: 1.466875, lng: 110.447998 },
      { lat: 1.466226, lng: 110.448687 },
      { lat: 1.466101, lng: 110.448931 },
      { lat: 1.466042, lng: 110.449256 },
      { lat: 1.466033, lng: 110.450101 },
      { lat: 1.465918, lng: 110.450463 },
      { lat: 1.465605, lng: 110.45089 },
      { lat: 1.464744, lng: 110.451388 },
      { lat: 1.464447, lng: 110.451724 },
      { lat: 1.464342, lng: 110.451925 },
      { lat: 1.464244, lng: 110.452293 },
      { lat: 1.464238, lng: 110.45336 },
      { lat: 1.464377, lng: 110.453647 },
      { lat: 1.464351, lng: 110.453774 },
      { lat: 1.464202, lng: 110.453828 },
      { lat: 1.463863, lng: 110.453683 },
      { lat: 1.463495, lng: 110.453669 },
      { lat: 1.462443, lng: 110.453677 },
      { lat: 1.461391, lng: 110.453684 },
      { lat: 1.460338, lng: 110.453692 },
      { lat: 1.459286, lng: 110.453699 },
      { lat: 1.458234, lng: 110.453707 },
      { lat: 1.457182, lng: 110.453714 },
      { lat: 1.457257, lng: 110.454515 },
      { lat: 1.457163, lng: 110.454566 },
      { lat: 1.457279, lng: 110.455458 },
      { lat: 1.457436, lng: 110.456186 },
      { lat: 1.457612, lng: 110.456392 },
      { lat: 1.457675, lng: 110.456629 },
      { lat: 1.457579, lng: 110.45698 },
      { lat: 1.457414, lng: 110.457145 },
      { lat: 1.457098, lng: 110.457243 },
      { lat: 1.456878, lng: 110.457203 },
      { lat: 1.4566, lng: 110.456989 },
      { lat: 1.456308, lng: 110.456873 },
      { lat: 1.456018, lng: 110.456851 },
      { lat: 1.455579, lng: 110.456986 },
      { lat: 1.454979, lng: 110.457602 },
      { lat: 1.454482, lng: 110.45821 },
      { lat: 1.453986, lng: 110.458819 },
      { lat: 1.453489, lng: 110.459427 },
      { lat: 1.453393, lng: 110.459354 },
      { lat: 1.454012, lng: 110.458599 },
      { lat: 1.454631, lng: 110.457844 },
      { lat: 1.453824, lng: 110.457175 },
      { lat: 1.453017, lng: 110.456506 },
      { lat: 1.452209, lng: 110.455836 },
      { lat: 1.451402, lng: 110.455167 },
      { lat: 1.450595, lng: 110.454498 },
      { lat: 1.450873, lng: 110.45383 },
      { lat: 1.450242, lng: 110.453609 },
      { lat: 1.449611, lng: 110.453389 },
      { lat: 1.448988, lng: 110.45297 },
      { lat: 1.448456, lng: 110.453573 },
      { lat: 1.447925, lng: 110.454176 },
      { lat: 1.447393, lng: 110.454779 },
    ],
  },
};

/**
 * Full road-following path for a route in stop order: each stop coordinate
 * followed by the intermediate waypoints to the next stop. Consecutive
 * duplicate points (terminal stops sharing coordinates) are collapsed.
 */
export function getRoadPath(routeId: RouteId): { lat: number; lng: number }[] {
  const stops = ROUTES[routeId].stops;
  const waypoints = ROAD_WAYPOINTS[routeId];
  const path: { lat: number; lng: number }[] = [];
  for (let i = 0; i < stops.length; i++) {
    const from = getStopCoords(stops[i]);
    if (!from) continue;
    path.push(from);
    const key = `${stops[i]}->${stops[i + 1]}`;
    const mids = waypoints[key];
    if (mids) path.push(...mids);
  }
  return path.filter(
    (p, idx) => idx === 0 || p.lat !== path[idx - 1].lat || p.lng !== path[idx - 1].lng,
  );
}

/**
 * Haversine distance in metres between two WGS84 points. Small helper kept
 * local so the nearest-stop snap and the "est. distance" notice share one
 * computation.
 */
export function distanceMetres(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const latA = toRad(a.lat);
  const latB = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(latA) * Math.cos(latB) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Campus landmarks (colleges, faculties, infrastructure) used to snap a
 * selected place to the nearest stop of the active route. Seroja College's
 * coordinate has been corrected to its on-campus location.
 */
export const CAMPUS_LANDMARKS: CampusLandmark[] = [
  { id: 'cempaka', name: 'Kolej Cempaka', lat: 1.4673098147326107, lng: 110.43218271210844 },
  { id: 'brc-water-bay', name: 'BRC (Water Bay)', lat: 1.4687991445118675, lng: 110.43415548273067 },
  { id: 'brc', name: 'BRC', lat: 1.466837163979664, lng: 110.43534112227921 },
  { id: 'kenanga', name: 'Kolej Kenanga', lat: 1.4655829022819107, lng: 110.45350696615348 },
  { id: 'seroja', name: 'Seroja College', lat: 1.459399, lng: 110.449112 },
  { id: 'taz', name: 'Kolej TAZ', lat: 1.4657945785372428, lng: 110.43540404261411 },
  { id: 'pitas', name: 'PITAS (Islamic Centre)', lat: 1.47068532152891, lng: 110.43547914444306 },
  { id: 'feb', name: 'FEB', lat: 1.4640356245081445, lng: 110.4302756588151 },
  { id: 'sakura', name: 'Sakura College', lat: 1.4694411861869876, lng: 110.42990014963577 },
  { id: 'fcsit', name: 'FCSIT', lat: 1.4682630773796381, lng: 110.42903870278089 },
  { id: 'feng', name: 'FENG (Engineering)', lat: 1.467883, lng: 110.427952 },
  { id: 'pavi', name: 'Pavi (Student Pavilion)', lat: 1.468231403549109, lng: 110.43043735501573 },
  { id: 'faca', name: 'FSGK / FACA (Applied & Creative Arts)', lat: 1.4641783412025955, lng: 110.4282931479952 },
  { id: 'fssk', name: 'FSSK (Social Sciences)', lat: 1.4641783412025955, lng: 110.4282931479952 },
  { id: 'flc', name: 'Faculty of Language (FLC / PPK)', lat: 1.4641783412025955, lng: 110.4282931479952 },
  { id: 'detar', name: 'DeTAR Putra', lat: 1.4666919744937161, lng: 110.42606863895362 },
  { id: 'desa-ilmu-12', name: 'Desa Ilmu 12', lat: 1.4547371008575536, lng: 110.4554464407281 },
];

/** Finds a landmark by place id (CAMPUS_LANDMARKS share ids with CAMPUS_PLACES where applicable). */
export function findLandmark(id: string): CampusLandmark | null {
  const key = id === 'fsgk' ? 'faca' : id === 'bungaraya' ? 'brc' : id;
  return CAMPUS_LANDMARKS.find((l) => l.id === key) ?? null;
}

/**
 * Snaps a landmark/coordinate to the nearest stop of the given route.
 * Returns the stop name, straight-line (haversine) distance in metres, and
 * the landmark's outlier note when present.
 */
export function snapToNearestStop(
  point: { lat: number; lng: number },
  routeId: RouteId,
  note?: string,
): { stopName: string; distanceMetres: number; note?: string } | null {
  const stops = ROUTES[routeId].stops;
  let best: { stopName: string; distanceMetres: number } | null = null;
  for (const stop of stops) {
    const coords = STOP_COORDS[stop];
    if (!coords) continue;
    const d = distanceMetres(point, coords);
    if (!best || d < best.distanceMetres) {
      best = { stopName: stop, distanceMetres: d };
    }
  }
  return best ? { ...best, note } : null;
}

export const CAMPUS_PLACES: CampusPlace[] = [
  // Colleges
  {
    id: 'rafflesia',
    name: 'Kolej Rafflesia',
    category: 'college',
    bays: ['Main Foyer Bay', 'Block A Bus Stop', 'East Gate'],
    mappedStops: { route1: 'Pusat Info', route2: 'Rafflesia Bus Stop' },
  },
  {
    id: 'cempaka',
    name: 'Kolej Cempaka',
    category: 'college',
    bays: ['Main Foyer Bay', 'Cempaka Shelter', 'Lake Link Bay'],
    mappedStops: { route1: 'Perhentian Bas Cempaka', route2: 'Perhentian Bas Cempaka' },
  },
  {
    id: 'bungaraya',
    name: 'Kolej Bunga Raya (BRC)',
    category: 'college',
    bays: ['Water Tower Bay', 'Main Foyer Bay', 'East Gate'],
    mappedStops: { route1: 'BRC Bus Stop', route2: 'Perhentian Bas Cempaka' },
  },
  {
    id: 'kenanga',
    name: 'Kolej Kenanga',
    category: 'college',
    bays: ['Block A Bus Stop', 'Lake View Bay'],
    mappedStops: { route1: 'Pusat Info', route2: 'Pusat Info' },
  },
  {
    id: 'kasturi',
    name: 'Kolej Kasturi',
    category: 'college',
    bays: ['Main Foyer Bay', 'East Gate'],
    mappedStops: { route1: 'Perhentian Bas Cempaka', route2: 'Perhentian Bas Cempaka' },
  },
  {
    id: 'taz',
    name: 'Kolej Tun Ahmad Zaidi (TAZ)',
    category: 'college',
    bays: ['Main Foyer Bay', 'Water Tower Link'],
    mappedStops: { route1: 'BRC Bus Stop', route2: 'Perhentian Bas Cempaka' },
  },
  {
    id: 'allamanda',
    name: 'Kolej Allamanda',
    category: 'college',
    bays: ['Allamanda Bus Bay', 'Block A Bus Stop'],
    mappedStops: { route1: 'Perhentian Bas Allamanda', route2: 'Perhentian Bas Dahlia' },
  },
  {
    id: 'sakura',
    name: 'Kolej Sakura',
    category: 'college',
    bays: ['Dahlia / Sakura Bay', 'East Gate'],
    mappedStops: { route1: 'Perhentian Bas Allamanda', route2: 'Perhentian Bas Dahlia' },
  },
  // Faculties
  {
    id: 'fcsit',
    name: 'FCSIT (Computer Science)',
    category: 'faculty',
    bays: ['Main Foyer Bay', 'Block A Bus Stop', 'FAB Link Shelter'],
    mappedStops: { route1: 'FSTS', route2: 'FSTS' },
  },
  {
    id: 'feng',
    name: 'FENG (Engineering)',
    category: 'faculty',
    bays: ['East Gate', 'FAB Engineering Bay'],
    mappedStops: { route1: 'BHEPA', route2: 'BHEPA' },
  },
  {
    id: 'feb',
    name: 'FEB (Economics & Business)',
    category: 'faculty',
    bays: ['Main Foyer Bay', 'Pusat Info Bay'],
    mappedStops: { route1: 'Perhentian Lake View', route2: 'Perhentian Lake View' },
  },
  {
    id: 'fmhs',
    name: 'FMHS (Medicine & Health)',
    category: 'faculty',
    bays: ['East Gate', 'Dahlia Medical Bay'],
    mappedStops: { route1: 'Perhentian Bas Dahlia', route2: 'Perhentian Bas Dahlia' },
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
    name: 'FSGK / FACA / FAB (Applied & Creative Arts)',
    category: 'faculty',
    bays: ['FAB Main Bus Bay', 'Studio Gate'],
    mappedStops: { route1: 'FAB', route2: 'Pusat Info' },
  },
  {
    id: 'fsts',
    name: 'FSTS (Resource Science)',
    category: 'faculty',
    bays: ['FSTS Bus Shelter', 'Block A Bus Stop'],
    mappedStops: { route1: 'FSTS', route2: 'FSTS' },
  },
  {
    id: 'flc',
    name: 'Faculty of Language (FLC / PPK)',
    category: 'faculty',
    bays: ['Main Foyer Bay', 'Pusat Info Shelter'],
    mappedStops: { route1: 'Pusat Info', route2: 'Pusat Info' },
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
    mappedStops: { route1: 'BRC Bus Stop', route2: 'Perhentian Bas Cempaka' },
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
    mappedStops: { route1: 'Pusat Info', route2: 'Pusat Info' },
  },
  {
    id: 'detar',
    name: 'DeTAR PUTRA',
    category: 'other',
    bays: ['DeTAR VIP Bay', 'Pusat Info Bay'],
    mappedStops: { route1: 'Pusat Info', route2: 'Pusat Info' },
  },
  {
    id: 'asma-cake-house',
    name: 'Asma Cake House',
    category: 'other',
    bays: ['Roadside Bay'],
    mappedStops: { route1: 'Pusat Info', route2: 'Asma Cake House' },
  },
  {
    id: 'desa-ilmu-12',
    name: 'Desa Ilmu 12',
    category: 'other',
    bays: ['Lorong Desa Ilmu 12 Bay'],
    mappedStops: { route1: 'Pusat Info', route2: 'Desa Ilmu 12' },
  },
];

export const VALID_PROMO_CODES = ['DEVFEST26', 'CONVO26', 'UNIMASGUEST'] as const;

/**
 * Shared per-stop detail registry used by the campus schematic, rider, and
 * driver views: landmark/shelter notes and linked campus places. One shared
 * list guarantees the stop counts and details stay identical everywhere.
 */
export interface StopInfo {
  /** Short landmark note shown in the compact bay card. */
  landmark: Record<Language, string>;
  /** Shelter / waiting facility note. */
  shelter: Record<Language, string>;
  /** Campus places served by this stop (ids into CAMPUS_PLACES). */
  placeIds: string[];
}

const UNKNOWN_NOTE: Record<Language, string> = {
  EN: 'Campus bus stop',
  BM: 'Perhentian bas kampus',
  Sarawak: 'Pondok bas kampus',
  AR: 'محطة حافلات الحرم',
  ZH: '校园巴士站',
};

export const STOP_INFO: Record<string, StopInfo> = {
  'Pusat Info': {
    landmark: { EN: 'UNIMAS Information Centre & CAIS Library roundabout', BM: 'Pusat Maklumat UNIMAS & simpang Perpustakaan CAIS', Sarawak: 'Pusat Maklumat UNIMAS ngan simpang CAIS', AR: 'مركز معلومات UNIMAS ودوار مكتبة CAIS', ZH: 'UNIMAS 信息中心与 CAIS 图书馆环岛' },
    shelter: { EN: 'Covered shelter with seats', BM: 'Perlindungan berbumbung dengan tempat duduk', Sarawak: 'Pondok berbumbung ada kerusi', AR: 'مظلة مغططة مع مقاعد', ZH: '带座椅的有顶候车亭' },
    placeIds: ['cais', 'detar', 'feb', 'flc', 'kenanga', 'faca'],
  },
  'FAB': {
    landmark: { EN: 'Faculty of Applied & Creative Arts main block', BM: 'Blok utama Fakulti Seni Guna & Kreatif', Sarawak: 'Blok utama FACA/FAB', AR: 'مبنى كلية الفنون التطبيقية والإبداعية', ZH: '应用与创意艺术学院主楼' },
    shelter: { EN: 'Open-air bay beside Studio Gate', BM: 'Bay terbuka di sebelah Studio Gate', Sarawak: 'Bay terbuka sebelah Studio Gate', AR: 'رصيف مكشوف بجوار بوابة الاستوديو', ZH: 'Studio Gate 旁露天停靠湾' },
    placeIds: ['faca', 'fcsit', 'feng'],
  },
  'Perhentian Bas Allamanda': {
    landmark: { EN: 'Kolej Allamanda residential block front', BM: 'Hadapan blok kediaman Kolej Allamanda', Sarawak: 'Depan blok Kolej Allamanda', AR: 'أمام مبنى كلية ألاماندا السكني', ZH: 'Allamanda 宿舍区楼前' },
    shelter: { EN: 'Sheltered bus bay along loop road', BM: 'Bay bas berbumbung sepanjang jalan laluan', Sarawak: 'Pondok bas sepanjang jalan loop', AR: 'رصيف مظلل على طول طريق الحلقة', ZH: '环线道路旁有顶停靠湾' },
    placeIds: ['allamanda', 'sakura', 'feng'],
  },
  'Perhentian Bas Dahlia': {
    landmark: { EN: 'Kolej Dahlia / Sakura junction near FCSIT', BM: 'Persimpangan Kolej Dahlia / Sakura berhampiran FCSIT', Sarawak: 'Simpang Dahlia / Sakura dek FCSIT', AR: 'تقاطع كلية داليا / ساكورا قرب FCSIT', ZH: 'Dahlia / Sakura 宿舍交叉口，近 FCSIT' },
    shelter: { EN: 'Shared shelter with medical bay sign', BM: 'Perlindungan dikongsi dengan petunjuk bay perubatan', Sarawak: 'Pondok sama ngan papan tanda medical', AR: 'مظلة مشتركة مع لافتة الرصيف الطبي', ZH: '共用候车亭，带医疗湾标识' },
    placeIds: ['sakura', 'fmhs', 'fcsit', 'feng'],
  },
  'FSTS': {
    landmark: { EN: 'Faculty of Resource Science & Technology', BM: 'Fakulti Sains & Teknologi Sumber', Sarawak: 'Fakulti FSTS', AR: 'كلية علوم وتقنية الموارد', ZH: '资源科学与技术学院' },
    shelter: { EN: 'Faculty bus shelter with bench', BM: 'Perlindungan bas fakulti dengan bangku', Sarawak: 'Pondok fakulti ada bangku', AR: 'مظلة الكلية مع مقعد', ZH: '学院候车亭，带长椅' },
    placeIds: ['fsts', 'fcsit', 'sakura'],
  },
  'BHEPA': {
    landmark: { EN: 'HEPA sports complex & PITAS Islamic Centre', BM: 'Kompleks sukan HEPA & Pusat Islam PITAS', Sarawak: 'Kompleks HEPA ngan PITAS', AR: 'مجمع HEPA الرياضي والمركز الإسلامي PITAS', ZH: 'HEPA 体育中心与 PITAS 伊斯兰中心' },
    shelter: { EN: 'Wide covered bay, high traffic', BM: 'Bay berbumbung luas, lalu lintas tinggi', Sarawak: 'Bay luas berbumbung, orang banyak', AR: 'رصيف مظلل واسع، حركة مرتفعة', ZH: '宽敞有顶停靠湾，客流大' },
    placeIds: ['hepa', 'pitas', 'fsts', 'feb', 'flc', 'detar', 'feng'],
  },
  'Perhentian Lake View': {
    landmark: { EN: 'Lake View promenade near student pavilion', BM: 'Pesisir Lake View berhampiran pavilion pelajar', Sarawak: 'Tepi tasik Lake View dek pavilion', AR: 'كورنيش Lake View قرب جناح الطلاب', ZH: 'Lake View 湖畔步道，近学生活动中心' },
    shelter: { EN: 'Open bay with lake breeze (no roof)', BM: 'Bay terbuka dengan angin tasik (tiada bumbung)', Sarawak: 'Bay terbuka, angin tasik (sik dak bumbung)', AR: 'رصيف مكشوف بنسمة البحيرة', ZH: '露天停靠湾，湖风（无顶）' },
    placeIds: ['kenanga', 'fssk', 'pavi', 'feb'],
  },
  'Perhentian Bas Cempaka': {
    landmark: { EN: 'Kolej Cempaka & Kolej Kasturi entrance', BM: 'Pintu masuk Kolej Cempaka & Kasturi', Sarawak: 'Pintu masuk Cempaka ngan Kasturi', AR: 'مدخل كلية تشيمباكا وكاستوري', ZH: 'Cempaka 与 Kasturi 宿舍入口' },
    shelter: { EN: 'Covered Cempaka shelter with seats', BM: 'Perlindungan Cempaka berbumbung dengan tempat duduk', Sarawak: 'Pondok Cempaka ada kerusi', AR: 'مظلة تشيمباكا مع مقاعد', ZH: 'Cempaka 有顶候车亭，带座椅' },
    placeIds: ['cempaka', 'kasturi', 'bungaraya', 'taz', 'pitas'],
  },
  'BRC Bus Stop': {
    landmark: { EN: 'Bunga Raya College water tower landmark', BM: 'Menara air Kolej Bunga Raya (BRC)', Sarawak: 'Menara air BRC', AR: 'معلم برج مياه كلية بونغا رايا', ZH: 'Bunga Raya 宿舍水塔地标' },
    shelter: { EN: 'Bay under the water tower shade', BM: 'Bay di bawah naungan menara air', Sarawak: 'Bay bawah menara air', AR: 'رصيف تحت ظل برج المياه', ZH: '水塔阴影下的停靠湾' },
    placeIds: ['bungaraya', 'taz', 'pitas'],
  },
  'FAB (Return)': {
    landmark: { EN: 'FAB loop return point (inbound lane)', BM: 'Titik pulang FAB (lorong masuk)', Sarawak: 'Titik pulang FAB (jalan masuk)', AR: 'نقطة عودة FAB (مسار الدخول)', ZH: 'FAB 环线返程点（进城车道）' },
    shelter: { EN: 'Same FAB bay, inbound side', BM: 'Bay FAB yang sama, sebelah masuk', Sarawak: 'Bay FAB sama, seblah masuk', AR: 'نفس رصيف FAB، جهة الدخول', ZH: '同 FAB 停靠湾，入城侧' },
    placeIds: ['faca', 'fcsit', 'feng'],
  },
  'Pusat Info (Terminal)': {
    landmark: { EN: 'Loop terminal at the Information Centre', BM: 'Terminal laluan di Pusat Maklumat', Sarawak: 'Terminal laluan dek Pusat Maklumat', AR: 'محطة نهاية الحلقة عند مركز المعلومات', ZH: '信息中心环线总站' },
    shelter: { EN: 'Terminal bay, all riders alight here', BM: 'Bay terminal, semua penumpang turun di sini', Sarawak: 'Bay terminal, semua turun sitok', AR: 'رصيف المحطة النهائية، ينزل الجميع هنا', ZH: '总站停靠湾，全员在此下车' },
    placeIds: ['cais', 'detar', 'kenanga'],
  },
  'Rafflesia Bus Stop': {
    landmark: { EN: 'Kolej Rafflesia main foyer (Desa Ilmu side)', BM: 'Foyer utama Kolej Rafflesia (sebelah Desa Ilmu)', Sarawak: 'Foyer utama Kolej Rafflesia (seblah Desa Ilmu)', AR: 'بهو كلية رافليسيا الرئيسي (جهة ديسا علمو)', ZH: 'Rafflesia 宿舍主大厅（Desa Ilmu 一侧）' },
    shelter: { EN: 'Main Foyer Bay, sheltered walkway', BM: 'Bay Foyer Utama, laluan berbumbung', Sarawak: 'Bay Foyer, jalan berbumbung', AR: 'رصيف البهو الرئيسي، ممر مظلل', ZH: '主大厅湾，带顶连道' },
    placeIds: ['rafflesia'],
  },
  'Asma Cake House': {
    landmark: { EN: 'Local landmark: Asma Cake House front', BM: 'Mercu tanda: Hadapan Asma Cake House', Sarawak: 'Depan kedai Asma Cake', AR: 'معلم محلي: أمام Asma Cake House', ZH: '地标：Asma Cake House 门前' },
    shelter: { EN: 'Roadside bay, no shelter', BM: 'Bay tepi jalan, tiada perlindungan', Sarawak: 'Bay tepi jalan, sik dak pondok', AR: 'رصيف على الطريق، بلا مظلة', ZH: '路边停靠湾，无遮挡' },
    placeIds: ['asma-cake-house', 'rafflesia'],
  },
  'Desa Ilmu 12': {
    landmark: { EN: 'Lorong Desa Ilmu 12 residential pickup point', BM: 'Titik naik kawasan perumahan Lorong Desa Ilmu 12', Sarawak: 'Tempat naik bas Lorong Desa Ilmu 12', AR: 'نقطة صعود حي ديسا علمو 12', ZH: 'Desa Ilmu 12 住宅区候车点' },
    shelter: { EN: 'Roadside stop along Lorong Desa Ilmu 12', BM: 'Hentian tepi jalan di Lorong Desa Ilmu 12', Sarawak: 'Hentian tepi jalan Lorong Desa Ilmu 12', AR: 'موقف جانبي على طريق ديسا علمو 12', ZH: 'Lorong Desa Ilmu 12 路边停靠站' },
    placeIds: ['desa-ilmu-12', 'rafflesia'],
  },
  'Rafflesia Bus Stop (Return)': {
    landmark: { EN: 'Rafflesia loop return point', BM: 'Titik pulang laluan Rafflesia', Sarawak: 'Titik pulang Rafflesia', AR: 'نقطة عودة رافليسيا', ZH: 'Rafflesia 环线返程点' },
    shelter: { EN: 'Main foyer bay, inbound side', BM: 'Bay foyer utama, sebelah masuk', Sarawak: 'Bay foyer, seblah masuk', AR: 'رصيف البهو الرئيسي، جهة الدخول', ZH: '主大厅湾，返程侧' },
    placeIds: ['rafflesia'],
  },
};

/** Detail record for any stop; unknown stops get a generic note. */
export function getStopInfo(stopName: string): StopInfo {
  return (
    STOP_INFO[stopName] ?? {
      landmark: UNKNOWN_NOTE,
      shelter: UNKNOWN_NOTE,
      placeIds: [],
    }
  );
}

/**
 * Stops list shared by rider view, driver view, and the schematic. Both views
 * read the exact same ROUTES[routeId].stops array, guaranteeing identical
 * stop counts.
 */
export function getRouteStops(routeId: RouteId): string[] {
  return ROUTES[routeId].stops;
}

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
