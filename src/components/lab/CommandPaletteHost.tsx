"use client";

import dynamic from "next/dynamic";
import { useLab } from "@/components/lab/LabProvider";

// Strict lazy load: cmdk only downloads when the user opens Command Palette
const CommandPalette = dynamic(
  () => import("@/components/lab/CommandPalette"),
  {
    ssr: false,
    loading: () => null,
  }
);

export function CommandPaletteHost() {
  const { state, isCommandPaletteOpen } = useLab();
  if (!state.flags.commandPalette || !isCommandPaletteOpen) return null;
  return <CommandPalette />;
}
