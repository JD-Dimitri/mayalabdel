// Fiche RUCHER (MAY-07, MAY-08, MAY-09 — 06/12/2026).
//
// Le rucher réutilise le « lieu de récolte » existant (point GPS, altitude,
// relief et climat calculés) : aucune nouvelle entité. On y ajoute une fiche
// descriptive facultative : identité, localisation lisible, relief,
// environnement naturel, botanique et conditions d'accès.
//
// Règles :
//  - le client ne voit JAMAIS le point GPS ni l'adresse (protection des ruchers) ;
//  - le nom n'est montré au client que s'il est saisi dans « Nom affiché au
//    client » (le nom interne peut contenir une adresse ou un point GPS) ;
//  - l'accès motorisé est une information interne : jamais affiché ;
//  - l'héliportage n'apparaît que s'il est coché (réalité du rucher) ;
//  - rien n'est inventé : un champ vide est simplement masqué.

const L = (fr, en, ar, zh, ja, ko) => ({ fr, en, ar, zh, ja, ko });

export const SECTORS = {
  nord: L("Nord", "North", "الشمال", "北部", "北部", "북부"),
  sud: L("Sud", "South", "الجنوب", "南部", "南部", "남부"),
  est: L("Est", "East", "الشرق", "东部", "東部", "동부"),
  ouest: L("Ouest", "West", "الغرب", "西部", "西部", "서부"),
  centre: L("Centre", "Centre", "الوسط", "中部", "中央部", "중부"),
};

export const RELIEFS = {
  montagne: L("Montagne", "Mountain", "جبل", "山地", "山岳", "산악"),
  plaine: L("Plaine", "Plain", "سهل", "平原", "平野", "평야"),
  plateau: L("Plateau", "Plateau", "هضبة", "高原", "台地", "고원"),
  vallee: L("Vallée", "Valley", "وادٍ", "山谷", "谷", "계곡"),
  cirque: L("Cirque", "Cirque", "حوض جبلي", "冰斗", "圏谷", "권곡"),
  pente: L("Pente", "Slope", "منحدر", "斜坡", "斜面", "경사지"),
  accidente: L("Terrain accidenté", "Rugged terrain", "أرض وعرة", "崎岖地形", "起伏の激しい地形", "험한 지형"),
  rempart: L("Rempart", "Rampart cliff", "جرف صخري", "峭壁", "断崖", "절벽"),
  ravine: L("Ravine", "Ravine", "أخدود", "沟壑", "峡谷", "협곡"),
  volcanique: L("Zone volcanique", "Volcanic area", "منطقة بركانية", "火山区", "火山地帯", "화산 지대"),
  littoral: L("Littoral", "Coastline", "ساحل", "海岸", "沿岸", "해안"),
};

export const ENVIRONMENTS = {
  "foret-seche": L("Forêt sèche", "Dry forest", "غابة جافة", "干燥森林", "乾燥林", "건조림"),
  "foret-humide": L("Forêt humide", "Humid forest", "غابة رطبة", "湿润森林", "湿潤林", "습윤림"),
  "foret-semi-seche": L("Forêt semi-sèche", "Semi-dry forest", "غابة شبه جافة", "半干燥森林", "半乾燥林", "반건조림"),
  "foret-tropicale": L("Forêt tropicale", "Tropical forest", "غابة استوائية", "热带森林", "熱帯林", "열대림"),
  clairiere: L("Clairière", "Clearing", "فسحة في الغابة", "林间空地", "林間の空き地", "숲속 빈터"),
  lisiere: L("Lisière forestière", "Forest edge", "حافة الغابة", "森林边缘", "森の縁", "숲 가장자리"),
  "bord-ravine": L("Bord de ravine", "Ravine edge", "حافة الأخدود", "沟壑边缘", "峡谷の縁", "협곡 가장자리"),
  "proche-ravine": L("Proximité d’une ravine", "Near a ravine", "بالقرب من أخدود", "靠近沟壑", "峡谷の近く", "협곡 인근"),
  "proche-remparts": L("Proximité de remparts", "Near rampart cliffs", "بالقرب من الجروف", "靠近峭壁", "断崖の近く", "절벽 인근"),
  "proche-mer": L("Proximité de la mer", "Near the sea", "بالقرب من البحر", "靠近大海", "海の近く", "바다 인근"),
  littoral: L("Littoral", "Coastline", "ساحل", "海岸", "沿岸", "해안"),
  plaine: L("Plaine", "Plain", "سهل", "平原", "平野", "평야"),
  montagne: L("Montagne", "Mountain", "جبل", "山地", "山岳", "산악"),
  hauts: L("Hauts de La Réunion", "Highlands of Réunion", "مرتفعات لا ريونيون", "留尼汪高地", "レユニオン高地", "레위니옹 고지대"),
  volcanique: L("Environnement volcanique", "Volcanic environment", "بيئة بركانية", "火山环境", "火山環境", "화산 환경"),
  agricole: L("Zone agricole", "Farmland", "منطقة زراعية", "农业区", "農業地帯", "농업 지대"),
  naturelle: L("Zone naturelle", "Natural area", "منطقة طبيعية", "自然区", "自然地域", "자연 지역"),
};

export const ACCESS_MODES = {
  pied: L("Accès à pied", "On foot", "سيرًا على الأقدام", "步行可达", "徒歩", "도보"),
  sentier: L("Par sentier", "By trail", "عبر مسلك", "经小径", "山道経由", "오솔길"),
  "pedestre-difficile": L("Accès pédestre difficile", "Difficult walking access", "وصول صعب سيرًا", "步行艰难", "困難な徒歩ルート", "어려운 도보 접근"),
  "marche-longue": L("Marche prolongée", "Long walk", "مشي طويل", "长途步行", "長時間の徒歩", "장시간 도보"),
  "transport-particulier": L("Transport particulier", "Special transport", "نقل خاص", "特殊运输", "特別な輸送", "특수 운송"),
  heliportage: L("Héliportage", "Helicopter transport", "نقل بالمروحية", "直升机运输", "ヘリコプター輸送", "헬기 운송"),
};

export const DIFFICULTIES = {
  facile: L("Facile", "Easy", "سهل", "容易", "易しい", "쉬움"),
  moderee: L("Modérée", "Moderate", "متوسط", "中等", "中程度", "보통"),
  difficile: L("Difficile", "Difficult", "صعب", "困难", "困難", "어려움"),
  "tres-difficile": L("Très difficile", "Very difficult", "صعب جدًا", "非常困难", "非常に困難", "매우 어려움"),
};

/** Accès motorisé : information interne seulement (jamais montrée au client). */
export const MOTORIZED = { possible: "Possible", limitee: "Limitée", impossible: "Impossible" };

/** Libellés de la fiche client (sections III, IV, V). */
export const APIARY_TEXT = {
  fr: { origin: "Origine du miel", apiary: "Rucher", territory: "Île ou territoire", sector: "Secteur", commune: "Commune", city: "Ville", place: "Lieu-dit", area: "Localisation", altitude: "Altitude", botanical: "Origine botanique", terroir: "Terroir", nature: "Environnement naturel", relief: "Relief", environment: "Milieu", flora: "Flore environnante", melliferous: "Espèces mellifères", ecology: "Particularités écologiques", access: "Accès au rucher", modes: "Mode d’accès", walk: "Temps de marche", distance: "Distance à pied", drop: "Dénivelé", difficulty: "Difficulté", terrain: "Nature du terrain", features: "Le terrain", slopes: "pentes", ravines: "ravines", ramparts: "remparts", minutes: "min", km: "km", m: "m" },
  en: { origin: "Origin of the honey", apiary: "Apiary", territory: "Island or territory", sector: "Area", commune: "Municipality", city: "Town", place: "Locality", area: "Location", altitude: "Altitude", botanical: "Botanical origin", terroir: "Terroir", nature: "Natural environment", relief: "Terrain", environment: "Habitat", flora: "Surrounding flora", melliferous: "Nectar plants", ecology: "Ecological features", access: "Access to the apiary", modes: "Access", walk: "Walking time", distance: "Walking distance", drop: "Elevation gain", difficulty: "Difficulty", terrain: "Ground", features: "The terrain", slopes: "slopes", ravines: "ravines", ramparts: "rampart cliffs", minutes: "min", km: "km", m: "m" },
  ar: { origin: "أصل العسل", apiary: "المنحل", territory: "الجزيرة أو الإقليم", sector: "القطاع", commune: "البلدية", city: "المدينة", place: "الموضع", area: "الموقع", altitude: "الارتفاع", botanical: "الأصل النباتي", terroir: "الموطن", nature: "البيئة الطبيعية", relief: "التضاريس", environment: "الوسط", flora: "النباتات المحيطة", melliferous: "النباتات الرحيقية", ecology: "الخصائص البيئية", access: "الوصول إلى المنحل", modes: "طريقة الوصول", walk: "مدة المشي", distance: "مسافة المشي", drop: "فارق الارتفاع", difficulty: "الصعوبة", terrain: "طبيعة الأرض", features: "الأرض", slopes: "منحدرات", ravines: "أخاديد", ramparts: "جروف", minutes: "دقيقة", km: "كم", m: "م" },
  zh: { origin: "蜂蜜产地", apiary: "蜂场", territory: "岛屿或地区", sector: "区域", commune: "市镇", city: "城镇", place: "地名", area: "位置", altitude: "海拔", botanical: "植物来源", terroir: "风土", nature: "自然环境", relief: "地形", environment: "生境", flora: "周边植物", melliferous: "蜜源植物", ecology: "生态特点", access: "前往蜂场", modes: "到达方式", walk: "步行时间", distance: "步行距离", drop: "爬升高度", difficulty: "难度", terrain: "地面性质", features: "地形特征", slopes: "斜坡", ravines: "沟壑", ramparts: "峭壁", minutes: "分钟", km: "公里", m: "米" },
  ja: { origin: "蜂蜜の産地", apiary: "養蜂場", territory: "島・地域", sector: "地区", commune: "市町村", city: "町", place: "地名", area: "所在地", altitude: "標高", botanical: "植物由来", terroir: "テロワール", nature: "自然環境", relief: "地形", environment: "環境", flora: "周辺の植物", melliferous: "蜜源植物", ecology: "生態的特徴", access: "養蜂場へのアクセス", modes: "アクセス方法", walk: "徒歩時間", distance: "徒歩距離", drop: "標高差", difficulty: "難易度", terrain: "地面の性質", features: "地形", slopes: "斜面", ravines: "峡谷", ramparts: "断崖", minutes: "分", km: "km", m: "m" },
  ko: { origin: "꿀의 원산지", apiary: "양봉장", territory: "섬 또는 지역", sector: "구역", commune: "코뮌", city: "도시", place: "지명", area: "위치", altitude: "고도", botanical: "식물 기원", terroir: "테루아", nature: "자연 환경", relief: "지형", environment: "서식 환경", flora: "주변 식물", melliferous: "밀원 식물", ecology: "생태적 특징", access: "양봉장 접근", modes: "접근 방법", walk: "도보 시간", distance: "도보 거리", drop: "고도차", difficulty: "난이도", terrain: "지면 특성", features: "지형", slopes: "경사", ravines: "협곡", ramparts: "절벽", minutes: "분", km: "km", m: "m" },
};

export const labelOf = (dict, key, lang = "fr") => (dict[key] ? dict[key][lang] || dict[key].fr : key);

const s = (v, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const n = (v, min, max) => { if (v === null || v === undefined || v === "") return null; const x = Number(String(v).replace(",", ".")); return Number.isFinite(x) && x >= min && x <= max ? Math.round(x * 100) / 100 : null; };
const keys = (list, dict) => [...new Set((Array.isArray(list) ? list : []).filter((k) => Object.prototype.hasOwnProperty.call(dict, k)))];

/** Nettoie la fiche rucher saisie dans /admin/gestion. */
export function cleanApiary(p = {}) {
  const a = p.access || {};
  return {
    displayName: s(p.displayName, 120),
    status: p.status === "archive" ? "archive" : "actif",
    description: s(p.description, 2000),
    country: s(p.country, 80),
    territory: s(p.territory, 80),
    sector: Object.prototype.hasOwnProperty.call(SECTORS, p.sector) ? p.sector : "",
    commune: s(p.commune, 120),
    city: s(p.city, 120),
    place: s(p.place, 160),
    area: s(p.area, 200),
    geoDescription: s(p.geoDescription, 2000),
    reliefs: keys(p.reliefs, RELIEFS),
    reliefOther: s(p.reliefOther, 160),
    environments: keys(p.environments, ENVIRONMENTS),
    environmentOther: s(p.environmentOther, 160),
    flora: s(p.flora, 1000),
    melliferous: s(p.melliferous, 1000),
    botanicalOrigin: s(p.botanicalOrigin, 300),
    terroir: s(p.terroir, 2000),
    ecology: s(p.ecology, 2000),
    natureDescription: s(p.natureDescription, 2000),
    extra: s(p.extra, 2000),
    access: {
      modes: keys(a.modes, ACCESS_MODES),
      modeOther: s(a.modeOther, 160),
      walkMinutes: n(a.walkMinutes, 0, 1440),
      distanceKm: n(a.distanceKm, 0, 200),
      dropM: n(a.dropM, 0, 4000),
      difficulty: Object.prototype.hasOwnProperty.call(DIFFICULTIES, a.difficulty) ? a.difficulty : "",
      terrain: s(a.terrain, 300),
      slopes: Boolean(a.slopes),
      ravines: Boolean(a.ravines),
      ramparts: Boolean(a.ramparts),
      motorized: Object.prototype.hasOwnProperty.call(MOTORIZED, a.motorized) ? a.motorized : "",
      description: s(a.description, 2000),
      // V4 : accès détaillés en texte libre — INTERNES (jamais transmis au client
      // sans autorisation explicite : chemins, voiture, hélicoptère).
      footText: s(a.footText, 1500),
      carText: s(a.carText, 1500),
      heliText: s(a.heliText, 1500),
      pathDescription: s(a.pathDescription, 2000),
      pathType: s(a.pathType, 160),
      pathState: s(a.pathState, 160),
      difficultiesText: s(a.difficultiesText, 1500),
      durationText: s(a.durationText, 160),
      observations: s(a.observations, 2000),
    },
  };
}

/** Fiche rucher vue par le client : sans GPS, sans adresse, sans accès motorisé, champs vides retirés. */
export function publicApiary(site) {
  const p = site?.apiary;
  if (!p) return Number.isFinite(site?.altitudeM) ? { altitudeM: site.altitudeM } : null;
  const a = p.access || {};
  const out = {
    name: p.displayName, description: p.description, territory: p.territory || p.country, sector: p.sector,
    commune: p.commune, city: p.city, place: p.place, area: p.area, geoDescription: p.geoDescription,
    altitudeM: Number.isFinite(site.altitudeM) ? site.altitudeM : null,
    reliefs: p.reliefs, reliefOther: p.reliefOther, environments: p.environments, environmentOther: p.environmentOther,
    flora: p.flora, melliferous: p.melliferous, botanicalOrigin: p.botanicalOrigin, terroir: p.terroir,
    ecology: p.ecology, natureDescription: p.natureDescription,
    access: {
      modes: a.modes || [], modeOther: a.modeOther, walkMinutes: a.walkMinutes, distanceKm: a.distanceKm, dropM: a.dropM,
      difficulty: a.difficulty, terrain: a.terrain, slopes: a.slopes, ravines: a.ravines, ramparts: a.ramparts, description: a.description,
    },
  };
  const empty = (v) => v === "" || v === null || v === undefined || v === false || (Array.isArray(v) && !v.length);
  for (const k of Object.keys(out.access)) if (empty(out.access[k])) delete out.access[k];
  if (!Object.keys(out.access).length) delete out.access;
  for (const k of Object.keys(out)) if (empty(out[k])) delete out[k];
  return Object.keys(out).length ? out : null;
}
