import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LabHubClient } from "@/components/lab/LabHubClient";

export const metadata = {
  title: "Lab Eksperimen",
};

export default function LabPage() {
  return (
    <div className="space-y-4">
      <header className="flex items-center gap-2">
        <Link
          href="/pengaturan"
          aria-label="Kembali ke Pengaturan"
          className="min-h-[44px] min-w-[44px] -ml-2 rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-container/60 transition-colors shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink truncate">
            Lab Eksperimen Lumo
          </h1>
          <p className="text-xs text-ink-muted truncate">
            Uji fitur suara hangat &amp; lihat peta eksperimen berikutnya
          </p>
        </div>
      </header>

      <LabHubClient />
    </div>
  );
}
