import type { CampusPlace, Language, RouteDefinition, RouteId, StopManifestEntry } from '../types/shuttle';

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
      EN: 'Pusat Info · FAB · FCSIT · FENG · Allamanda · Dahlia · FSTS · BHEPA · Cempaka · BRC',
      BM: 'Pusat Info · FAB · FCSIT · FENG · Allamanda · Dahlia · FSTS · BHEPA · Cempaka · BRC',
      Sarawak: 'Pusat Info · FAB · FCSIT · FENG · Allamanda · Dahlia · FSTS · BHEPA · Cempaka · BRC',
      AR: 'مركز المعلومات · FAB · FCSIT · FENG · ألاماندا · داليا · FSTS · BHEPA · تشيمباكا · BRC',
      ZH: '信息中心 · FAB · FCSIT · FENG · Allamanda · Dahlia · FSTS · BHEPA · Cempaka · BRC',
    },
    stops: [
      'Pusat Info',
      'FAB',
      'FCSIT',
      'FENG',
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
      EN: 'Rafflesia · Asma Cake House · Lorong 8 Desa Ilmu · BHEPA · Cempaka · BRC · FAB · FCSIT · FENG',
      BM: 'Rafflesia · Asma Cake House · Lorong 8 Desa Ilmu · BHEPA · Cempaka · BRC · FAB · FCSIT · FENG',
      Sarawak: 'Rafflesia · Asma Cake House · Lorong 8 Desa Ilmu · BHEPA · Cempaka · BRC · FAB · FCSIT · FENG',
      AR: 'رافليسيا · أسما كيك هاوس · لورونغ 8 · BHEPA · تشيمباكا · BRC · FAB · FCSIT · FENG',
      ZH: 'Rafflesia · Asma Cake House · Lorong 8 Desa Ilmu · BHEPA · Cempaka · BRC · FAB · FCSIT · FENG',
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
      'FCSIT',
      'FENG',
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
    mappedStops: { route1: 'FCSIT', route2: 'FCSIT' },
  },
  {
    id: 'feng',
    name: 'FENG (Engineering)',
    category: 'faculty',
    bays: ['East Gate', 'FAB Engineering Bay'],
    mappedStops: { route1: 'FENG', route2: 'FENG' },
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
    placeIds: ['cais', 'detar', 'feb', 'flc'],
  },
  FAB: {
    landmark: { EN: 'Faculty of Applied & Creative Arts main block', BM: 'Blok utama Fakulti Seni Guna & Kreatif', Sarawak: 'Blok utama FACA/FAB', AR: 'مبنى كلية الفنون التطبيقية والإبداعية', ZH: '应用与创意艺术学院主楼' },
    shelter: { EN: 'Open-air bay beside Studio Gate', BM: 'Bay terbuka di sebelah Studio Gate', Sarawak: 'Bay terbuka sebelah Studio Gate', AR: 'رصيف مكشوف بجوار بوابة الاستوديو', ZH: 'Studio Gate 旁露天停靠湾' },
    placeIds: ['faca'],
  },
  FCSIT: {
    landmark: { EN: 'Faculty of Computer Science & IT — Deanery front', BM: 'Fakulti Sains Komputer & IT — hadapan Deenari', Sarawak: 'Fakulti Komputer — depan pejabat Dekan', AR: 'كلية علوم الحاسوب وتقنية المعلومات', ZH: '计算机科学与信息技术学院' },
    shelter: { EN: 'Main Foyer Bay under the link bridge', BM: 'Bay Foyer Utama di bawah jambatan penghubung', Sarawak: 'Bay Foyer depan bawah jambatan', AR: 'رصيف البهو الرئيسي تحت الجسر الرابط', ZH: '连廊下方的主大厅停靠湾' },
    placeIds: ['fcsit'],
  },
  FENG: {
    landmark: { EN: 'Faculty of Engineering — East Gate side', BM: 'Fakulti Kejuruteraan — sebelah East Gate', Sarawak: 'Fakulti Engineering — seblah East Gate', AR: 'كلية الهندسة — بجانب البوابة الشرقية', ZH: '工程学院 — 东门一侧' },
    shelter: { EN: 'Dedicated Engineering bay, partial cover', BM: 'Bay Kejuruteraan khas, perlindungan separa', Sarawak: 'Bay Engineering khas, tudung sik separuh', AR: 'رصيف الهندسة المخصص، مظلة جزئية', ZH: '专属工程停靠湾，半覆盖' },
    placeIds: ['feng'],
  },
  'Perhentian bas (Allamanda)': {
    landmark: { EN: 'Kolej Allamanda residential block front', BM: 'Hadapan blok kediaman Kolej Allamanda', Sarawak: 'Depan blok Kolej Allamanda', AR: 'أمام مبنى كلية ألاماندا السكني', ZH: 'Allamanda 宿舍区楼前' },
    shelter: { EN: 'Sheltered bus bay along loop road', BM: 'Bay bas berbumbung sepanjang jalan laluan', Sarawak: 'Pondok bas sepanjang jalan loop', AR: 'رصيف مظلل على طول طريق الحلقة', ZH: '环线道路旁有顶停靠湾' },
    placeIds: ['allamanda'],
  },
  'Perhentian bas (Dahlia)': {
    landmark: { EN: 'Kolej Dahlia / Sakura junction', BM: 'Persimpangan Kolej Dahlia / Sakura', Sarawak: 'Simpang Dahlia / Sakura', AR: 'تقاطع كلية داليا / ساكورا', ZH: 'Dahlia / Sakura 宿舍交叉口' },
    shelter: { EN: 'Shared shelter with medical bay sign', BM: 'Perlindungan dikongsi dengan petunjuk bay perubatan', Sarawak: 'Pondok sama ngan papan tanda medical', AR: 'مظلة مشتركة مع لافتة الرصيف الطبي', ZH: '共用候车亭，带医疗湾标识' },
    placeIds: ['sakura', 'fmhs'],
  },
  FSTS: {
    landmark: { EN: 'Faculty of Resource Science & Technology', BM: 'Fakulti Sains & Teknologi Sumber', Sarawak: 'Fakulti FSTS', AR: 'كلية علوم وتقنية الموارد', ZH: '资源科学与技术学院' },
    shelter: { EN: 'Faculty bus shelter with bench', BM: 'Perlindungan bas fakulti dengan bangku', Sarawak: 'Pondok fakulti ada bangku', AR: 'مظلة الكلية مع مقعد', ZH: '学院候车亭，带长椅' },
    placeIds: ['fsts'],
  },
  BHEPA: {
    landmark: { EN: 'HEPA sports complex & PITAS Islamic Centre', BM: 'Kompleks sukan HEPA & Pusat Islam PITAS', Sarawak: 'Kompleks HEPA ngan PITAS', AR: 'مجمع HEPA الرياضي والمركز الإسلامي PITAS', ZH: 'HEPA 体育中心与 PITAS 伊斯兰中心' },
    shelter: { EN: 'Wide covered bay, high traffic', BM: 'Bay berbumbung luas, lalu lintas tinggi', Sarawak: 'Bay luas berbumbung, orang banyak', AR: 'رصيف مظلل واسع، حركة مرتفعة', ZH: '宽敞有顶停靠湾，客流大' },
    placeIds: ['hepa', 'pitas', 'fsts', 'feb', 'flc', 'detar'],
  },
  'Perhentian Lake View': {
    landmark: { EN: 'Lake View promenade near student pavilion', BM: 'Pesisir Lake View berhampiran pavilion pelajar', Sarawak: 'Tepi tasik Lake View dek pavilion', AR: 'كورنيش Lake View قرب جناح الطلاب', ZH: 'Lake View 湖畔步道，近学生活动中心' },
    shelter: { EN: 'Open bay with lake breeze (no roof)', BM: 'Bay terbuka dengan angin tasik (tiada bumbung)', Sarawak: 'Bay terbuka, angin tasik (sik dak bumbung)', AR: 'رصيف مكشوف بنسمة البحيرة', ZH: '露天停靠湾，湖风（无顶）' },
    placeIds: ['kenanga', 'fssk', 'pavi'],
  },
  'Perhentian Bas (Cempaka)': {
    landmark: { EN: 'Kolej Cempaka & Kolej Kasturi entrance', BM: 'Pintu masuk Kolej Cempaka & Kasturi', Sarawak: 'Pintu masuk Cempaka ngan Kasturi', AR: 'مدخل كلية تشيمباكا وكاستوري', ZH: 'Cempaka 与 Kasturi 宿舍入口' },
    shelter: { EN: 'Covered Cempaka shelter with seats', BM: 'Perlindungan Cempaka berbumbung dengan tempat duduk', Sarawak: 'Pondok Cempaka ada kerusi', AR: 'مظلة تشيمباكا مع مقاعد', ZH: 'Cempaka 有顶候车亭，带座椅' },
    placeIds: ['cempaka', 'kasturi'],
  },
  'Perhentian Water Tower (BRC)': {
    landmark: { EN: 'Bunga Raya College water tower landmark', BM: 'Menara air Kolej Bunga Raya (BRC)', Sarawak: 'Menara air BRC', AR: 'معلم برج مياه كلية بونغا رايا', ZH: 'Bunga Raya 宿舍水塔地标' },
    shelter: { EN: 'Bay under the water tower shade', BM: 'Bay di bawah naungan menara air', Sarawak: 'Bay bawah menara air', AR: 'رصيف تحت ظل برج المياه', ZH: '水塔阴影下的停靠湾' },
    placeIds: ['bungaraya', 'taz'],
  },
  'FAB (Return)': {
    landmark: { EN: 'FAB loop return point (inbound lane)', BM: 'Titik pulang FAB (lorong masuk)', Sarawak: 'Titik pulang FAB (jalan masuk)', AR: 'نقطة عودة FAB (مسار الدخول)', ZH: 'FAB 环线返程点（进城车道）' },
    shelter: { EN: 'Same FAB bay, inbound side', BM: 'Bay FAB yang sama, sebelah masuk', Sarawak: 'Bay FAB sama, seblah masuk', AR: 'نفس رصيف FAB، جهة الدخول', ZH: '同 FAB 停靠湾，入城侧' },
    placeIds: ['faca'],
  },
  'Pusat Info (Terminal)': {
    landmark: { EN: 'Loop terminal at the Information Centre', BM: 'Terminal laluan di Pusat Maklumat', Sarawak: 'Terminal laluan dek Pusat Maklumat', AR: 'محطة نهاية الحلقة عند مركز المعلومات', ZH: '信息中心环线总站' },
    shelter: { EN: 'Terminal bay, all riders alight here', BM: 'Bay terminal, semua penumpang turun di sini', Sarawak: 'Bay terminal, semua turun sitok', AR: 'رصيف المحطة النهائية، ينزل الجميع هنا', ZH: '总站停靠湾，全员在此下车' },
    placeIds: ['cais', 'detar'],
  },
  'Kolej Rafflesia': {
    landmark: { EN: 'Kolej Rafflesia main foyer', BM: 'Foyer utama Kolej Rafflesia', Sarawak: 'Foyer utama Kolej Rafflesia', AR: 'بهو كلية رافليسيا الرئيسي', ZH: 'Rafflesia 宿舍主大厅' },
    shelter: { EN: 'Main Foyer Bay, sheltered walkway', BM: 'Bay Foyer Utama, laluan berbumbung', Sarawak: 'Bay Foyer, jalan berbumbung', AR: 'رصيف البهو الرئيسي، ممر مظلل', ZH: '主大厅湾，带顶连道' },
    placeIds: ['rafflesia'],
  },
  'Hadapan Asma Cake House': {
    landmark: { EN: 'Local landmark: Asma Cake House front', BM: 'Mercu tanda: Hadapan Asma Cake House', Sarawak: 'Depan kedai Asma Cake', AR: 'معلم محلي: أمام Asma Cake House', ZH: '地标：Asma Cake House 门前' },
    shelter: { EN: 'Roadside bay, no shelter', BM: 'Bay tepi jalan, tiada perlindungan', Sarawak: 'Bay tepi jalan, sik dak pondok', AR: 'رصيف على الطريق، بلا مظلة', ZH: '路边停靠湾，无遮挡' },
    placeIds: ['sakura'],
  },
  'Lorong 8 Desa Ilmu': {
    landmark: { EN: 'Desa Ilmu housing — Lorong 8 junction', BM: 'Perumahan Desa Ilmu — persimpangan Lorong 8', Sarawak: 'Desa Ilmu — simpang Lorong 8', AR: 'إسكان ديسا علمو — تقاطع لورونغ 8', ZH: 'Desa Ilmu 住宅区 — Lorong 8 路口' },
    shelter: { EN: 'Street bay near shoplots', BM: 'Bay jalan berhampiran kedai', Sarawak: 'Bay jalan dek kedai', AR: 'رصيف شارع قرب المتاجر', ZH: '商铺区旁街道湾' },
    placeIds: ['fmhs'],
  },
  'Kolej Rafflesia (Return)': {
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
