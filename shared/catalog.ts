// 꽃 · 포장지 · 상황 카탈로그 (클라이언트와 서버가 함께 사용)

export type FlowerRole = "main" | "sub" | "green";
export type FlowerShape =
  | "rose"
  | "peony"
  | "tulip"
  | "daisy"
  | "sunflower"
  | "lily"
  | "ball"
  | "spray"
  | "spike"
  | "leaf"
  | "eucalyptus";

export interface Flower {
  id: string;
  name: string;
  role: FlowerRole;
  colorName: string;
  /** 꽃잎 대표색 */
  hex: string;
  /** 꽃 중심(수술) 색 — 데이지·해바라기 등 */
  centerHex?: string;
  shape: FlowerShape;
  /** 꽃말 */
  meaning: string;
  /** 한 송이(대) 기준 예상 가격 (원) */
  price: number;
  season: string;
  /** 한 줄 설명 — 꽃을 모르는 사용자를 위한 쉬운 말 */
  description: string;
  /** 관리 팁 */
  care: string;
  /** 잘 어울리는 상황 */
  goodFor: OccasionId[];
  /** 피하면 좋은 상황과 이유 */
  avoidFor?: Partial<Record<OccasionId, string>>;
  /** 머리 크기 배율 (3D) */
  size: number;
}

export type OccasionId =
  | "birthday"
  | "love"
  | "proposal"
  | "graduation"
  | "thanks"
  | "cheer"
  | "comfort";

export interface Occasion {
  id: OccasionId;
  label: string;
  emoji: string;
  hint: string;
}

export const OCCASIONS: Occasion[] = [
  { id: "birthday", label: "생일", emoji: "🎂", hint: "밝고 기분 좋은 색으로" },
  { id: "love", label: "연인 · 기념일", emoji: "💕", hint: "사랑스러운 핑크·레드 톤" },
  { id: "proposal", label: "프러포즈", emoji: "💍", hint: "확실한 메인꽃 한 가지로 임팩트 있게" },
  { id: "graduation", label: "졸업 · 입학", emoji: "🎓", hint: "새 출발을 응원하는 화사한 꽃" },
  { id: "thanks", label: "감사 · 부모님", emoji: "🙏", hint: "따뜻하고 차분한 톤" },
  { id: "cheer", label: "축하 · 응원", emoji: "🎉", hint: "승진·개업엔 노랑·주황 계열" },
  { id: "comfort", label: "위로 · 병문안", emoji: "🌿", hint: "은은한 색, 향이 약한 꽃" },
];

export type MoodId = "lovely" | "bright" | "elegant" | "calm";
export interface Mood {
  id: MoodId;
  label: string;
  swatch: string[];
}

export const MOODS: Mood[] = [
  { id: "lovely", label: "사랑스러운", swatch: ["#F4A7B9", "#F9D3DC", "#FFFFFF"] },
  { id: "bright", label: "화사한", swatch: ["#F6D55C", "#FF7F50", "#F7A1B5"] },
  { id: "elegant", label: "우아한", swatch: ["#F8F4EC", "#D9C6E8", "#8FA89A"] },
  { id: "calm", label: "차분한", swatch: ["#9DB8E0", "#9C88C9", "#A9B9A0"] },
];

export const FLOWERS: Flower[] = [
  // ── 메인꽃 ─────────────────────────────
  {
    id: "rose-red", name: "빨간 장미", role: "main", colorName: "레드", hex: "#C21E3A", shape: "rose",
    meaning: "열렬한 사랑", price: 4000, season: "연중",
    description: "가장 확실한 사랑 표현. 송이 수만 늘려도 존재감이 커요.",
    care: "줄기 끝을 사선으로 자르고 매일 물을 갈아주세요.",
    goodFor: ["love", "proposal"],
    avoidFor: { comfort: "강렬한 빨강은 위로 자리에선 부담스러울 수 있어요." },
    size: 1,
  },
  {
    id: "rose-pink", name: "분홍 장미", role: "main", colorName: "핑크", hex: "#F2A0B5", shape: "rose",
    meaning: "감사, 행복한 사랑", price: 4000, season: "연중",
    description: "누구에게나 무난하고 사랑스러운 기본 꽃.",
    care: "줄기 끝을 사선으로 자르고 매일 물을 갈아주세요.",
    goodFor: ["birthday", "love", "thanks", "graduation"],
    size: 1,
  },
  {
    id: "rose-white", name: "흰 장미", role: "main", colorName: "화이트", hex: "#F7F3EA", shape: "rose",
    meaning: "순결, 존경", price: 4000, season: "연중",
    description: "깨끗하고 고급스러운 느낌. 그린과 함께면 세련돼 보여요.",
    care: "꽃잎에 물이 닿으면 갈변하니 줄기에만 물을 주세요.",
    goodFor: ["proposal", "thanks", "comfort", "graduation"],
    size: 1,
  },
  {
    id: "rose-yellow", name: "노란 장미", role: "main", colorName: "옐로", hex: "#F5CF4E", shape: "rose",
    meaning: "우정, 성취", price: 4000, season: "연중",
    description: "밝고 경쾌한 분위기. 친구·동료 축하에 잘 어울려요.",
    care: "직사광선을 피하면 더 오래 가요.",
    goodFor: ["birthday", "cheer", "graduation"],
    avoidFor: {
      love: "노란 장미에는 '질투'라는 꽃말도 있어 연인 선물로는 오해를 살 수 있어요.",
      proposal: "노란 장미에는 '질투'라는 꽃말도 있어 프러포즈에는 피하는 편이 좋아요.",
    },
    size: 1,
  },
  {
    id: "peony", name: "작약", role: "main", colorName: "핑크", hex: "#F0AFC0", shape: "peony",
    meaning: "수줍음, 행복한 결혼", price: 9000, season: "5~6월",
    description: "크고 풍성한 꽃송이. 몇 송이만으로도 화려해요.",
    care: "봉오리 상태로 받으면 2~3일 뒤 활짝 피어요.",
    goodFor: ["love", "proposal", "birthday", "thanks"],
    size: 1.45,
  },
  {
    id: "tulip-pink", name: "분홍 튤립", role: "main", colorName: "핑크", hex: "#F59AB0", shape: "tulip",
    meaning: "사랑의 시작", price: 3500, season: "2~5월",
    description: "단정하고 귀여운 실루엣. 봄 분위기를 내기 좋아요.",
    care: "물을 얕게 담고, 꽃병 속에서도 자라니 키를 확인해 주세요.",
    goodFor: ["love", "birthday", "graduation"],
    size: 0.9,
  },
  {
    id: "tulip-purple", name: "보라 튤립", role: "main", colorName: "퍼플", hex: "#9D7CC8", shape: "tulip",
    meaning: "영원한 사랑", price: 3500, season: "2~5월",
    description: "차분하면서 고급스러운 보라색 튤립.",
    care: "물을 얕게 담고 서늘한 곳에 두세요.",
    goodFor: ["love", "thanks", "comfort"],
    size: 0.9,
  },
  {
    id: "ranunculus", name: "라넌큘러스", role: "main", colorName: "코랄", hex: "#F7A57E", shape: "peony",
    meaning: "눈부신 매력", price: 4500, season: "12~4월",
    description: "얇은 꽃잎이 겹겹이 쌓인 꽃. 따뜻한 색감이 매력이에요.",
    care: "줄기가 무르기 쉬우니 물은 얕게 자주 갈아주세요.",
    goodFor: ["birthday", "love", "graduation", "cheer"],
    size: 0.95,
  },
  {
    id: "lisianthus", name: "리시안셔스", role: "main", colorName: "라벤더", hex: "#D8C3EA", shape: "rose",
    meaning: "변치 않는 사랑", price: 3500, season: "연중",
    description: "장미처럼 생겼지만 더 부드럽고 하늘하늘해요.",
    care: "시든 꽃은 따주면 봉오리가 계속 피어요.",
    goodFor: ["thanks", "love", "comfort", "proposal"],
    size: 0.85,
  },
  {
    id: "sunflower", name: "해바라기", role: "main", colorName: "옐로", hex: "#F4B400", centerHex: "#5A3A1A", shape: "sunflower",
    meaning: "동경, 행운", price: 5000, season: "6~9월",
    description: "보는 순간 기분이 밝아지는 꽃. 개업·승진 축하에 인기예요.",
    care: "물을 많이 마시니 꽃병 물을 넉넉히 채워주세요.",
    goodFor: ["cheer", "graduation", "birthday"],
    size: 1.3,
  },
  {
    id: "carnation", name: "카네이션", role: "main", colorName: "레드", hex: "#D9364F", shape: "peony",
    meaning: "어버이의 사랑, 존경", price: 2500, season: "연중",
    description: "감사의 상징. 부모님·선생님께 드리기 좋아요.",
    care: "오래 가는 꽃이에요. 2~3일마다 물만 갈아주세요.",
    goodFor: ["thanks"],
    avoidFor: { love: "카네이션은 부모님·스승님 이미지가 강해 연인 선물로는 어색할 수 있어요." },
    size: 0.8,
  },
  {
    id: "lily", name: "백합", role: "main", colorName: "화이트", hex: "#FBF7EE", centerHex: "#C9A227", shape: "lily",
    meaning: "순수, 변함없는 사랑", price: 6000, season: "연중",
    description: "크고 우아한 꽃. 향이 아주 진해요.",
    care: "꽃가루가 옷에 묻으면 잘 지워지지 않으니 수술을 떼어 주세요.",
    goodFor: ["thanks", "proposal", "graduation"],
    avoidFor: { comfort: "향이 진하고 꽃가루가 많아 병실에는 부담될 수 있어요. 병원에 따라 생화 반입이 제한되기도 해요." },
    size: 1.25,
  },
  {
    id: "hydrangea", name: "수국", role: "main", colorName: "블루", hex: "#9DB6E2", shape: "ball",
    meaning: "진심", price: 9000, season: "5~8월",
    description: "한 송이로도 풍성한 볼륨을 만들어 주는 꽃.",
    care: "물을 아주 좋아해요. 시들면 꽃 전체를 물에 30분 담가주세요.",
    goodFor: ["thanks", "birthday", "comfort"],
    avoidFor: { proposal: "수국은 '변심'이라는 꽃말도 함께 알려져 있어 프러포즈에는 피하는 경우가 많아요." },
    size: 1.6,
  },
  {
    id: "gerbera", name: "거베라", role: "main", colorName: "오렌지", hex: "#FF8552", centerHex: "#6B3E1E", shape: "daisy",
    meaning: "희망, 도전", price: 2500, season: "연중",
    description: "선명하고 동글동글한 꽃. 경쾌한 축하 분위기를 내요.",
    care: "줄기가 휘기 쉬우니 물을 얕게 담아주세요.",
    goodFor: ["cheer", "birthday", "graduation"],
    size: 1.05,
  },
  {
    id: "mum-white", name: "흰 국화", role: "main", colorName: "화이트", hex: "#F4F1E6", centerHex: "#D9CF8A", shape: "daisy",
    meaning: "진실, 애도", price: 2500, season: "연중",
    description: "한국에서는 주로 조문·추모에 쓰이는 꽃이에요.",
    care: "오래 가는 편이에요. 잎이 물에 잠기지 않게 정리해 주세요.",
    goodFor: [],
    avoidFor: {
      birthday: "흰 국화는 한국에서 조문 꽃으로 인식돼 축하 자리에는 맞지 않아요.",
      love: "흰 국화는 한국에서 조문 꽃으로 인식돼요. 다른 흰 꽃(장미·리시안셔스)을 추천해요.",
      proposal: "흰 국화는 한국에서 조문 꽃으로 인식돼요. 흰 장미로 바꿔 보세요.",
      graduation: "흰 국화는 한국에서 조문 꽃으로 인식돼 축하 자리에는 맞지 않아요.",
      thanks: "흰 국화는 한국에서 조문 꽃으로 인식돼요. 카네이션이나 리시안셔스를 추천해요.",
      cheer: "흰 국화는 한국에서 조문 꽃으로 인식돼 축하 자리에는 맞지 않아요.",
      comfort: "병문안에서도 흰 국화는 조문을 떠올리게 해요. 은은한 다른 꽃을 추천해요.",
    },
    size: 0.95,
  },

  // ── 서브꽃 ─────────────────────────────
  {
    id: "babys-breath", name: "안개꽃", role: "sub", colorName: "화이트", hex: "#FFFFFF", shape: "spray",
    meaning: "맑은 마음", price: 3000, season: "연중",
    description: "작은 꽃이 구름처럼 모여 빈 곳을 채워 줘요.",
    care: "드라이플라워로 말려도 예뻐요.",
    goodFor: ["birthday", "love", "proposal", "graduation", "thanks", "cheer", "comfort"],
    size: 1,
  },
  {
    id: "spray-rose", name: "스프레이 장미", role: "sub", colorName: "라이트 핑크", hex: "#F7C6D2", shape: "spray",
    meaning: "사랑스러움", price: 3000, season: "연중",
    description: "한 줄기에 작은 장미가 여러 송이. 메인 장미와 잘 어울려요.",
    care: "작은 봉오리도 물을 잘 주면 피어요.",
    goodFor: ["birthday", "love", "thanks", "graduation"],
    size: 1,
  },
  {
    id: "stock", name: "스토크", role: "sub", colorName: "라일락", hex: "#C9B3E0", shape: "spike",
    meaning: "영원한 아름다움", price: 3000, season: "11~4월",
    description: "길쭉하게 피어 꽃다발에 높낮이를 만들어 줘요. 은은한 향이 있어요.",
    care: "아래쪽 잎을 정리해 물이 탁해지지 않게 해 주세요.",
    goodFor: ["birthday", "thanks", "love", "comfort"],
    size: 1,
  },
  {
    id: "lavender", name: "라벤더", role: "sub", colorName: "퍼플", hex: "#9785C6", shape: "spike",
    meaning: "기대, 침묵", price: 2500, season: "6~8월",
    description: "향기로운 보라색 꽃대. 차분한 분위기를 더해요.",
    care: "물을 적게 줘도 괜찮아요. 그대로 말리면 드라이플라워가 돼요.",
    goodFor: ["comfort", "thanks", "graduation"],
    size: 1,
  },
  {
    id: "statice", name: "스타티스", role: "sub", colorName: "바이올렛", hex: "#8370C0", shape: "spray",
    meaning: "변치 않는 마음", price: 2500, season: "연중",
    description: "색이 오래 가는 작은 꽃. 포인트 컬러로 좋아요.",
    care: "말라도 색이 그대로 남아요.",
    goodFor: ["graduation", "thanks", "cheer", "comfort"],
    size: 1,
  },
  {
    id: "daisy", name: "마가렛", role: "sub", colorName: "화이트", hex: "#FFFFFF", centerHex: "#F2C230", shape: "daisy",
    meaning: "진실한 사랑, 희망", price: 2500, season: "2~6월",
    description: "작고 순한 데이지 모양 꽃. 내추럴한 느낌을 줘요.",
    care: "시원한 곳에 두면 더 오래 가요.",
    goodFor: ["birthday", "graduation", "love", "comfort"],
    size: 0.55,
  },

  // ── 그린(잎소재) ───────────────────────
  {
    id: "eucalyptus", name: "유칼립투스", role: "green", colorName: "실버 그린", hex: "#8FA89A", shape: "eucalyptus",
    meaning: "추억", price: 2500, season: "연중",
    description: "동글동글한 은빛 잎. 꽃다발을 자연스럽고 세련되게 만들어요.",
    care: "상쾌한 향이 나요. 말려도 모양이 잘 유지돼요.",
    goodFor: ["birthday", "love", "proposal", "graduation", "thanks", "cheer", "comfort"],
    size: 1,
  },
  {
    id: "salal", name: "레몬잎", role: "green", colorName: "딥 그린", hex: "#3F6E45", shape: "leaf",
    meaning: "풍성함", price: 2000, season: "연중",
    description: "넓고 진한 초록 잎. 꽃 색을 더 선명하게 받쳐 줘요.",
    care: "잎이 튼튼해서 오래 가요.",
    goodFor: ["birthday", "love", "proposal", "graduation", "thanks", "cheer", "comfort"],
    size: 1,
  },
  {
    id: "ruscus", name: "루스커스", role: "green", colorName: "그린", hex: "#5E8C4A", shape: "leaf",
    meaning: "싱그러움", price: 2000, season: "연중",
    description: "작고 윤기 나는 잎이 줄기를 따라 나요. 라인을 살려 줘요.",
    care: "물올림이 좋아 오래 싱싱해요.",
    goodFor: ["birthday", "love", "graduation", "thanks", "cheer", "comfort"],
    size: 0.85,
  },
];

export const FLOWER_MAP: Record<string, Flower> = Object.fromEntries(FLOWERS.map((f) => [f.id, f]));

export interface Wrap {
  id: string;
  name: string;
  hex: string;
  ribbon: string;
  price: number;
}

export const WRAPS: Wrap[] = [
  { id: "kraft", name: "크라프트", hex: "#C9A57B", ribbon: "#F3EBDD", price: 3000 },
  { id: "cream", name: "크림", hex: "#F1E8D8", ribbon: "#B5485F", price: 4000 },
  { id: "blush", name: "블러시 핑크", hex: "#EFC2C9", ribbon: "#FFFFFF", price: 4000 },
  { id: "sage", name: "세이지", hex: "#A8B99D", ribbon: "#F3EBDD", price: 4000 },
  { id: "lilac", name: "라일락", hex: "#CDBFE3", ribbon: "#FFFFFF", price: 4000 },
  { id: "black", name: "블랙", hex: "#2A2A2A", ribbon: "#E9D9A6", price: 5000 },
];

export const WRAP_MAP: Record<string, Wrap> = Object.fromEntries(WRAPS.map((w) => [w.id, w]));

export const ROLE_LABEL: Record<FlowerRole, string> = { main: "메인꽃", sub: "서브꽃", green: "그린" };

export type Selection = Record<string, number>;

export interface BouquetContext {
  occasion: OccasionId;
  mood: MoodId;
  /** 받는 사람 (자유 입력, 예: "엄마", "여자친구") */
  recipient?: string;
  /** 예산 (원) */
  budget?: number;
}

export interface CoachSuggestion {
  flowerId: string;
  qty: number;
  reason: string;
}

export interface CoachWarning {
  flowerId?: string;
  text: string;
}

export interface CoachResult {
  source: "ai" | "rules";
  headline: string;
  message: string;
  suggestions: CoachSuggestion[];
  warnings: CoachWarning[];
  tips: string[];
  /** 0~100 완성도 점수 */
  score: number;
}

export function occasionLabel(id: OccasionId) {
  return OCCASIONS.find((o) => o.id === id)?.label ?? id;
}
export function moodLabel(id: MoodId) {
  return MOODS.find((m) => m.id === id)?.label ?? id;
}
