"use client";

import { useEffect, useId, useState } from "react";

export interface MermaidDiagramViewProps {
  code: string;
}

/**
 * Client-only lazy Mermaid renderer with strict anti-XSS config.
 * Never loaded into SSR or main dashboard bundles.
 */
export function MermaidDiagramView({ code }: MermaidDiagramViewProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [svgHtml, setSvgHtml] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const sync = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    sync();
    const obs =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(sync)
        : null;
    obs?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => obs?.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const renderId = `lumo-mmd-${uid}-${Date.now()}`;

    async function renderDiagram() {
      try {
        const mermaidMod = await import("mermaid");
        const mermaid = mermaidMod.default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: isDark ? "dark" : "neutral",
          fontFamily: "inherit",
        });

        const { svg } = await mermaid.render(renderId, code);
        if (!cancelled) {
          setSvgHtml(svg);
          setErrorMsg(null);
        }
      } catch {
        // Remove any temporary error SVG element Mermaid may leave attached in body
        const stray = document.getElementById(`d${renderId}`);
        if (stray) stray.remove();
        if (!cancelled) {
          setSvgHtml("");
          setErrorMsg(
            "Diagram belum valid. Periksa penulisan blok Mermaid di editor."
          );
        }
      }
    }

    void renderDiagram();

    return () => {
      cancelled = true;
      const stray = document.getElementById(`d${renderId}`);
      if (stray) stray.remove();
    };
  }, [code, isDark, uid]);

  if (errorMsg) {
    return (
      <div className="rounded-xl border border-warning/35 bg-warning/10 px-3 py-2.5 text-xs text-ink-secondary">
        {errorMsg}
      </div>
    );
  }

  if (!svgHtml) {
    return (
      <div className="rounded-xl border border-edge bg-surface-container-low px-3 py-4 text-xs text-ink-muted text-center">
        Merender diagram...
      </div>
    );
  }

  return (
    <div
      className="rounded-xl border border-edge bg-card p-3 overflow-x-auto [&_svg]:mx-auto [&_svg]:max-w-full [&_svg]:h-auto"
      // Safe strictly sanitized SVG emitted by Mermaid under securityLevel: "strict"
      dangerouslySetInnerHTML={{ __html: svgHtml }}
    />
  );
}
