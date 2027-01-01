import { LogIn, ShieldAlert } from "lucide-react";
import { signIn } from "@/lib/auth";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { PasskeyLoginButton } from "@/components/auth/PasskeyLoginButton";

export const metadata = {
  title: "Masuk",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const isAccessDenied = params.error === "AccessDenied";

  async function handleGoogleSignIn() {
    "use server";
    await signIn("google", { redirectTo: "/" });
  }

  return (
    <main className="min-h-screen bg-surface text-ink flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-4 animate-page-enter">
        <div className="flex justify-end">
          <ThemeToggle />
        </div>

        <section className="rounded-3xl border border-edge bg-card p-6 sm:p-8 shadow-xs space-y-6 text-center">
          {/* Lightweight Lumo IDLE SVG (< 4 KB), no decorative wrapper */}
          <div className="flex justify-center">
            <svg
              viewBox="0 0 120 120"
              className="w-24 h-24"
              role="img"
              aria-label="Maskot Lumo"
            >
              <defs>
                <radialGradient id="lumoIdleGlow" cx="50%" cy="45%" r="52%">
                  <stop offset="0%" stopColor="#F6B26B" />
                  <stop offset="100%" stopColor="#E58267" />
                </radialGradient>
              </defs>
              {/* Top Light Spark */}
              <circle cx="60" cy="16" r="5" fill="#F0A848" />
              {/* Warm Spirit Body */}
              <path
                d="M60 26 C35 26 22 44 22 68 C22 86 35 98 60 98 C85 98 98 86 98 68 C98 44 85 26 60 26 Z"
                fill="url(#lumoIdleGlow)"
              />
              {/* Soft Cheeks */}
              <ellipse cx="40" cy="68" rx="6" ry="3.5" fill="#D86A4C" opacity="0.45" />
              <ellipse cx="80" cy="68" rx="6" ry="3.5" fill="#D86A4C" opacity="0.45" />
              {/* Friendly Eyes */}
              <circle cx="47" cy="59" r="4.2" fill="#241E1A" />
              <circle cx="73" cy="59" r="4.2" fill="#241E1A" />
              <circle cx="48.5" cy="57.5" r="1.4" fill="#FFFBF4" />
              <circle cx="74.5" cy="57.5" r="1.4" fill="#FFFBF4" />
              {/* Gentle Smile */}
              <path
                d="M53 69 Q60 75 67 69"
                fill="none"
                stroke="#241E1A"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              Halo, ini Lumo
            </h1>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Ruang kerja pribadi untuk tugas sekolah, kebiasaan harian, dan uang
              saku. Masuk dengan akun Google pemilik untuk melanjutkan.
            </p>
          </div>

          {isAccessDenied && (
            <div
              role="alert"
              className="flex items-start gap-2.5 text-left rounded-2xl border border-danger/20 bg-danger/10 text-danger px-4 py-3 text-sm"
            >
              <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
              <p className="min-w-0 flex-1 leading-snug">
                Akses ditolak. Akun Google tersebut tidak terdaftar sebagai
                pemilik ruang kerja Lumo.
              </p>
            </div>
          )}

          <form action={handleGoogleSignIn}>
            <button
              type="submit"
              className="w-full min-h-[44px] px-6 py-3 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
            >
              <LogIn className="h-5 w-5 text-primary-foreground shrink-0" />
              <span>Masuk dengan Google</span>
            </button>
          </form>

          <PasskeyLoginButton />
        </section>
      </div>
    </main>
  );
}
