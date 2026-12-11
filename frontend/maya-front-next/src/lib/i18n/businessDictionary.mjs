// Dictionnaire métier MAYALABDEL (FR → EN, AR, ZH, JA, KO) — 11/12/2026.
//
// Termes récurrents traduits et relus une fois pour toutes : ils sont réutilisés
// SANS appel à un service externe (fiches clients, futurs espaces Collaboration et
// Clients Collaboration). Une correction manuelle validée dans /admin/gestion reste
// prioritaire sur ce dictionnaire.
//
// Règles linguistiques validées :
// - les noms scientifiques ne figurent pas ici et ne sont jamais traduits ;
// - les noms géographiques officiels des communes et lieux (Saint-Denis, Cilaos, Piton de
//   la Fournaise…) sont conservés tels quels ; seuls les territoires ont un exonyme ;
// - les noms locaux de plantes sans équivalent reconnu (Tan Rouge) sont conservés.
//
// Ajouter un terme : une ligne t(domaine, fr, en, ar, zh, ja, ko).

import { SECTORS, RELIEFS, ENVIRONMENTS, ACCESS_MODES, DIFFICULTIES } from "../gestion/apiary.mjs";
import { WEATHER_LABELS } from "../gestion/i18n.mjs";

export const DICT_LANGS = ["en", "ar", "zh", "ja", "ko"];
const ENTRIES = [];
const t = (domain, fr, en, ar, zh, ja, ko) => ENTRIES.push({ domain, fr, en, ar, zh, ja, ko });

// ── Apiculture ──────────────────────────────────────────────────────────────
t("apiculture", "Apiculture", "Beekeeping", "تربية النحل", "养蜂业", "養蜂", "양봉");
t("apiculture", "Apiculteur", "Beekeeper", "نحّال", "养蜂人", "養蜂家", "양봉가");
t("apiculture", "Apicultrice", "Beekeeper", "نحّالة", "养蜂人", "養蜂家", "양봉가");
t("apiculture", "Rucher", "Apiary", "منحل", "蜂场", "養蜂場", "양봉장");
t("apiculture", "Ruche", "Hive", "خلية نحل", "蜂箱", "巣箱", "벌통");
t("apiculture", "Ruches", "Hives", "خلايا النحل", "蜂箱", "巣箱", "벌통");
t("apiculture", "Abeille", "Bee", "نحلة", "蜜蜂", "ミツバチ", "꿀벌");
t("apiculture", "Abeilles", "Bees", "النحل", "蜜蜂", "ミツバチ", "꿀벌");
t("apiculture", "Abeille noire", "Black bee", "النحلة السوداء", "黑蜂", "黒いミツバチ", "검은 꿀벌");
t("apiculture", "Abeilles noires", "Black bees", "النحل الأسود", "黑蜂", "黒いミツバチ", "검은 꿀벌");
t("apiculture", "Essaim", "Swarm", "طرد نحل", "蜂群", "分蜂群", "분봉군");
t("apiculture", "Colonie", "Colony", "طائفة نحل", "蜂群", "蜂群", "봉군");
t("apiculture", "Cadre", "Frame", "إطار", "巢框", "巣枠", "벌집틀");
t("apiculture", "Nectar", "Nectar", "رحيق", "花蜜", "花蜜", "화밀");
t("apiculture", "Miellée", "Honey flow", "موسم تدفق الرحيق", "流蜜期", "流蜜期", "유밀기");
t("apiculture", "Pollen", "Pollen", "حبوب اللقاح", "花粉", "花粉", "꽃가루");
t("apiculture", "Propolis", "Propolis", "العكبر", "蜂胶", "プロポリス", "프로폴리스");
t("apiculture", "Cire d'abeille", "Beeswax", "شمع العسل", "蜂蜡", "蜜蝋", "밀랍");
t("apiculture", "Gelée royale", "Royal jelly", "غذاء ملكات النحل", "蜂王浆", "ローヤルゼリー", "로열젤리");
t("apiculture", "Miel", "Honey", "عسل", "蜂蜜", "蜂蜜", "꿀");
t("apiculture", "Miel cru", "Raw honey", "عسل خام", "生蜂蜜", "生はちみつ", "생꿀");
t("apiculture", "Miel monofloral", "Monofloral honey", "عسل أحادي الزهرة", "单花蜜", "単花蜜", "단화밀");
t("apiculture", "Miel multifloral", "Multifloral honey", "عسل متعدد الأزهار", "百花蜜", "百花蜜", "잡화꿀");
t("apiculture", "Miel toutes fleurs", "Wildflower honey", "عسل الأزهار البرية", "百花蜜", "百花蜜", "야생화꿀");
t("apiculture", "Mille fleurs", "Wildflower", "ألف زهرة", "百花", "百花", "야생화");
t("apiculture", "Miel de montagne", "Mountain honey", "عسل الجبل", "山地蜂蜜", "山の蜂蜜", "산꿀");
t("apiculture", "Miel de forêt", "Forest honey", "عسل الغابة", "森林蜂蜜", "森の蜂蜜", "숲꿀");

// ── Récoltes ────────────────────────────────────────────────────────────────
t("recolte", "Récolte", "Harvest", "الحصاد", "采收", "採蜜", "수확");
t("recolte", "Récoltes", "Harvests", "الحصادات", "采收", "採蜜", "수확");
t("recolte", "Extraction", "Extraction", "الاستخلاص", "取蜜", "採蜜作業", "채밀");
t("recolte", "Extraction à froid", "Cold extraction", "استخلاص على البارد", "冷萃取", "低温抽出", "저온 추출");
t("recolte", "Maturation", "Maturation", "النضج", "熟化", "熟成", "숙성");
t("recolte", "Mise en pot", "Jarring", "التعبئة في برطمانات", "装瓶", "瓶詰め", "병입");
t("recolte", "Récolte manuelle", "Hand harvest", "حصاد يدوي", "人工采收", "手作業での採蜜", "수작업 수확");

// ── Variétés de miels (noms commerciaux) ────────────────────────────────────
t("variete", "Fleur rouge", "Red Flower", "الزهرة الحمراء", "红花", "赤い花", "붉은 꽃");
t("variete", "Fleur jaune", "Yellow Flower", "الزهرة الصفراء", "黄花", "黄色い花", "노란 꽃");
t("variete", "Fleur verte", "Green Flower", "الزهرة الخضراء", "绿花", "緑の花", "초록 꽃");
t("variete", "Fleur bleue", "Blue Flower", "الزهرة الزرقاء", "蓝花", "青い花", "파란 꽃");
t("variete", "Fleur blanche", "White Flower", "الزهرة البيضاء", "白花", "白い花", "흰 꽃");
t("variete", "Fleur violette", "Violet Flower", "الزهرة البنفسجية", "紫花", "紫の花", "보라색 꽃");
t("variete", "Fleur rose", "Pink Flower", "الزهرة الوردية", "粉花", "ピンクの花", "분홍 꽃");
t("variete", "Fleur orange", "Orange Flower", "الزهرة البرتقالية", "橙花", "オレンジの花", "주황 꽃");
t("variete", "Fleur de volcan", "Volcano Flower", "زهرة البركان", "火山之花", "火山の花", "화산의 꽃");
t("variete", "Fleur de corail", "Coral Flower", "زهرة المرجان", "珊瑚之花", "珊瑚の花", "산호 꽃");
t("variete", "Fleur de mer", "Sea Flower", "زهرة البحر", "海之花", "海の花", "바다 꽃");
t("variete", "Baie rose", "Pink Peppercorn", "الفلفل الوردي", "粉红胡椒", "ピンクペッパー", "핑크페퍼");
t("variete", "Baies roses", "Pink Peppercorns", "الفلفل الوردي", "粉红胡椒", "ピンクペッパー", "핑크페퍼");
t("variete", "Letchi", "Lychee", "ليتشي", "荔枝", "ライチ", "리치");
t("variete", "Litchi", "Lychee", "ليتشي", "荔枝", "ライチ", "리치");
t("variete", "Longani", "Longan", "لونجان", "龙眼", "龍眼", "용안");
t("variete", "Goyavier", "Strawberry Guava", "الجوافة الفراولية", "草莓番石榴", "ストロベリーグアバ", "딸기구아바");
t("variete", "Eucalyptus", "Eucalyptus", "الأوكالبتوس", "桉树", "ユーカリ", "유칼립투스");
t("variete", "Café", "Coffee", "القهوة", "咖啡", "コーヒー", "커피");
t("variete", "Agrumes", "Citrus", "الحمضيات", "柑橘", "柑橘類", "감귤류");
t("variete", "Cannelle", "Cinnamon", "القرفة", "肉桂", "シナモン", "계피");
t("variete", "Cannelle blanche", "White Cinnamon", "القرفة البيضاء", "白肉桂", "ホワイトシナモン", "흰 계피");
t("variete", "Vétiver", "Vetiver", "نجيل الهند", "香根草", "ベチバー", "베티버");
t("variete", "Tan rouge", "Tan Rouge", "تان روج", "Tan Rouge", "タン・ルージュ", "탕 루주");
t("variete", "Forêt", "Forest", "الغابة", "森林", "森", "숲");
t("variete", "Montagne", "Mountain", "الجبل", "山地", "山", "산");

// ── Origines botaniques, espèces, flore ─────────────────────────────────────
t("botanique", "Essence de cannelle", "Cinnamon essence", "خلاصة القرفة", "肉桂精华", "シナモンエッセンス", "계피 에센스");
t("botanique", "Espèce endémique", "Endemic species", "نوع مستوطن", "特有物种", "固有種", "고유종");
t("botanique", "Espèces endémiques", "Endemic species", "أنواع مستوطنة", "特有物种", "固有種", "고유종");
t("botanique", "Espèces endémiques rares", "Rare endemic species", "أنواع مستوطنة نادرة", "稀有特有物种", "希少な固有種", "희귀 고유종");
t("botanique", "Espèce indigène", "Native species", "نوع محلي أصيل", "本土物种", "在来種", "자생종");
t("botanique", "Espèces indigènes", "Native species", "أنواع محلية أصيلة", "本土物种", "在来種", "자생종");
t("botanique", "Espèce exotique", "Introduced species", "نوع دخيل", "外来物种", "外来種", "외래종");
t("botanique", "Espèces exotiques", "Introduced species", "أنواع دخيلة", "外来物种", "外来種", "외래종");
t("botanique", "Flore endémique", "Endemic flora", "نباتات مستوطنة", "特有植物群", "固有植物相", "고유 식물상");
t("botanique", "Flore indigène", "Native flora", "نباتات محلية أصيلة", "本土植物群", "在来植物相", "자생 식물상");
t("botanique", "Plantes mellifères", "Nectar plants", "نباتات رحيقية", "蜜源植物", "蜜源植物", "밀원 식물");
t("botanique", "Origine botanique", "Botanical origin", "الأصل النباتي", "植物来源", "植物由来", "식물 기원");
t("botanique", "Floraison", "Flowering", "الإزهار", "花期", "開花", "개화");
t("botanique", "Biodiversité", "Biodiversity", "التنوع البيولوجي", "生物多样性", "生物多様性", "생물다양성");
t("botanique", "Forêt primaire", "Primary forest", "غابة بكر", "原始森林", "原生林", "원시림");
t("botanique", "Forêt vierge", "Virgin forest", "غابة بكر", "原始森林", "原生林", "원시림");
t("botanique", "Forêt de bois de couleurs", "Native hardwood forest", "غابة الأخشاب الملونة", "彩木森林", "色木の森", "색목림");

// ── Terroirs, reliefs, milieux naturels ─────────────────────────────────────
t("terroir", "Terroir", "Terroir", "تيروار", "风土", "テロワール", "테루아");
t("terroir", "Haut terroir", "Highland terroir", "تيروار المرتفعات", "高地风土", "高地のテロワール", "고지대 테루아");
t("terroir", "Terres volcaniques", "Volcanic soils", "أراضٍ بركانية", "火山土壤", "火山性土壌", "화산토");
t("terroir", "Sol volcanique", "Volcanic soil", "تربة بركانية", "火山土壤", "火山性土壌", "화산토");
t("terroir", "Parc national", "National park", "حديقة وطنية", "国家公园", "国立公園", "국립공원");
t("terroir", "Parc national de La Réunion", "Réunion National Park", "الحديقة الوطنية في لا ريونيون", "留尼汪国家公园", "レユニオン国立公園", "레위니옹 국립공원");
t("terroir", "Patrimoine mondial de l'UNESCO", "UNESCO World Heritage", "التراث العالمي لليونسكو", "联合国教科文组织世界遗产", "ユネスコ世界遺産", "유네스코 세계유산");
t("terroir", "Zone protégée", "Protected area", "منطقة محمية", "保护区", "保護区域", "보호구역");
t("terroir", "Les Hauts", "The Highlands", "المرتفعات", "高地", "高地", "고지대");
t("terroir", "Les Bas", "The Lowlands", "الأراضي المنخفضة", "低地", "低地", "저지대");
t("terroir", "Boisé", "Wooded", "مشجّر", "林木繁茂", "森に覆われた", "숲이 우거진");
t("terroir", "Humide", "Humid", "رطب", "湿润", "湿潤", "습한");
t("terroir", "Sec", "Dry", "جاف", "干燥", "乾燥した", "건조한");
t("terroir", "Venteux", "Windy", "عاصف", "多风", "風の強い", "바람이 많은");
t("terroir", "Ensoleillé", "Sunny", "مشمس", "阳光充足", "日当たりの良い", "햇볕이 잘 드는");
t("terroir", "Escarpé", "Steep", "شديد الانحدار", "陡峭", "険しい", "가파른");
t("terroir", "Pentu", "Sloping", "منحدر", "倾斜", "傾斜のある", "경사진");
t("terroir", "Rocailleux", "Rocky", "صخري", "多岩石", "岩の多い", "바위가 많은");
t("terroir", "Glissant", "Slippery", "زلق", "湿滑", "滑りやすい", "미끄러운");
t("terroir", "Boueux", "Muddy", "موحل", "泥泞", "ぬかるんだ", "진흙투성이의");

// ── Accès ───────────────────────────────────────────────────────────────────
t("acces", "Hélico", "Helicopter", "مروحية", "直升机", "ヘリコプター", "헬리콥터");
t("acces", "Hélicoptère", "Helicopter", "مروحية", "直升机", "ヘリコプター", "헬리콥터");
t("acces", "À pied", "On foot", "سيرًا على الأقدام", "步行", "徒歩", "도보");
t("acces", "Sentier", "Trail", "مسلك", "小径", "山道", "오솔길");
t("acces", "Randonnée", "Hike", "نزهة سيرًا", "徒步", "ハイキング", "하이킹");
t("acces", "4x4", "4x4", "دفع رباعي", "四驱车", "四輪駆動車", "사륜구동");

// ── Territoires (exonymes officiels) ────────────────────────────────────────
t("geographie", "La Réunion", "Réunion", "لا ريونيون", "留尼汪", "レユニオン", "레위니옹");
t("geographie", "Réunion", "Réunion", "لا ريونيون", "留尼汪", "レユニオン", "레위니옹");
t("geographie", "Île de La Réunion", "Réunion Island", "جزيرة لا ريونيون", "留尼汪岛", "レユニオン島", "레위니옹섬");
t("geographie", "Océan Indien", "Indian Ocean", "المحيط الهندي", "印度洋", "インド洋", "인도양");
t("geographie", "Mayotte", "Mayotte", "مايوت", "马约特", "マヨット", "마요트");
t("geographie", "Madagascar", "Madagascar", "مدغشقر", "马达加斯加", "マダガスカル", "마다가스카르");
t("geographie", "Maurice", "Mauritius", "موريشيوس", "毛里求斯", "モーリシャス", "모리셔스");
t("geographie", "Île Maurice", "Mauritius", "موريشيوس", "毛里求斯", "モーリシャス", "모리셔스");
t("geographie", "France", "France", "فرنسا", "法国", "フランス", "프랑스");

// ── Analyses ────────────────────────────────────────────────────────────────
t("analyse", "Analyse", "Analysis", "تحليل", "检测", "分析", "분석");
t("analyse", "Analyses", "Analyses", "التحاليل", "检测", "分析", "분석");
t("analyse", "Rapport d'analyse", "Analysis report", "تقرير التحليل", "检测报告", "分析報告書", "분석 보고서");
t("analyse", "Analyse Eurofins", "Eurofins analysis", "تحليل يوروفينز", "Eurofins 检测", "ユーロフィン分析", "유로핀스 분석");
t("analyse", "Analyse principale Eurofins", "Main Eurofins analysis", "تحليل يوروفينز الرئيسي", "Eurofins 主要检测", "ユーロフィン主要分析", "유로핀스 주요 분석");
t("analyse", "Rapport complémentaire", "Supplementary report", "تقرير تكميلي", "补充报告", "補足報告書", "보충 보고서");
t("analyse", "Analyse pollinique", "Pollen analysis", "تحليل حبوب اللقاح", "花粉分析", "花粉分析", "화분 분석");
t("analyse", "Analyse physico-chimique", "Physicochemical analysis", "تحليل فيزيائي كيميائي", "理化分析", "理化学分析", "이화학 분석");
t("analyse", "Certificat", "Certificate", "شهادة", "证书", "証明書", "인증서");
t("analyse", "Fiche technique", "Technical data sheet", "بطاقة تقنية", "技术说明书", "技術資料", "기술 자료");
t("analyse", "Teneur en eau", "Moisture content", "نسبة الرطوبة", "含水量", "水分含量", "수분 함량");

// ── Dégustation ─────────────────────────────────────────────────────────────
t("degustation", "Dégustation", "Tasting", "التذوق", "品鉴", "テイスティング", "시음");
t("degustation", "Arômes", "Aromas", "الروائح", "香气", "香り", "향");
t("degustation", "Notes florales", "Floral notes", "نفحات زهرية", "花香", "フローラルな香り", "꽃향");
t("degustation", "Notes boisées", "Woody notes", "نفحات خشبية", "木质香", "ウッディな香り", "나무 향");
t("degustation", "Notes fruitées", "Fruity notes", "نفحات فاكهية", "果香", "フルーティーな香り", "과일 향");
t("degustation", "Notes épicées", "Spicy notes", "نفحات متبّلة", "辛香", "スパイシーな香り", "향신료 향");
t("degustation", "Saveur douce", "Mild flavour", "نكهة معتدلة", "口味柔和", "まろやかな味わい", "부드러운 맛");
t("degustation", "Saveur intense", "Intense flavour", "نكهة قوية", "口味浓郁", "濃厚な味わい", "진한 맛");
t("degustation", "Légère amertume", "Slight bitterness", "مرارة خفيفة", "微苦", "ほのかな苦味", "은은한 쓴맛");
t("degustation", "Texture crémeuse", "Creamy texture", "قوام كريمي", "质地绵密", "クリーミーな食感", "크리미한 질감");
t("degustation", "Texture liquide", "Runny texture", "قوام سائل", "质地稀薄", "とろりとした食感", "묽은 질감");
t("degustation", "Cristallisation fine", "Fine crystallisation", "تبلور ناعم", "细腻结晶", "細かな結晶", "고운 결정화");
t("degustation", "Cristallisation naturelle", "Natural crystallisation", "تبلور طبيعي", "自然结晶", "自然な結晶化", "자연 결정화");
t("degustation", "Couleur ambrée", "Amber colour", "لون كهرماني", "琥珀色", "琥珀色", "호박색");
t("degustation", "Couleur claire", "Light colour", "لون فاتح", "浅色", "明るい色", "밝은 색");
t("degustation", "Couleur foncée", "Dark colour", "لون داكن", "深色", "濃い色", "어두운 색");

// ── Conservation ────────────────────────────────────────────────────────────
t("conservation", "Conservation", "Storage", "الحفظ", "储存", "保存方法", "보관");
t("conservation", "À conserver à l'abri de la lumière", "Store away from light", "يُحفظ بعيدًا عن الضوء", "避光保存", "直射日光を避けて保存", "빛을 피해 보관");
t("conservation", "À conserver à l'abri de l'humidité", "Store in a dry place", "يُحفظ في مكان جاف", "防潮保存", "湿気を避けて保存", "습기를 피해 보관");
t("conservation", "À conserver à température ambiante", "Store at room temperature", "يُحفظ في درجة حرارة الغرفة", "常温保存", "常温で保存", "실온 보관");
t("conservation", "Ne pas mettre au réfrigérateur", "Do not refrigerate", "لا يوضع في الثلاجة", "请勿冷藏", "冷蔵庫に入れないでください", "냉장 보관하지 마세요");
t("conservation", "À consommer de préférence avant", "Best before", "يُفضّل استهلاكه قبل", "最佳食用日期", "賞味期限", "품질 유지 기한");
t("conservation", "Ne convient pas aux enfants de moins d'un an", "Not suitable for children under one year of age", "لا يناسب الأطفال دون سنة واحدة", "不适合一岁以下婴儿", "1歳未満の乳児には与えないでください", "1세 미만 영아에게는 적합하지 않습니다");

// ── Stocks, production ──────────────────────────────────────────────────────
t("stock", "Stock", "Stock", "المخزون", "库存", "在庫", "재고");
t("stock", "En stock", "In stock", "متوفر", "有货", "在庫あり", "재고 있음");
t("stock", "Rupture de stock", "Out of stock", "نفد من المخزون", "缺货", "在庫切れ", "품절");
t("stock", "Stock réservé", "Reserved stock", "مخزون محجوز", "已预留库存", "確保済み在庫", "예약 재고");
t("stock", "Stock libre", "Available stock", "مخزون متاح", "可用库存", "引当可能在庫", "가용 재고");
t("production", "Production", "Production", "الإنتاج", "生产", "生産", "생산");
t("production", "Prévision de production", "Production forecast", "توقعات الإنتاج", "产量预测", "生産予測", "생산 예측");
t("production", "Suivi de production", "Production tracking", "متابعة الإنتاج", "生产跟踪", "生産管理", "생산 추적");
t("production", "Conditionnement", "Packaging", "التعبئة", "包装", "包装", "포장");
t("production", "Bocal", "Jar", "برطمان", "罐", "瓶", "병");
t("production", "Bocaux", "Jars", "برطمانات", "罐", "瓶", "병");
t("production", "Coffret", "Gift box", "علبة هدايا", "礼盒", "化粧箱", "선물 상자");
t("production", "Coffrets", "Gift boxes", "علب هدايا", "礼盒", "化粧箱", "선물 상자");
t("production", "Lot", "Batch", "دفعة", "批次", "ロット", "로트");

// ── Réservations, commandes, distribution ───────────────────────────────────
t("commande", "Intérêt", "Interest", "اهتمام", "意向", "関心", "관심");
t("commande", "Réservation", "Reservation", "حجز", "预订", "予約", "예약");
t("commande", "Pré-réservation", "Pre-reservation", "حجز مبدئي", "预先预订", "仮予約", "사전 예약");
t("commande", "Réservation confirmée", "Confirmed reservation", "حجز مؤكد", "预订已确认", "予約確定", "예약 확정");
t("commande", "Commande", "Order", "طلب", "订单", "注文", "주문");
t("commande", "Commande en attente de confirmation", "Order awaiting confirmation", "طلب بانتظار التأكيد", "订单待确认", "確認待ちの注文", "확인 대기 중인 주문");
t("commande", "Commande confirmée", "Confirmed order", "طلب مؤكد", "订单已确认", "注文確定", "주문 확정");
t("commande", "En préparation", "Being prepared", "قيد التحضير", "准备中", "準備中", "준비 중");
t("commande", "Préparation", "Preparation", "التحضير", "备货", "準備", "준비");
t("commande", "Expédition", "Shipment", "الشحن", "发货", "発送", "발송");
t("commande", "Expédiée", "Shipped", "تم الشحن", "已发货", "発送済み", "발송됨");
t("commande", "Livraison", "Delivery", "التوصيل", "配送", "配達", "배송");
t("commande", "Retrait sur place", "Collection on site", "الاستلام في المكان", "现场自提", "現地受け取り", "현장 수령");
t("commande", "Distribution", "Distribution", "التوزيع", "分销", "配布", "유통");
t("commande", "Distribuée", "Distributed", "تم التوزيع", "已分发", "配布済み", "배포됨");
t("commande", "Annulée", "Cancelled", "ملغى", "已取消", "キャンセル済み", "취소됨");

// ── Périodes : saisons ──────────────────────────────────────────────────────
t("periode", "Printemps", "Spring", "الربيع", "春季", "春", "봄");
t("periode", "Été", "Summer", "الصيف", "夏季", "夏", "여름");
t("periode", "Automne", "Autumn", "الخريف", "秋季", "秋", "가을");
t("periode", "Hiver", "Winter", "الشتاء", "冬季", "冬", "겨울");
t("periode", "Été austral", "Southern summer", "الصيف الجنوبي", "南半球夏季", "南半球の夏", "남반구 여름");
t("periode", "Hiver austral", "Southern winter", "الشتاء الجنوبي", "南半球冬季", "南半球の冬", "남반구 겨울");
t("periode", "Saison des pluies", "Rainy season", "موسم الأمطار", "雨季", "雨季", "우기");
t("periode", "Saison sèche", "Dry season", "موسم الجفاف", "旱季", "乾季", "건기");
t("periode", "Saison cyclonique", "Cyclone season", "موسم الأعاصير", "气旋季节", "サイクロンシーズン", "사이클론 시즌");

// ── Libellés déjà traduits ailleurs (relief, milieux, accès, difficulté, secteur, météo) ─
for (const [domain, dict] of [["secteur", SECTORS], ["relief", RELIEFS], ["environnement", ENVIRONMENTS], ["acces", ACCESS_MODES], ["acces", DIFFICULTIES]]) {
  for (const v of Object.values(dict)) ENTRIES.push({ domain, ...v });
}
for (const [fr, tr] of Object.entries(WEATHER_LABELS)) ENTRIES.push({ domain: "meteo", fr, ...tr });

// ── Mois et périodes (« début janvier », « mi-mars », « fin novembre », « janvier à mars ») ──
const MONTHS = [
  ["janvier", "January", "يناير"], ["février", "February", "فبراير"], ["mars", "March", "مارس"], ["avril", "April", "أبريل"],
  ["mai", "May", "مايو"], ["juin", "June", "يونيو"], ["juillet", "July", "يوليو"], ["août", "August", "أغسطس"],
  ["septembre", "September", "سبتمبر"], ["octobre", "October", "أكتوبر"], ["novembre", "November", "نوفمبر"], ["décembre", "December", "ديسمبر"],
];
const monthOf = (i) => ({ fr: MONTHS[i][0], en: MONTHS[i][1], ar: MONTHS[i][2], zh: `${i + 1}月`, ja: `${i + 1}月`, ko: `${i + 1}월` });
const PERIOD_FORMS = {
  debut: { en: (m) => `early ${m}`, ar: (m) => `أوائل ${m}`, zh: (m) => `${m}初`, ja: (m) => `${m}上旬`, ko: (m) => `${m} 초` },
  mi: { en: (m) => `mid-${m}`, ar: (m) => `منتصف ${m}`, zh: (m) => `${m}中旬`, ja: (m) => `${m}中旬`, ko: (m) => `${m} 중순` },
  fin: { en: (m) => `late ${m}`, ar: (m) => `أواخر ${m}`, zh: (m) => `${m}底`, ja: (m) => `${m}下旬`, ko: (m) => `${m} 말` },
};
const RANGE = { en: (a, b) => `${a} to ${b}`, ar: (a, b) => `من ${a} إلى ${b}`, zh: (a, b) => `${a}至${b}`, ja: (a, b) => `${a}〜${b}`, ko: (a, b) => `${a}~${b}` };

// ── Recherche ───────────────────────────────────────────────────────────────
export const normalizeTerm = (s) => String(s || "")
  .normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/[’`]/g, "'").toLowerCase().replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim();
const INDEX = new Map();
for (const e of ENTRIES) { const k = normalizeTerm(e.fr); if (!INDEX.has(k)) INDEX.set(k, e); }

function monthIndex(word) {
  const n = normalizeTerm(word);
  return MONTHS.findIndex(([fr]) => normalizeTerm(fr) === n);
}
function periodPhrase(norm, lang) {
  let m = norm.match(/^(debut|mi|milieu|fin)[\s-]+(?:de |d')?([a-z]+)$/);
  if (m) {
    const i = monthIndex(m[2]); if (i < 0) return null;
    const form = PERIOD_FORMS[m[1] === "milieu" ? "mi" : m[1]];
    return form[lang](monthOf(i)[lang]);
  }
  m = norm.match(/^(?:de |d')?([a-z]+)\s*(?:a|au|-|–)\s*([a-z]+)$/);
  if (m) {
    const a = monthIndex(m[1]), b = monthIndex(m[2]);
    if (a < 0 || b < 0) return null;
    return RANGE[lang](monthOf(a)[lang], monthOf(b)[lang]);
  }
  const i = monthIndex(norm);
  return i >= 0 ? monthOf(i)[lang] : null;
}

const SEP = { en: ", ", ar: "، ", zh: "、", ja: "、", ko: ", " };
const isUpper = (s) => /\p{Lu}/u.test(s) && s === s.toUpperCase();
function applyCase(src, out, lang) {
  if (lang !== "en" || !out) return out;
  if (isUpper(src) && src.replace(/[^\p{L}]/gu, "").length > 1) return out.toUpperCase();
  return out;
}

function single(text, lang) {
  const n = normalizeTerm(text);
  if (!n) return null;
  const e = INDEX.get(n);
  if (e && e[lang]) return e[lang];
  return periodPhrase(n, lang);
}

/**
 * Traduction d'un texte entier par le dictionnaire, sans service externe.
 * Accepte aussi une liste dont TOUS les éléments sont connus (« Fleur jaune, vétiver »).
 * Renvoie null si le texte n'est pas entièrement couvert.
 */
export function dictionaryLookup(text, lang) {
  if (!DICT_LANGS.includes(lang)) return null;
  const src = String(text || "").trim();
  if (!src) return null;
  const whole = single(src, lang);
  if (whole) return applyCase(src, whole, lang);
  const parts = src.split(/\s*[,;·]\s*|\s+et\s+/i).map((x) => x.replace(/^et\s+/i, "").trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const out = parts.map((p) => single(p, lang));
  if (out.some((x) => !x)) return null;
  return applyCase(src, out.join(SEP[lang]), lang);
}

/** Contenu du dictionnaire (consultation dans /admin). */
export function dictionaryEntries() {
  return ENTRIES.map((e) => ({ ...e }));
}
export const DICTIONARY_SIZE = INDEX.size;
