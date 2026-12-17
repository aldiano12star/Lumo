import type { LumoExpression } from "@/lib/lumo-dialogue";

interface LumoAvatarProps {
  expression?: LumoExpression;
  size?: number;
  className?: string;
}

export function LumoAvatar({
  expression = "IDLE",
  size = 76,
  className = "",
}: LumoAvatarProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`shrink-0 animate-lumo-float ${className}`}
      role="img"
      aria-label={`Lumo ekspresi ${expression.toLowerCase()}`}
    >
      <defs>
        <radialGradient id="lumoSpiritGrad" cx="50%" cy="42%" r="54%">
          <stop offset="0%" stopColor="#F6B26B" />
          <stop offset="100%" stopColor="#E58267" />
        </radialGradient>
      </defs>

      {/* Top Warm Spark */}
      <circle cx="60" cy="15" r="4.5" fill="#F0A848" />
      {expression === "HAPPY" && (
        <>
          <path d="M24 30 L26 24 L28 30 L34 32 L28 34 L26 40 L24 34 L18 32 Z" fill="#F0A848" />
          <path d="M94 26 L95.5 22 L97 26 L101 27.5 L97 29 L95.5 33 L94 29 L90 27.5 Z" fill="#F0A848" />
        </>
      )}

      {/* Spirit Body */}
      <path
        d="M60 25 C35 25 22 44 22 68 C22 86 35 99 60 99 C85 99 98 86 98 68 C98 44 85 25 60 25 Z"
        fill="url(#lumoSpiritGrad)"
      />

      {/* Terracotta Cheeks */}
      <ellipse cx="40" cy="68" rx="6" ry="3.5" fill="#D86A4C" opacity="0.45" />
      <ellipse cx="80" cy="68" rx="6" ry="3.5" fill="#D86A4C" opacity="0.45" />

      {/* Expression Eyes & Mouth */}
      {expression === "HAPPY" && (
        <>
          <path d="M41 59 Q47 52 53 59" fill="none" stroke="#241E1A" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M67 59 Q73 52 79 59" fill="none" stroke="#241E1A" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M52 68 Q60 77 68 68" fill="none" stroke="#241E1A" strokeWidth="3.2" strokeLinecap="round" />
        </>
      )}

      {expression === "SLEEPY" && (
        <>
          <path d="M41 59 Q47 64 53 59" fill="none" stroke="#241E1A" strokeWidth="3" strokeLinecap="round" />
          <path d="M67 59 Q73 64 79 59" fill="none" stroke="#241E1A" strokeWidth="3" strokeLinecap="round" />
          <circle cx="60" cy="71" r="2.8" fill="#241E1A" />
          <text x="86" y="34" fontSize="11" fontWeight="700" fill="#85786E">
            zZ
          </text>
        </>
      )}

      {expression === "THINKING" && (
        <>
          <circle cx="49" cy="57" r="4" fill="#241E1A" />
          <circle cx="75" cy="57" r="4" fill="#241E1A" />
          <circle cx="50.5" cy="55.5" r="1.3" fill="#FFFBF4" />
          <circle cx="76.5" cy="55.5" r="1.3" fill="#FFFBF4" />
          <path d="M54 70 L66 69" fill="none" stroke="#241E1A" strokeWidth="3" strokeLinecap="round" />
          <circle cx="94" cy="36" r="3" fill="#F0A848" />
          <circle cx="101" cy="28" r="4.5" fill="#F0A848" />
        </>
      )}

      {(expression === "IDLE" || expression === "BRIEFING") && (
        <>
          <circle cx="47" cy="59" r="4.2" fill="#241E1A" />
          <circle cx="73" cy="59" r="4.2" fill="#241E1A" />
          <circle cx="48.5" cy="57.5" r="1.4" fill="#FFFBF4" />
          <circle cx="74.5" cy="57.5" r="1.4" fill="#FFFBF4" />
          <path d="M53 69 Q60 75 67 69" fill="none" stroke="#241E1A" strokeWidth="3" strokeLinecap="round" />
        </>
      )}

      {/* Briefing Note Sheet */}
      {expression === "BRIEFING" && (
        <g transform="translate(76, 66) rotate(-8)">
          <rect x="0" y="0" width="24" height="28" rx="4" fill="#FFFBF4" stroke="#DED2C2" strokeWidth="2" />
          <line x1="5" y1="8" x2="19" y2="8" stroke="#D86A4C" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="5" y1="14" x2="18" y2="14" stroke="#85786E" strokeWidth="2" strokeLinecap="round" />
          <line x1="5" y1="20" x2="14" y2="20" stroke="#85786E" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
