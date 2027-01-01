export const STARTER_LAB_COINS = 60;
export const MAX_DEFEATED_BOSSES = 20;

// ==========================================
// 1. TOKO KOIN & KAMAR LUMO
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
  bossRewardCoins: number;
  ownedItemIds: RoomItemId[];
  ownedThemeIds?: RoomThemeId[];
}): CoinWalletSummary {
  const safeServer = Math.max(0, Math.floor(params.serverEarnedCoins || 0));
  const safeBoss = Math.max(0, Math.floor(params.bossRewardCoins || 0));
  const totalEarned = safeServer + safeBoss;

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

// ==========================================
// 2. BOSS FIGHT ULANGAN (RPG STUDY TRACKER)
// ==========================================

export type BossDifficultyId = "quiz" | "chapter" | "exam";

export type BossArchetype =
  | "formula_golem"
  | "memory_dragon"
  | "sloth_shadow"
  | "exam_guardian";

export type BossAttackId = "focus_session" | "practice_drill" | "summary_notes";

export interface BossDifficultyMeta {
  id: BossDifficultyId;
  label: string;
  maxHp: number;
  rewardCoins: number;
  hint: string;
}

export const BOSS_DIFFICULTIES: readonly BossDifficultyMeta[] = [
  {
    id: "quiz",
    label: "Kuis Harian",
    maxHp: 150,
    rewardCoins: 45,
    hint: "150 HP · +45 Koin",
  },
  {
    id: "chapter",
    label: "Ulangan Bab",
    maxHp: 300,
    rewardCoins: 90,
    hint: "300 HP · +90 Koin",
  },
  {
    id: "exam",
    label: "Ujian Besar",
    maxHp: 500,
    rewardCoins: 160,
    hint: "500 HP · +160 Koin",
  },
] as const;

export interface BossArchetypeMeta {
  id: BossArchetype;
  label: string;
  accentHex: string;
  description: string;
}

export const BOSS_ARCHETYPES: readonly BossArchetypeMeta[] = [
  {
    id: "formula_golem",
    label: "Golem Rumus",
    accentHex: "#D86A4C",
    description: "Bongkahan batu logika berukir π dan Σ.",
  },
  {
    id: "memory_dragon",
    label: "Naga Hafalan",
    accentHex: "#2E7D5B",
    description: "Naga kecil bersayap penjaga lembaran catatan.",
  },
  {
    id: "sloth_shadow",
    label: "Bayangan Malas",
    accentHex: "#5C809E",
    description: "Awan kantuk lembut yang suka mengajak menunda.",
  },
  {
    id: "exam_guardian",
    label: "Penjaga Ujian",
    accentHex: "#D98A2B",
    description: "Burung hantu berbaju besi kertas dan mahkota emas.",
  },
] as const;

export interface BossPreset {
  id: string;
  name: string;
  difficulty: BossDifficultyId;
  archetype: BossArchetype;
}

export const BOSS_PRESETS: readonly BossPreset[] = [
  {
    id: "pts-mtk",
    name: "PTS Matematika",
    difficulty: "exam",
    archetype: "formula_golem",
  },
  {
    id: "uh-bjawa",
    name: "Ulangan Bahasa Jawa",
    difficulty: "chapter",
    archetype: "memory_dragon",
  },
  {
    id: "proyek-coding",
    name: "Proyek Coding",
    difficulty: "quiz",
    archetype: "sloth_shadow",
  },
] as const;

export interface BossAttackMeta {
  id: BossAttackId;
  label: string;
  shortLabel: string;
  damage: number;
}

export const BOSS_ATTACKS: readonly BossAttackMeta[] = [
  {
    id: "focus_session",
    label: "Sesi Fokus 25m",
    shortLabel: "Fokus",
    damage: 45,
  },
  {
    id: "practice_drill",
    label: "Latihan Soal",
    shortLabel: "Latihan",
    damage: 30,
  },
  {
    id: "summary_notes",
    label: "Rangkum Materi",
    shortLabel: "Rangkum",
    damage: 20,
  },
] as const;

export interface BossProgressBaseline {
  tasksDone: number;
  habitTicks: number;
  questsDone: number;
}

export interface ActiveBossRecord {
  id: string;
  name: string;
  difficulty: BossDifficultyId;
  archetype: BossArchetype;
  maxHp: number;
  rewardCoins: number;
  createdDateKey: string;
  baseline: BossProgressBaseline;
  manualDamage: number;
  attackCount: number;
  rewardClaimed: boolean;
}

export interface DefeatedBossRecord {
  id: string;
  name: string;
  difficulty: BossDifficultyId;
  archetype: BossArchetype;
  maxHp: number;
  rewardCoins: number;
  defeatedDateKey: string;
  attackCount: number;
}

export interface LabRpgState {
  ownedItems: RoomItemId[];
  equippedItems: RoomItemId[];
  ownedThemes: RoomThemeId[];
  roomTheme: RoomThemeId;
  lampDimmed: boolean;
  activeBoss: ActiveBossRecord | null;
  defeatedBosses: DefeatedBossRecord[];
  bossRewardCoins: number;
}

export const DEFAULT_LAB_RPG_STATE: LabRpgState = {
  ownedItems: [],
  equippedItems: [],
  ownedThemes: ["warm_cream"],
  roomTheme: "warm_cream",
  lampDimmed: false,
  activeBoss: null,
  defeatedBosses: [],
  bossRewardCoins: 0,
};

const VALID_DIFFICULTIES = new Set<string>(BOSS_DIFFICULTIES.map((d) => d.id));
const VALID_ARCHETYPES = new Set<string>(BOSS_ARCHETYPES.map((a) => a.id));

function nonNegInt(val: unknown, fallback = 0): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.floor(val));
}

function normalizeActiveBoss(raw: unknown): ActiveBossRecord | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : null;
  const name =
    typeof obj.name === "string" && obj.name.trim()
      ? obj.name.trim().slice(0, 60)
      : null;
  const difficulty =
    typeof obj.difficulty === "string" && VALID_DIFFICULTIES.has(obj.difficulty)
      ? (obj.difficulty as BossDifficultyId)
      : null;
  const archetype =
    typeof obj.archetype === "string" && VALID_ARCHETYPES.has(obj.archetype)
      ? (obj.archetype as BossArchetype)
      : null;

  if (!id || !name || !difficulty || !archetype) return null;

  const diffMeta = BOSS_DIFFICULTIES.find((d) => d.id === difficulty)!;
  const rawBase =
    obj.baseline &&
    typeof obj.baseline === "object" &&
    !Array.isArray(obj.baseline)
      ? (obj.baseline as Record<string, unknown>)
      : {};

  return {
    id,
    name,
    difficulty,
    archetype,
    maxHp: diffMeta.maxHp,
    rewardCoins: diffMeta.rewardCoins,
    createdDateKey:
      typeof obj.createdDateKey === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(obj.createdDateKey)
        ? obj.createdDateKey
        : "2027-01-01",
    baseline: {
      tasksDone: nonNegInt(rawBase.tasksDone),
      habitTicks: nonNegInt(rawBase.habitTicks),
      questsDone: nonNegInt(rawBase.questsDone),
    },
    manualDamage: nonNegInt(obj.manualDamage),
    attackCount: nonNegInt(obj.attackCount),
    rewardClaimed: Boolean(obj.rewardClaimed),
  };
}

function normalizeDefeatedBosses(raw: unknown): DefeatedBossRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: DefeatedBossRecord[] = [];
  for (const item of raw) {
    if (out.length >= MAX_DEFEATED_BOSSES) break;
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.id !== "string" ||
      typeof obj.name !== "string" ||
      !obj.name.trim() ||
      typeof obj.difficulty !== "string" ||
      !VALID_DIFFICULTIES.has(obj.difficulty) ||
      typeof obj.archetype !== "string" ||
      !VALID_ARCHETYPES.has(obj.archetype)
    ) {
      continue;
    }
    const diffMeta = BOSS_DIFFICULTIES.find((d) => d.id === obj.difficulty)!;
    out.push({
      id: obj.id,
      name: obj.name.trim().slice(0, 60),
      difficulty: obj.difficulty as BossDifficultyId,
      archetype: obj.archetype as BossArchetype,
      maxHp: diffMeta.maxHp,
      rewardCoins: diffMeta.rewardCoins,
      defeatedDateKey:
        typeof obj.defeatedDateKey === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(obj.defeatedDateKey)
          ? obj.defeatedDateKey
          : "2027-01-01",
      attackCount: nonNegInt(obj.attackCount),
    });
  }
  return out;
}

export function normalizeLabRpgState(raw: unknown): LabRpgState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ownedItems: [],
      equippedItems: [],
      ownedThemes: ["warm_cream"],
      roomTheme: "warm_cream",
      lampDimmed: false,
      activeBoss: null,
      defeatedBosses: [],
      bossRewardCoins: 0,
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

  const defeatedBosses = normalizeDefeatedBosses(obj.defeatedBosses);

  return {
    ownedItems,
    equippedItems,
    ownedThemes,
    roomTheme,
    lampDimmed: Boolean(obj.lampDimmed),
    activeBoss: normalizeActiveBoss(obj.activeBoss),
    defeatedBosses,
    bossRewardCoins: nonNegInt(obj.bossRewardCoins),
  };
}

// ==========================================
// 3. PURE PURCHASE / EQUIP / BOSS TRANSITIONS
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
): { state: LabRpgState; ok: boolean; reason?: "OWNED" | "INSUFFICIENT" | "INVALID" } {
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
): { state: LabRpgState; ok: boolean; purchased: boolean; reason?: "INSUFFICIENT" | "INVALID" } {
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

export function createActiveBoss(params: {
  id: string;
  name: string;
  difficulty: BossDifficultyId;
  archetype: BossArchetype;
  createdDateKey: string;
  baseline: BossProgressBaseline;
}): ActiveBossRecord {
  const diffMeta =
    BOSS_DIFFICULTIES.find((d) => d.id === params.difficulty) ??
    BOSS_DIFFICULTIES[0];
  return {
    id: params.id,
    name: params.name.trim().slice(0, 60) || "Ulangan Baru",
    difficulty: diffMeta.id,
    archetype: params.archetype,
    maxHp: diffMeta.maxHp,
    rewardCoins: diffMeta.rewardCoins,
    createdDateKey: params.createdDateKey,
    baseline: {
      tasksDone: Math.max(0, Math.floor(params.baseline.tasksDone || 0)),
      habitTicks: Math.max(0, Math.floor(params.baseline.habitTicks || 0)),
      questsDone: Math.max(0, Math.floor(params.baseline.questsDone || 0)),
    },
    manualDamage: 0,
    attackCount: 0,
    rewardClaimed: false,
  };
}

export interface BossSnapshot {
  currentHp: number;
  maxHp: number;
  hpPct: number;
  autoDamage: number;
  manualDamage: number;
  deltaTasks: number;
  deltaHabits: number;
  deltaQuests: number;
  isDefeated: boolean;
}

export function computeBossSnapshot(
  boss: ActiveBossRecord,
  currentProgress: BossProgressBaseline
): BossSnapshot {
  const deltaTasks = Math.max(
    0,
    Math.floor(currentProgress.tasksDone || 0) - boss.baseline.tasksDone
  );
  const deltaHabits = Math.max(
    0,
    Math.floor(currentProgress.habitTicks || 0) - boss.baseline.habitTicks
  );
  const deltaQuests = Math.max(
    0,
    Math.floor(currentProgress.questsDone || 0) - boss.baseline.questsDone
  );

  const autoDamage = deltaTasks * 25 + deltaHabits * 12 + deltaQuests * 40;
  const manualDamage = Math.max(0, Math.floor(boss.manualDamage || 0));
  const totalDamage = autoDamage + manualDamage;
  const currentHp = Math.max(0, boss.maxHp - totalDamage);
  const hpPct =
    boss.maxHp > 0
      ? Math.max(0, Math.min(100, Math.round((currentHp / boss.maxHp) * 100)))
      : 0;

  return {
    currentHp,
    maxHp: boss.maxHp,
    hpPct,
    autoDamage,
    manualDamage,
    deltaTasks,
    deltaHabits,
    deltaQuests,
    isDefeated: currentHp <= 0,
  };
}

export function applyBossAttack(
  boss: ActiveBossRecord,
  attackId: BossAttackId
): { boss: ActiveBossRecord; damageDealt: number; isCritical: boolean } {
  const meta =
    BOSS_ATTACKS.find((a) => a.id === attackId) ?? BOSS_ATTACKS[2];
  const nextCount = boss.attackCount + 1;
  const isCritical = nextCount % 3 === 0;
  const damageDealt = meta.damage + (isCritical ? 10 : 0);

  return {
    boss: {
      ...boss,
      manualDamage: boss.manualDamage + damageDealt,
      attackCount: nextCount,
    },
    damageDealt,
    isCritical,
  };
}

export function claimBossVictory(
  state: LabRpgState,
  currentProgress: BossProgressBaseline,
  defeatedDateKey: string
): { state: LabRpgState; ok: boolean; rewardGranted: number } {
  const boss = state.activeBoss;
  if (!boss || boss.rewardClaimed) {
    return { state, ok: false, rewardGranted: 0 };
  }
  const snap = computeBossSnapshot(boss, currentProgress);
  if (!snap.isDefeated) {
    return { state, ok: false, rewardGranted: 0 };
  }

  const record: DefeatedBossRecord = {
    id: boss.id,
    name: boss.name,
    difficulty: boss.difficulty,
    archetype: boss.archetype,
    maxHp: boss.maxHp,
    rewardCoins: boss.rewardCoins,
    defeatedDateKey,
    attackCount: boss.attackCount,
  };

  return {
    ok: true,
    rewardGranted: boss.rewardCoins,
    state: {
      ...state,
      bossRewardCoins: state.bossRewardCoins + boss.rewardCoins,
      activeBoss: null,
      defeatedBosses: [record, ...state.defeatedBosses].slice(
        0,
        MAX_DEFEATED_BOSSES
      ),
    },
  };
}
