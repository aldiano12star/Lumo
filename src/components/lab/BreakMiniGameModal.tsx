"use client";

import { CenterModal } from "@/components/ui/CenterModal";
import { BreakMiniGameCard } from "@/components/lab/BreakMiniGameCard";

export interface BreakMiniGameModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function BreakMiniGameModal({
  isOpen,
  onClose,
}: BreakMiniGameModalProps) {
  return (
    <CenterModal
      isOpen={isOpen}
      title="Hadiah Jeda: Mini-Game 1 Menit"
      onClose={onClose}
      maxWidthClass="max-w-sm"
    >
      <BreakMiniGameCard compact onClose={onClose} />
    </CenterModal>
  );
}
