"use client";

import { useId } from "react";
import { m } from "motion/react";
import type { LumoExpression } from "@/lib/lumo-dialogue";

/**
 * Adapter boundary for Tahap B (Rive / Lottie swap target).
 * Keep LumoAvatarProps stable so LumoCompanionCard, FocusTimerModal,
 * and QuickCaptureDrawer never need to change when swapping renderers.
 */
export interface LumoAvatarProps {
  expression?: LumoExpression;
  size?: number;
  tapAnimationKey?: number;
  className?: string;
}

export function LumoAvatar({
  expression = "IDLE",
  size = 76,
  tapAnimationKey = 0,
  className = "",
}: LumoAvatarProps) {
  const reactId = useId();
  const safeId = reactId.replace(/:/g, "");
  const bodyGradId = `lumoBody-${safeId}`;
  const glowGradId = `lumoGlow-${safeId}`;

  const isCheerful = expression === "CHEER" || expression === "HAPPY";
  const isBlushy = expression === "BLUSH";
  const isListening = expression === "LISTENING";
  const isDizzy = expression === "DIZZY";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`shrink-0 overflow-visible ${className}`}
      role="img"
      aria-label={`Lumo ekspresi ${expression.toLowerCase()}`}
    >
      <defs>
        <radialGradient id={glowGradId} cx="50%" cy="54%" r="48%">
          <stop
            offset="0%"
            stopColor={isListening ? "#E58267" : "#F6B26B"}
            stopOpacity={
              isListening ? "0.42" : expression === "FOCUS" ? "0.28" : "0.34"
            }
          />
          <stop offset="100%" stopColor="#E58267" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={bodyGradId} x1="50%" y1="12%" x2="50%" y2="96%">
          <stop offset="0%" stopColor="#FFF7EA" />
          <stop offset="58%" stopColor="#F8D9BD" />
          <stop offset="100%" stopColor="#EC9C81" />
        </linearGradient>
      </defs>

      {/* Ground shadow (shrinks slightly as body hops up) */}
      <m.ellipse
        key={`shadow-${tapAnimationKey}`}
        cx="60"
        cy="106"
        rx="22"
        ry="4.5"
        fill="#85786E"
        initial={tapAnimationKey > 0 ? { scaleX: 1, opacity: 0.2 } : false}
        animate={
          tapAnimationKey > 0
            ? { scaleX: [1.15, 0.72, 1.1, 1], opacity: [0.22, 0.1, 0.2, 0.16] }
            : { scaleX: [1, 0.88, 1], opacity: [0.18, 0.12, 0.18] }
        }
        transition={
          tapAnimationKey > 0
            ? { duration: 0.52, ease: "easeOut" }
            : { duration: 3.6, repeat: Infinity, ease: "easeInOut" }
        }
        style={{ transformOrigin: "60px 106px" }}
      />

      {/* Listening pulse halo */}
      {isListening && (
        <m.circle
          cx="60"
          cy="60"
          r="46"
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2.4"
          animate={{ scale: [0.95, 1.24], opacity: [0.6, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeOut" }}
          style={{ transformOrigin: "60px 60px" }}
        />
      )}

      {/* Organic spring-animated body group (replays hop on tapAnimationKey) */}
      <m.g
        key={`body-${tapAnimationKey}`}
        animate={
          isDizzy
            ? { rotate: [0, -11, 11, -7, 7, 0], y: [0, -2, 0] }
            : tapAnimationKey > 0
            ? {
                y: [0, 3, -14, 2, 0],
                scaleX: [1, 1.1, 0.92, 1.06, 1],
                scaleY: [1, 0.88, 1.1, 0.94, 1],
              }
            : { y: [0, -4, 0] }
        }
        transition={
          isDizzy
            ? { duration: 0.62, ease: "easeInOut" }
            : tapAnimationKey > 0
            ? { duration: 0.52, ease: [0.22, 1, 0.36, 1] }
            : { duration: 3.6, repeat: Infinity, ease: "easeInOut" }
        }
        style={{ transformOrigin: "60px 92px" }}
      >
        {/* Soft outer glow */}
        <circle
          cx="60"
          cy="60"
          r={isListening ? "52" : "48"}
          fill={`url(#${glowGradId})`}
        />

        {/* Antenna / warm floating spark */}
        <m.circle
          cx="60"
          cy="17"
          r={isListening ? "5" : "4.2"}
          fill="#F0A848"
          animate={{ scale: [1, 1.18, 1] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "60px 17px" }}
        />
        <circle
          cx="60"
          cy="17"
          r={isListening ? "9.5" : "7.5"}
          fill="#F0A848"
          opacity="0.24"
        />

        {/* Cheerful spinning sparkles */}
        {(expression === "CHEER" || expression === "HAPPY") && (
          <>
            <m.path
              d="M22 33 L24 26 L26 33 L33 35 L26 37 L24 44 L22 37 L15 35 Z"
              fill="#F0A848"
              animate={{ rotate: [0, 22, 0], scale: [0.9, 1.15, 0.9] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "24px 35px" }}
            />
            <m.path
              d="M95 27 L96.8 22 L98.5 27 L103 28.8 L98.5 30.5 L96.8 35.5 L95 30.5 L90.5 28.8 Z"
              fill="#F0A848"
              animate={{ rotate: [0, -24, 0], scale: [1.1, 0.85, 1.1] }}
              transition={{ duration: 2.1, repeat: Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "96.8px 28.8px" }}
            />
          </>
        )}

        {/* Dizzy stars */}
        {isDizzy && (
          <m.g
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "linear" }}
            style={{ transformOrigin: "60px 26px" }}
          >
            <circle cx="32" cy="24" r="3" fill="#F0A848" />
            <circle cx="88" cy="24" r="3.5" fill="#E58267" />
            <circle cx="60" cy="12" r="2.4" fill="#F0A848" />
          </m.g>
        )}

        {/* Left & Right arms pivoted at shoulders */}
        <m.ellipse
          cx={isCheerful ? "25" : "27"}
          cy={isCheerful ? "60" : isBlushy ? "62" : "66"}
          rx="8.5"
          ry="5.5"
          fill="#F6D1B1"
          stroke="#D86A4C"
          strokeWidth="1.2"
          strokeOpacity="0.22"
          animate={
            expression === "CHEER"
              ? { rotate: [-48, -28, -48] }
              : isBlushy
              ? { rotate: [-14, -4, -14] }
              : isListening
              ? { rotate: [12, 2, 12] }
              : { rotate: [18, 12, 18] }
          }
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "34px 66px" }}
        />
        <m.ellipse
          cx={isCheerful ? "95" : "93"}
          cy={isCheerful ? "60" : isBlushy ? "62" : "66"}
          rx="8.5"
          ry="5.5"
          fill="#F6D1B1"
          stroke="#D86A4C"
          strokeWidth="1.2"
          strokeOpacity="0.22"
          animate={
            expression === "CHEER"
              ? { rotate: [48, 28, 48] }
              : isBlushy
              ? { rotate: [14, 4, 14] }
              : isListening
              ? { rotate: [-12, -2, -12] }
              : { rotate: [-18, -12, -18] }
          }
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "86px 66px" }}
        />

        {/* Cute Ghost / Wisp Body with wavy skirt */}
        <path
          d="M60 24 C38 24 26 40 26 62 L26 87 C26 92 31 94 35 90 C39 86 43 86 47 90 C51 94 55 94 60 89 C65 94 69 94 73 90 C77 86 81 86 85 90 C89 94 94 92 94 87 L94 62 C94 40 82 24 60 24 Z"
          fill={`url(#${bodyGradId})`}
          stroke="#D86A4C"
          strokeWidth="1.4"
          strokeOpacity="0.25"
        />

        {/* Soft glossy forehead highlight */}
        <ellipse
          cx="47"
          cy="40"
          rx="8"
          ry="4"
          transform="rotate(-24 47 40)"
          fill="#FFFBF4"
          opacity="0.72"
        />

        {/* Rosy terracotta cheeks */}
        <ellipse
          cx="40"
          cy="64"
          rx={isBlushy ? "8" : "6"}
          ry={isBlushy ? "4.6" : "3.4"}
          fill="#D86A4C"
          opacity={isBlushy ? "0.62" : "0.38"}
        />
        <ellipse
          cx="80"
          cy="64"
          rx={isBlushy ? "8" : "6"}
          ry={isBlushy ? "4.6" : "3.4"}
          fill="#D86A4C"
          opacity={isBlushy ? "0.62" : "0.38"}
        />

        {/* CHEER */}
        {expression === "CHEER" && (
          <>
            <path d="M41 56 Q48 48 55 56" fill="none" stroke="#241E1A" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M65 56 Q72 48 79 56" fill="none" stroke="#241E1A" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M52 65 Q60 76 68 65 Z" fill="#D86A4C" stroke="#241E1A" strokeWidth="2.4" strokeLinejoin="round" />
          </>
        )}

        {/* HAPPY */}
        {expression === "HAPPY" && (
          <>
            <path d="M42 56 Q48 49 54 56" fill="none" stroke="#241E1A" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M66 56 Q72 49 78 56" fill="none" stroke="#241E1A" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M53 65 Q60 73 67 65" fill="none" stroke="#241E1A" strokeWidth="3" strokeLinecap="round" />
          </>
        )}

        {/* WINK */}
        {expression === "WINK" && (
          <>
            <circle cx="48" cy="55" r="4.2" fill="#241E1A" />
            <circle cx="49.5" cy="53.5" r="1.4" fill="#FFFBF4" />
            <path d="M66 55 Q72 50 78 55" fill="none" stroke="#241E1A" strokeWidth="3.1" strokeLinecap="round" />
            <path d="M53 66 Q61 72 68 64" fill="none" stroke="#241E1A" strokeWidth="2.8" strokeLinecap="round" />
          </>
        )}

        {/* BLUSH */}
        {expression === "BLUSH" && (
          <>
            <path d="M43 56 Q48 53 53 56" fill="none" stroke="#241E1A" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M67 56 Q72 53 77 56" fill="none" stroke="#241E1A" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M56 66 Q60 70 64 66" fill="none" stroke="#241E1A" strokeWidth="2.6" strokeLinecap="round" />
          </>
        )}

        {/* SLEEPY */}
        {expression === "SLEEPY" && (
          <>
            <path d="M42 56 Q48 61 54 56" fill="none" stroke="#241E1A" strokeWidth="3" strokeLinecap="round" />
            <path d="M66 56 Q72 61 78 56" fill="none" stroke="#241E1A" strokeWidth="3" strokeLinecap="round" />
            <circle cx="60" cy="68" r="2.6" fill="#241E1A" />
            <m.text
              x="86"
              y="34"
              fontSize="11"
              fontWeight="700"
              fill="#85786E"
              animate={{ y: [34, 24], opacity: [0, 1, 0] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: "easeOut" }}
            >
              zZ
            </m.text>
          </>
        )}

        {/* FOCUS */}
        {expression === "FOCUS" && (
          <>
            <path d="M42 47 L53 49.5" fill="none" stroke="#241E1A" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M78 47 L67 49.5" fill="none" stroke="#241E1A" strokeWidth="2.5" strokeLinecap="round" />
            <g className="motion-safe:animate-lumo-blink">
              <circle cx="48" cy="56" r="4" fill="#241E1A" />
              <circle cx="72" cy="56" r="4" fill="#241E1A" />
              <circle cx="49.2" cy="54.8" r="1.2" fill="#FFFBF4" />
              <circle cx="73.2" cy="54.8" r="1.2" fill="#FFFBF4" />
            </g>
            <path d="M54 67 L66 67" fill="none" stroke="#241E1A" strokeWidth="2.8" strokeLinecap="round" />
          </>
        )}

        {/* THINKING */}
        {expression === "THINKING" && (
          <>
            <g className="motion-safe:animate-lumo-blink">
              <circle cx="50" cy="53" r="4" fill="#241E1A" />
              <circle cx="74" cy="53" r="4" fill="#241E1A" />
              <circle cx="51.5" cy="51.5" r="1.4" fill="#FFFBF4" />
              <circle cx="75.5" cy="51.5" r="1.4" fill="#FFFBF4" />
            </g>
            <path d="M55 67 L65 66" fill="none" stroke="#241E1A" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="94" cy="36" r="3" fill="#F0A848" />
            <circle cx="101" cy="28" r="4.5" fill="#F0A848" />
          </>
        )}

        {/* LISTENING */}
        {expression === "LISTENING" && (
          <>
            <circle cx="48" cy="55" r="4.8" fill="#241E1A" />
            <circle cx="72" cy="55" r="4.8" fill="#241E1A" />
            <circle cx="49.8" cy="53.2" r="1.6" fill="#FFFBF4" />
            <circle cx="73.8" cy="53.2" r="1.6" fill="#FFFBF4" />
            <circle cx="60" cy="68" r="3" fill="#241E1A" />
            <path d="M14 54 Q10 60 14 66" fill="none" stroke="#D86A4C" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
            <path d="M106 54 Q110 60 106 66" fill="none" stroke="#D86A4C" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
          </>
        )}

        {/* DIZZY */}
        {expression === "DIZZY" && (
          <>
            <path d="M44 51 L52 59 M52 51 L44 59" fill="none" stroke="#241E1A" strokeWidth="3" strokeLinecap="round" />
            <path d="M68 51 L76 59 M76 51 L68 59" fill="none" stroke="#241E1A" strokeWidth="3" strokeLinecap="round" />
            <ellipse cx="60" cy="68" rx="4.2" ry="3.2" fill="none" stroke="#241E1A" strokeWidth="2.6" />
          </>
        )}

        {/* IDLE / BRIEFING */}
        {(expression === "IDLE" || expression === "BRIEFING") && (
          <>
            <g className="motion-safe:animate-lumo-blink">
              <circle cx="48" cy="55" r="4.2" fill="#241E1A" />
              <circle cx="72" cy="55" r="4.2" fill="#241E1A" />
              <circle cx="49.5" cy="53.5" r="1.4" fill="#FFFBF4" />
              <circle cx="73.5" cy="53.5" r="1.4" fill="#FFFBF4" />
            </g>
            <path d="M54 66 Q60 72 66 66" fill="none" stroke="#241E1A" strokeWidth="2.8" strokeLinecap="round" />
          </>
        )}

        {/* Briefing Mini Note */}
        {expression === "BRIEFING" && (
          <g transform="translate(76, 62) rotate(-8)">
            <rect x="0" y="0" width="23" height="27" rx="4" fill="#FFFBF4" stroke="#DED2C2" strokeWidth="2" />
            <line x1="5" y1="8" x2="18" y2="8" stroke="#D86A4C" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="5" y1="14" x2="17" y2="14" stroke="#85786E" strokeWidth="2" strokeLinecap="round" />
            <line x1="5" y1="20" x2="13" y2="20" stroke="#85786E" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}
      </m.g>
    </svg>
  );
}
