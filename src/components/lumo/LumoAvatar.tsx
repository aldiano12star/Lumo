"use client";

import { useId } from "react";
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
  const reactId = useId();
  const safeId = reactId.replace(/:/g, "");
  const bodyGradId = `lumoBody-${safeId}`;
  const glowGradId = `lumoGlow-${safeId}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`shrink-0 motion-safe:animate-lumo-float ${className}`}
      role="img"
      aria-label={`Lumo ekspresi ${expression.toLowerCase()}`}
    >
      <defs>
        <radialGradient id={glowGradId} cx="50%" cy="54%" r="48%">
          <stop offset="0%" stopColor="#F6B26B" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#E58267" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={bodyGradId} x1="50%" y1="12%" x2="50%" y2="96%">
          <stop offset="0%" stopColor="#FFF7EA" />
          <stop offset="58%" stopColor="#F8D9BD" />
          <stop offset="100%" stopColor="#EC9C81" />
        </linearGradient>
      </defs>

      {/* Soft outer glow halo */}
      <circle cx="60" cy="60" r="50" fill={`url(#${glowGradId})`} />

      {/* Ground shadow ellipse */}
      <ellipse cx="60" cy="105" rx="22" ry="4.5" fill="#85786E" opacity="0.16" />

      {/* Tiny warm antenna / floating spark */}
      <circle cx="60" cy="17" r="4.2" fill="#F0A848" />
      <circle cx="60" cy="17" r="7.5" fill="#F0A848" opacity="0.22" />

      {expression === "HAPPY" && (
        <>
          <path
            d="M23 33 L25 27 L27 33 L33 35 L27 37 L25 43 L23 37 L17 35 Z"
            fill="#F0A848"
          />
          <path
            d="M95 28 L96.5 24 L98 28 L102 29.5 L98 31 L96.5 35 L95 31 L91 29.5 Z"
            fill="#F0A848"
          />
        </>
      )}

      {/* Little ghost arms */}
      <ellipse
        cx="27"
        cy="66"
        rx="8.5"
        ry="5.5"
        transform={expression === "HAPPY" ? "rotate(-32 27 66)" : "rotate(18 27 66)"}
        fill="#F6D1B1"
        stroke="#D86A4C"
        strokeWidth="1.2"
        strokeOpacity="0.22"
      />
      <ellipse
        cx="93"
        cy="66"
        rx="8.5"
        ry="5.5"
        transform={expression === "HAPPY" ? "rotate(32 93 66)" : "rotate(-18 93 66)"}
        fill="#F6D1B1"
        stroke="#D86A4C"
        strokeWidth="1.2"
        strokeOpacity="0.22"
      />

      {/* Cute Ghost / Wisp Body with gentle wavy skirt */}
      <path
        d="M60 24 C38 24 26 40 26 62 L26 87 C26 92 31 94 35 90 C39 86 43 86 47 90 C51 94 55 94 60 89 C65 94 69 94 73 90 C77 86 81 86 85 90 C89 94 94 92 94 87 L94 62 C94 40 82 24 60 24 Z"
        fill={`url(#${bodyGradId})`}
        stroke="#D86A4C"
        strokeWidth="1.4"
        strokeOpacity="0.25"
      />

      {/* Soft glossy forehead highlight */}
      <ellipse cx="47" cy="40" rx="8" ry="4" transform="rotate(-24 47 40)" fill="#FFFBF4" opacity="0.72" />

      {/* Rosy terracotta cheeks */}
      <ellipse cx="40" cy="64" rx="6" ry="3.4" fill="#D86A4C" opacity="0.38" />
      <ellipse cx="80" cy="64" rx="6" ry="3.4" fill="#D86A4C" opacity="0.38" />

      {/* Expressions */}
      {expression === "HAPPY" && (
        <>
          <path
            d="M42 56 Q48 49 54 56"
            fill="none"
            stroke="#241E1A"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M66 56 Q72 49 78 56"
            fill="none"
            stroke="#241E1A"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M53 65 Q60 73 67 65"
            fill="none"
            stroke="#241E1A"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      )}

      {expression === "SLEEPY" && (
        <>
          <path
            d="M42 56 Q48 61 54 56"
            fill="none"
            stroke="#241E1A"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M66 56 Q72 61 78 56"
            fill="none"
            stroke="#241E1A"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="60" cy="68" r="2.6" fill="#241E1A" />
          <text x="86" y="34" fontSize="11" fontWeight="700" fill="#85786E">
            zZ
          </text>
        </>
      )}

      {expression === "THINKING" && (
        <>
          <g className="motion-safe:animate-lumo-blink">
            <circle cx="49" cy="54" r="4" fill="#241E1A" />
            <circle cx="75" cy="54" r="4" fill="#241E1A" />
            <circle cx="50.5" cy="52.5" r="1.4" fill="#FFFBF4" />
            <circle cx="76.5" cy="52.5" r="1.4" fill="#FFFBF4" />
          </g>
          <path
            d="M55 67 L65 66"
            fill="none"
            stroke="#241E1A"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="94" cy="36" r="3" fill="#F0A848" />
          <circle cx="101" cy="28" r="4.5" fill="#F0A848" />
        </>
      )}

      {(expression === "IDLE" || expression === "BRIEFING") && (
        <>
          <g className="motion-safe:animate-lumo-blink">
            <circle cx="48" cy="55" r="4.2" fill="#241E1A" />
            <circle cx="72" cy="55" r="4.2" fill="#241E1A" />
            <circle cx="49.5" cy="53.5" r="1.4" fill="#FFFBF4" />
            <circle cx="73.5" cy="53.5" r="1.4" fill="#FFFBF4" />
          </g>
          <path
            d="M54 66 Q60 72 66 66"
            fill="none"
            stroke="#241E1A"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </>
      )}

      {/* Briefing Mini Note */}
      {expression === "BRIEFING" && (
        <g transform="translate(76, 62) rotate(-8)">
          <rect
            x="0"
            y="0"
            width="23"
            height="27"
            rx="4"
            fill="#FFFBF4"
            stroke="#DED2C2"
            strokeWidth="2"
          />
          <line
            x1="5"
            y1="8"
            x2="18"
            y2="8"
            stroke="#D86A4C"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <line
            x1="5"
            y1="14"
            x2="17"
            y2="14"
            stroke="#85786E"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="5"
            y1="20"
            x2="13"
            y2="20"
            stroke="#85786E"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
}
