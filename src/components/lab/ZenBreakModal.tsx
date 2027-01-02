"use client";

import { Feather } from "lucide-react";
import { CenterModal } from "@/components/ui/CenterModal";
import ZenBreakCard from "@/components/lab/ZenBreakCard";

export interface ZenBreakModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ZenBreakModal({ isOpen, onClose }: ZenBreakModalProps) {
  return (
    <CenterModal
      isOpen={isOpen}
      title="Rehat Sebentar — Anti-Stres"
      onClose={onClose}
      closeLabel="Tutup jeda anti-stres"
      maxWidthClass="max-w-md"
      headerIcon={<Feather className="h-5 w-5 text-primary shrink-0" />}
    >
      <ZenBreakCard embedded />
    </CenterModal>
  );
}
