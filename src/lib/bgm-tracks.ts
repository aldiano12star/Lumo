export type BgmTrackId = "idle-1" | "idle-2" | "focus-1";
export type BgmCategory = "idle" | "focus";

export interface BgmSlotDefinition {
  id: BgmTrackId;
  label: string;
  description: string;
  category: BgmCategory;
  candidates: readonly string[];
}

export interface AvailableBgmTrack {
  id: BgmTrackId;
  label: string;
  description: string;
  category: BgmCategory;
  available: boolean;
  src: string | null;
}

export const BGM_SLOT_DEFINITIONS: readonly BgmSlotDefinition[] = [
  {
    id: "idle-1",
    label: "Idle 1",
    description: "Suasana santai utama",
    category: "idle",
    candidates: ["idle-1.mp3", "idle-1.ogg"],
  },
  {
    id: "idle-2",
    label: "Idle 2",
    description: "Suasana santai alternatif",
    category: "idle",
    candidates: ["idle-2.mp3", "idle-2.ogg"],
  },
  {
    id: "focus-1",
    label: "Fokus",
    description: "Khusus menemani sesi belajar",
    category: "focus",
    candidates: ["focus-1.mp3", "focus-1.ogg"],
  },
] as const;

export const DEFAULT_BGM_TRACKS: readonly AvailableBgmTrack[] =
  BGM_SLOT_DEFINITIONS.map((slot) => ({
    id: slot.id,
    label: slot.label,
    description: slot.description,
    category: slot.category,
    available: false,
    src: null,
  }));

export function isBgmTrackId(value: unknown): value is BgmTrackId {
  return value === "idle-1" || value === "idle-2" || value === "focus-1";
}

/**
 * Pure helper used on the server (with fs.existsSync) to map public/audio files
 * into safe track metadata without triggering 404 requests in the browser.
 */
export function buildAvailableBgmTracks(
  fileExists: (filename: string) => boolean
): AvailableBgmTrack[] {
  return BGM_SLOT_DEFINITIONS.map((slot) => {
    const matched = slot.candidates.find((filename) => fileExists(filename));
    return {
      id: slot.id,
      label: slot.label,
      description: slot.description,
      category: slot.category,
      available: Boolean(matched),
      src: matched ? `/audio/${matched}` : null,
    };
  });
}

export function resolveActiveBgmTrack(
  preferredId: BgmTrackId,
  tracks: readonly AvailableBgmTrack[]
): AvailableBgmTrack | null {
  const preferred = tracks.find(
    (t) => t.id === preferredId && t.available && Boolean(t.src)
  );
  if (preferred) return preferred;

  return tracks.find((t) => t.available && Boolean(t.src)) ?? null;
}

export function getNextAvailableBgmTrack(
  currentId: BgmTrackId | null,
  tracks: readonly AvailableBgmTrack[]
): AvailableBgmTrack | null {
  const available = tracks.filter((t) => t.available && Boolean(t.src));
  if (available.length === 0) return null;
  if (available.length === 1) return available[0];

  const currentIdx = currentId
    ? available.findIndex((t) => t.id === currentId)
    : -1;
  const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % available.length : 0;
  return available[nextIdx];
}
