export const STARTER_LAB_COINS = 60;

// ==========================================
// TOKO KOIN & KAMAR LUMO
// ==========================================

export type RoomItemId =
  | "desk_lamp"
  | "monstera_pot"
  | "woven_rug"
  | "bookshelf"
  | "star_poster"
  | "sky_window"
  | "coding_desk"
  | "fairy_lanterns";

export type RoomThemeId = "warm_cream" | "matcha_calm" | "midnight_cozy";

export interface RoomCatalogItem {
  id: RoomItemId;
  name: string;
  price: number;
  description: string;
  icon:
    | "LampDesk"
    | "Sprout"
    | "Layers"
    | "BookOpen"
    | "Sparkles"
    | "CloudSun"
    | "Laptop"
    | "Flame";
}

export const ROOM_CATALOG: readonly RoomCatalogItem[] = [
  {
    id: "desk_lamp",
    name: "Lampu Meja Hangat",
    price: 30,
    description: "Pendar kuning hangat + tombol saklar lampu kamar.",
    icon: "LampDesk",
  },
  {
    id: "monstera_pot",
    name: "Tanaman Pot Terakota",
    price: 40,
    description: "Daun sage segar di sudut kiri depan kamar.",
    icon: "Sprout",
  },
  {
    id: "woven_rug",
    name: "Karpet Rajut Krem",
    price: 45,
    description: "Alas oval rajut lembut tepat di bawah kaki Lumo.",
    icon: "Layers",
  },
  {
    id: "bookshelf",
    name: "Rak Buku Pintar",
    price: 60,
    description: "Rak kayu hangat penuh koleksi buku warna-warni.",
    icon: "BookOpen",
  },
  {
    id: "star_poster",
    name: "Poster Peta Bintang",
    price: 65,
    description: "Bingkai rasi bintang estetik di dinding kanan.",
    icon: "Sparkles",
  },
  {
    id: "sky_window",
    name: "Jendela Langit WIB",
    price: 75,
    description: "Memantulkan jam WIB & cuaca asli (cerah/hujan).",
    icon: "CloudSun",
  },
  {
    id: "coding_desk",
    name: "Meja & Laptop Mini",
    price: 95,
    description: "Meja belajar kayu dengan layar laptop berpendar.",
    icon: "Laptop",
  },
  {
    id: "fairy_lanterns",
    name: "Lentera Gantung Awan",
    price: 120,
    description: "Untaian lentera cahaya emas di langit-langit kamar.",
    icon: "Flame",
  },
] as const;

export interface RoomThemeMeta {
  id: RoomThemeId;
  name: string;
  price: number;
  description: string;
  wallTop: string;
  wallBottom: string;
  wainscot: string;
  floorTop: string;
  floorBottom: string;
  plankLine: string;
  trim: string;
  isDarkRoom: boolean;
}

export const ROOM_THEMES: readonly RoomThemeMeta[] = [
  {
    id: "warm_cream",
    name: "Krem Terakota",
    price: 0,
    description: "Hangat seperti pagi di meja belajar.",
    wallTop: "#F8EFE3",
    wallBottom: "#EEDFD0",
    wainscot: "#DFCCB7",
    floorTop: "#C99F79",
    floorBottom: "#A77B55",
    plankLine: "rgba(92, 62, 38, 0.24)",
    trim: "#FBF5EC",
    isDarkRoom: false,
  },
  {
    id: "matcha_calm",
    name: "Matcha Teduh",
    price: 50,
    description: "Nuansa sage kalem yang menenangkan mata.",
    wallTop: "#E7F0E6",
    wallBottom: "#D2E2D1",
    wainscot: "#B8CEBA",
    floorTop: "#BEA07C",
    floorBottom: "#9A7C5A",
    plankLine: "rgba(72, 60, 42, 0.24)",
    trim: "#F4F8F2",
    isDarkRoom: false,
  },
  {
    id: "midnight_cozy",
    name: "Malam Lentera",
    price: 80,
    description: "Olive gelap lembut, pas buat ditemani lampu meja.",
    wallTop: "#2A302B",
    wallBottom: "#1E231F",
    wainscot: "#343B34",
    floorTop: "#5C4736",
    floorBottom: "#423225",
    plankLine: "rgba(20, 15, 10, 0.38)",
    trim: "#464F46",
    isDarkRoom: true,
  },
] as const;

const VALID_ITEM_IDS = new Set<string>(ROOM_CATALOG.map((i) => i.id));
const VALID_THEME_IDS = new Set<string>(ROOM_THEMES.map((t) => t.id));

export function isRoomItemId(val: unknown): val is RoomItemId {
  return typeof val === "string" && VALID_ITEM_IDS.has(val);
}

export function isRoomThemeId(val: unknown): val is RoomThemeId {
  return typeof val === "string" && VALID_THEME_IDS.has(val);
}

export function getRoomThemeMeta(id: RoomThemeId): RoomThemeMeta {
  return ROOM_THEMES.find((t) => t.id === id) ?? ROOM_THEMES[0];
}

export interface RpgProgressSummary {
  totalXp: number;
  totalHabitTicks: number;
  totalTasksDone: number;
  totalQuestsDone: number;
  serverEarnedCoins: number;
}

/**
 * Transparent coin income formula tied directly to real DB progress.
 */
export function computeServerEarnedCoins(params: {
  totalXp: number;
  totalHabitTicks?: number;
  totalTasksDone?: number;
  totalQuestsDone: number;
}): number {
  const safeXp = Math.max(0, Math.floor(params.totalXp || 0));
  const safeQuests = Math.max(0, Math.floor(params.totalQuestsDone || 0));
  return STARTER_LAB_COINS + safeXp + safeQuests * 25;
}

export interface CoinWalletSummary {
  totalEarned: number;
  spentCoins: number;
  balance: number;
}

export function computeCoinWallet(params: {
  serverEarnedCoins: number;
  ownedItemIds: RoomItemId[];
  ownedThemeIds?: RoomThemeId[];
}): CoinWalletSummary {
  const totalEarned = Math.max(0, Math.floor(params.serverEarnedCoins || 0));

  const uniqueItems = Array.from(new Set(params.ownedItemIds));
  const uniqueThemes = Array.from(new Set(params.ownedThemeIds ?? []));

  let spentCoins = 0;
  for (const id of uniqueItems) {
    const item = ROOM_CATALOG.find((c) => c.id === id);
    if (item) spentCoins += item.price;
  }
  for (const tid of uniqueThemes) {
    const theme = ROOM_THEMES.find((t) => t.id === tid);
    if (theme && theme.price > 0) spentCoins += theme.price;
  }

  return {
    totalEarned,
    spentCoins,
    balance: Math.max(0, totalEarned - spentCoins),
  };
}

export interface LabRpgState {
  ownedItems: RoomItemId[];
  equippedItems: RoomItemId[];
  ownedThemes: RoomThemeId[];
  roomTheme: RoomThemeId;
  lampDimmed: boolean;
}

export const DEFAULT_LAB_RPG_STATE: LabRpgState = {
  ownedItems: [],
  equippedItems: [],
  ownedThemes: ["warm_cream"],
  roomTheme: "warm_cream",
  lampDimmed: false,
};

/**
 * Safely normalizes RPG room state while ignoring legacy Boss Fight keys in localStorage.
 */
export function normalizeLabRpgState(raw: unknown): LabRpgState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ownedItems: [],
      equippedItems: [],
      ownedThemes: ["warm_cream"],
      roomTheme: "warm_cream",
      lampDimmed: false,
    };
  }
  const obj = raw as Record<string, unknown>;

  const ownedItems = Array.isArray(obj.ownedItems)
    ? Array.from(new Set(obj.ownedItems.filter(isRoomItemId)))
    : [];
  const ownedSet = new Set(ownedItems);
  const equippedItems = Array.isArray(obj.equippedItems)
    ? Array.from(
        new Set(
          obj.equippedItems.filter(
            (x): x is RoomItemId => isRoomItemId(x) && ownedSet.has(x)
          )
        )
      )
    : [];

  const ownedThemesSet = new Set<RoomThemeId>(["warm_cream"]);
  if (Array.isArray(obj.ownedThemes)) {
    for (const t of obj.ownedThemes) {
      if (isRoomThemeId(t)) ownedThemesSet.add(t);
    }
  }
  const ownedThemes = Array.from(ownedThemesSet);
  const roomTheme: RoomThemeId =
    isRoomThemeId(obj.roomTheme) && ownedThemesSet.has(obj.roomTheme)
      ? obj.roomTheme
      : "warm_cream";

  return {
    ownedItems,
    equippedItems,
    ownedThemes,
    roomTheme,
    lampDimmed: Boolean(obj.lampDimmed),
  };
}

// ==========================================
// PURE PURCHASE / EQUIP TRANSITIONS
// ==========================================

export function canBuyItem(
  balance: number,
  ownedIds: RoomItemId[],
  itemId: RoomItemId
): { ok: boolean; reason?: "OWNED" | "INSUFFICIENT" | "INVALID" } {
  const item = ROOM_CATALOG.find((i) => i.id === itemId);
  if (!item) return { ok: false, reason: "INVALID" };
  if (ownedIds.includes(itemId)) return { ok: false, reason: "OWNED" };
  if (balance < item.price) return { ok: false, reason: "INSUFFICIENT" };
  return { ok: true };
}

export function purchaseRoomItem(
  state: LabRpgState,
  wallet: CoinWalletSummary,
  itemId: RoomItemId
): {
  state: LabRpgState;
  ok: boolean;
  reason?: "OWNED" | "INSUFFICIENT" | "INVALID";
} {
  const check = canBuyItem(wallet.balance, state.ownedItems, itemId);
  if (!check.ok) return { state, ok: false, reason: check.reason };

  return {
    ok: true,
    state: {
      ...state,
      ownedItems: [...state.ownedItems, itemId],
      equippedItems: state.equippedItems.includes(itemId)
        ? state.equippedItems
        : [...state.equippedItems, itemId],
    },
  };
}

export function toggleEquipRoomItem(
  state: LabRpgState,
  itemId: RoomItemId
): LabRpgState {
  if (!state.ownedItems.includes(itemId)) return state;
  const isEquipped = state.equippedItems.includes(itemId);
  return {
    ...state,
    equippedItems: isEquipped
      ? state.equippedItems.filter((id) => id !== itemId)
      : [...state.equippedItems, itemId],
  };
}

export function purchaseOrSelectRoomTheme(
  state: LabRpgState,
  wallet: CoinWalletSummary,
  themeId: RoomThemeId
): {
  state: LabRpgState;
  ok: boolean;
  purchased: boolean;
  reason?: "INSUFFICIENT" | "INVALID";
} {
  const theme = ROOM_THEMES.find((t) => t.id === themeId);
  if (!theme) return { state, ok: false, purchased: false, reason: "INVALID" };

  if (state.ownedThemes.includes(themeId) || theme.price === 0) {
    return {
      ok: true,
      purchased: false,
      state: {
        ...state,
        ownedThemes: state.ownedThemes.includes(themeId)
          ? state.ownedThemes
          : [...state.ownedThemes, themeId],
        roomTheme: themeId,
      },
    };
  }

  if (wallet.balance < theme.price) {
    return { state, ok: false, purchased: false, reason: "INSUFFICIENT" };
  }

  return {
    ok: true,
    purchased: true,
    state: {
      ...state,
      ownedThemes: [...state.ownedThemes, themeId],
      roomTheme: themeId,
    },
  };
}
