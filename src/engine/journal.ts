import { Rarity } from '../types/game';

export type JournalCategory = 'creature' | 'flora' | 'npc' | 'biome';

export interface JournalEntryDef {
  id: string;
  category: JournalCategory;
  name: string;
  rarity?: Rarity;
  note: string;
  swatch: string;
}

export interface SkyWishEntry {
  id: string;
  message: string;
  biomeLabel: string;
  createdAt: number;
}

export interface JournalState {
  discoveredIds: string[];
  wishes: SkyWishEntry[];
}

export const JOURNAL_STORAGE_KEY = 'lac_buoc_journal_v1';

export const JOURNAL_CATALOG: JournalEntryDef[] = [
  // Sinh vật
  {
    id: 'creature:moss_cat',
    category: 'creature',
    name: 'Mèo Rêu Ngủ Gật',
    rarity: 'mythic',
    note: 'Nằm cuộn tròn dưới gốc cổ thụ, bộ lông xanh như thảm rêu giữ hơi ấm khu rừng.',
    swatch: '#6ee7b7',
  },
  {
    id: 'creature:stardust_sprite',
    category: 'creature',
    name: 'Tinh Linh Bụi Sao',
    rarity: 'mythic',
    note: 'Hạt ánh sáng lạc bầy từ dải ngân hà, chỉ hiện rõ giữa đêm rừng thiêng tĩnh lặng.',
    swatch: '#fef08a',
  },
  {
    id: 'creature:spirit_fox',
    category: 'creature',
    name: 'Cáo Bạch Linh',
    rarity: 'rare',
    note: 'Chú cáo trắng đuôi xanh băng bước nhẹ không tiếng động qua màn sương khuya.',
    swatch: '#7dd3fc',
  },
  {
    id: 'creature:white_fawn',
    category: 'creature',
    name: 'Nai Trắng Đốm Sao',
    rarity: 'rare',
    note: 'Loài nai nhút nhát mang vệt sao vàng trên lưng, thường dừng nghe tiếng gió.',
    swatch: '#f8fafc',
  },
  {
    id: 'creature:white_heron',
    category: 'creature',
    name: 'Cò Trắng Đầm Sương',
    rarity: 'rare',
    note: 'Đứng lặng bên bờ sậy, khẽ vỗ cánh bay vào mây xám khi có bước chân tới gần.',
    swatch: '#e2e8f0',
  },
  {
    id: 'creature:glow_moth',
    category: 'creature',
    name: 'Ngài Ngọc Bích',
    rarity: 'rare',
    note: 'Đôi cánh phát sáng xanh ngọc dập dờn quanh những tán cây có đèn.',
    swatch: '#5eead4',
  },
  {
    id: 'creature:red_fox',
    category: 'creature',
    name: 'Cáo Đỏ Đồi Thông',
    rarity: 'uncommon',
    note: 'Thường rón rén giữa lớp cỏ cao và lá thông khô mỗi buổi chiều tà.',
    swatch: '#ea580c',
  },
  {
    id: 'creature:owl',
    category: 'creature',
    name: 'Cú Đêm Rừng Sâu',
    rarity: 'uncommon',
    note: 'Mở đôi mắt vàng hổ phách khi hoàng hôn xuống, lặng lẽ canh giữ tán lá.',
    swatch: '#facc15',
  },
  {
    id: 'creature:koi',
    category: 'creature',
    name: 'Cá Chép Suối Trong',
    rarity: 'uncommon',
    note: 'Bơi chầm chậm dưới làn nước lạnh, khuấy nhẹ bóng trăng khuya.',
    swatch: '#fb923c',
  },
  {
    id: 'creature:sea_crab',
    category: 'creature',
    name: 'Cua Đỏ Bãi Cát',
    rarity: 'uncommon',
    note: 'Chạy ngang dọc theo mép sóng trắng xóa mỗi khi thủy triều rút xuống.',
    swatch: '#f87171',
  },
  {
    id: 'creature:sea_gull',
    category: 'creature',
    name: 'Hải Âu Sương Biển',
    rarity: 'rare',
    note: 'Lượn vòng trên làn sương muối mặn, mang theo tin gió từ đường chân trời.',
    swatch: '#f1f5f9',
  },
  {
    id: 'creature:rabbit',
    category: 'creature',
    name: 'Thỏ Trắng Đồng Cỏ',
    rarity: 'uncommon',
    note: 'Đôi tai dài vểnh nghe tiếng bước chân, thích núp sau bụi oải hương.',
    swatch: '#fda4af',
  },
  {
    id: 'creature:hedgehog',
    category: 'creature',
    name: 'Nhím Nhỏ Mùa Thu',
    rarity: 'uncommon',
    note: 'Lục sục tìm quả rụng dưới gốc sồi, hiền lành và chậm rãi.',
    swatch: '#d6c3a5',
  },

  // Hoa & Cổ thụ
  {
    id: 'flora:spider_lily',
    category: 'flora',
    name: 'Hoa Bỉ Ngạn Đỏ',
    rarity: 'rare',
    note: 'Nở rộ thành từng vạt đỏ thẫm trong thung lũng vắng, lưu giữ những lời hẹn chưa kịp nói.',
    swatch: '#ef4444',
  },
  {
    id: 'flora:sea_thrift',
    category: 'flora',
    name: 'Cúc Biển Gió Mặn',
    rarity: 'uncommon',
    note: 'Chùm hoa hồng phấn nhỏ bé kiên cường nở trên cát ẩm ven bờ sương.',
    swatch: '#f472b6',
  },
  {
    id: 'flora:moon_lotus',
    category: 'flora',
    name: 'Sen Ánh Trăng',
    rarity: 'rare',
    note: 'Cánh hoa xanh ngọc tỏa sáng dịu dàng bên những vũng đầm tĩnh mịch.',
    swatch: '#67e8f9',
  },
  {
    id: 'flora:star_orchid',
    category: 'flora',
    name: 'Lan Sao Huyền',
    rarity: 'mythic',
    note: 'Đóa lan hiếm hoi lấp lánh như giữ một mảnh trời đêm trong nhụy hoa.',
    swatch: '#f0abfc',
  },
  {
    id: 'flora:lantern_bell',
    category: 'flora',
    name: 'Chuông Đèn Vàng',
    rarity: 'rare',
    note: 'Nụ hoa rủ xuống tựa chiếc lồng đèn nhỏ sưởi ấm lối mòn ẩm sương.',
    swatch: '#fbbf24',
  },
  {
    id: 'flora:spirit_ancient',
    category: 'flora',
    name: 'Cổ Thụ Linh Hồn',
    rarity: 'mythic',
    note: 'Thân cây bạc trắng hàng trăm tuổi, tỏa ánh sáng ấm áp cho kẻ bộ hành.',
    swatch: '#a7f3d0',
  },
  {
    id: 'flora:lantern_tree',
    category: 'flora',
    name: 'Cây Đèn Lồng',
    rarity: 'rare',
    note: 'Tán cây treo những đốm đèn giấy nhỏ đung đưa trong gió đêm.',
    swatch: '#fde047',
  },
  {
    id: 'flora:crystal_tree',
    category: 'flora',
    name: 'Cây Pha Lê Băng',
    rarity: 'rare',
    note: 'Tán lá xanh ngọc trong suốt phản chiếu ánh sao và tuyết lạnh.',
    swatch: '#67e8f9',
  },
  {
    id: 'flora:mushroom_oak',
    category: 'flora',
    name: 'Sồi Nấm Phát Sáng',
    rarity: 'rare',
    note: 'Những tai nấm lam mọc quanh gốc sồi cổ, phát sáng khe khẽ khi đêm về.',
    swatch: '#5eead4',
  },

  // Lữ khách NPC
  {
    id: 'npc:tea_master',
    category: 'npc',
    name: 'Cụ Mộc',
    note: 'Người giữ hiên trà cũ bên lối mòn, luôn sẵn ấm trà sen chờ một người bạn cũ.',
    swatch: '#eab308',
  },
  {
    id: 'npc:lantern_girl',
    category: 'npc',
    name: 'Tiểu Linh',
    note: 'Cô bé cầm đèn giấy đứng giữa màn đêm, giữ ngọn nến nhỏ cho linh hồn lạc lối.',
    swatch: '#fda4af',
  },
  {
    id: 'npc:marsh_fisher',
    category: 'npc',
    name: 'Chú Tư',
    note: 'Người ngồi câu bên đầm cạn chẳng mong cá cắn câu, chỉ lắng nghe mặt nước.',
    swatch: '#94a3b8',
  },
  {
    id: 'npc:wandering_painter',
    category: 'npc',
    name: 'Họa Sĩ Mây',
    note: 'Lữ khách mang giá vẽ đi qua bốn mùa để níu lại sắc màu của ký ức.',
    swatch: '#f43f5e',
  },
  {
    id: 'npc:wandering_bard',
    category: 'npc',
    name: 'Lữ Khách Sáo Trúc',
    note: 'Người thổi khúc sáo trầm buồn giữa hàng trúc, chỉ có gió và lá rơi đáp lời.',
    swatch: '#34d399',
  },

  // Miền đất
  {
    id: 'biome:meadow',
    category: 'biome',
    name: 'Thảo nguyên hoa',
    note: 'Triền cỏ hiền hòa nơi linh hồn nhỏ bắt đầu chuyến dạo bước.',
    swatch: '#86efac',
  },
  {
    id: 'biome:tall_grassland',
    category: 'biome',
    name: 'Đồng cỏ cao',
    note: 'Cánh đồng mênh mông cỏ cao ngang vai rạp xuống theo từng bước chân.',
    swatch: '#a3e635',
  },
  {
    id: 'biome:bamboo_grove',
    category: 'biome',
    name: 'Rừng trúc',
    note: 'Hàng trúc xanh cao vút khẽ rít gió như tiếng thì thầm xưa cũ.',
    swatch: '#4ade80',
  },
  {
    id: 'biome:pine_highland',
    category: 'biome',
    name: 'Đồi thông',
    note: 'Sườn đồi se lạnh phủ lá thông, nơi cáo đỏ và cú đêm ẩn mình.',
    swatch: '#64748b',
  },
  {
    id: 'biome:wetland_marsh',
    category: 'biome',
    name: 'Đầm sen',
    note: 'Vùng nước phẳng lặng phản chiếu mây trời và những ngọn hoa đăng.',
    swatch: '#38bdf8',
  },
  {
    id: 'biome:ancient_sanctuary',
    category: 'biome',
    name: 'Rừng thiêng',
    note: 'Khu rừng cổ sâu thẳm nhất, nơi cây linh hồn và bụi sao tụ hội.',
    swatch: '#c084fc',
  },
  {
    id: 'biome:spider_lily_valley',
    category: 'biome',
    name: 'Thung lũng Bỉ Ngạn',
    note: 'Miền thung lũng trầm mặc phủ sắc đỏ hoa bỉ ngạn và những tán trà mi.',
    swatch: '#ef4444',
  },
  {
    id: 'biome:misty_coast',
    category: 'biome',
    name: 'Bờ Biển Sương',
    note: 'Bờ cát ẩm mờ sương muối với tiếng sóng vỗ dịu dàng bất tận.',
    swatch: '#7dd3fc',
  },
];

export const JOURNAL_ENTRY_MAP: Record<string, JournalEntryDef> = Object.fromEntries(
  JOURNAL_CATALOG.map((entry) => [entry.id, entry])
);

export function createEmptyJournalState(): JournalState {
  return {
    discoveredIds: [],
    wishes: [],
  };
}

export function recordDiscoveries(
  state: JournalState,
  candidateIds: string[]
): { nextState: JournalState; newlyDiscovered: JournalEntryDef[] } {
  const existing = new Set(state.discoveredIds);
  const newlyDiscovered: JournalEntryDef[] = [];

  for (const id of candidateIds) {
    if (!existing.has(id) && JOURNAL_ENTRY_MAP[id]) {
      existing.add(id);
      newlyDiscovered.push(JOURNAL_ENTRY_MAP[id]);
    }
  }

  if (newlyDiscovered.length === 0) {
    return { nextState: state, newlyDiscovered: [] };
  }

  return {
    nextState: {
      ...state,
      discoveredIds: Array.from(existing),
    },
    newlyDiscovered,
  };
}

export function normalizeWishMessage(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 120);
}

export function addWishEntry(
  state: JournalState,
  rawMessage: string,
  biomeLabel: string,
  now = Date.now()
): { nextState: JournalState; entry: SkyWishEntry | null } {
  const message = normalizeWishMessage(rawMessage);
  if (!message) {
    return { nextState: state, entry: null };
  }
  const entry: SkyWishEntry = {
    id: `wish_${now}_${Math.floor(Math.random() * 10000)}`,
    message,
    biomeLabel,
    createdAt: now,
  };
  return {
    nextState: {
      ...state,
      wishes: [entry, ...state.wishes].slice(0, 30),
    },
    entry,
  };
}

export function getDiscoveryStats(state: JournalState): {
  total: number;
  discovered: number;
  byCategory: Record<JournalCategory, { total: number; discovered: number }>;
} {
  const set = new Set(state.discoveredIds);
  const byCategory: Record<JournalCategory, { total: number; discovered: number }> = {
    creature: { total: 0, discovered: 0 },
    flora: { total: 0, discovered: 0 },
    npc: { total: 0, discovered: 0 },
    biome: { total: 0, discovered: 0 },
  };
  let discovered = 0;

  for (const item of JOURNAL_CATALOG) {
    byCategory[item.category].total += 1;
    if (set.has(item.id)) {
      byCategory[item.category].discovered += 1;
      discovered += 1;
    }
  }

  return {
    total: JOURNAL_CATALOG.length,
    discovered,
    byCategory,
  };
}

export function loadJournalState(): JournalState {
  try {
    const raw = localStorage.getItem(JOURNAL_STORAGE_KEY);
    if (!raw) return createEmptyJournalState();
    const parsed = JSON.parse(raw) as Partial<JournalState>;
    const validIds = Array.isArray(parsed.discoveredIds)
      ? parsed.discoveredIds.filter((id): id is string => typeof id === 'string' && Boolean(JOURNAL_ENTRY_MAP[id]))
      : [];
    const wishes = Array.isArray(parsed.wishes)
      ? parsed.wishes.filter(
          (w): w is SkyWishEntry =>
            Boolean(w) &&
            typeof w.id === 'string' &&
            typeof w.message === 'string' &&
            typeof w.biomeLabel === 'string' &&
            typeof w.createdAt === 'number'
        )
      : [];
    return {
      discoveredIds: Array.from(new Set(validIds)),
      wishes: wishes.slice(0, 30),
    };
  } catch {
    return createEmptyJournalState();
  }
}

export function saveJournalState(state: JournalState): void {
  try {
    localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}
